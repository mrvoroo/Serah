import { test, expect, type Page, type Route } from "@playwright/test";

// رحلة التعلّم: المشغّل (ترحيب، تظليل، تنقل، تخطّي، حفظ) ثم مراحل كل دور
type Call = { action: string; [k: string]: unknown };
export const TEACHER = { user_id: "T1", name: "هدى", role: "teacher", class_id: "C1", avatar: "", gender: "f" };

export async function backend(page: Page, user: object, opts: { progress?: unknown; tg?: { linked: boolean; practice: boolean } } = {}) {
  const calls: Call[] = [];
  const state: { progress: unknown; tg: { linked: boolean; practice: boolean } } = { progress: opts.progress === undefined ? null : opts.progress, tg: opts.tg ?? { linked: false, practice: false } };
  await page.route(/script\.google\.com\/macros/, async (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    let data: unknown = [];
    if (b.action === "tourGet") data = { progress: state.progress };
    if (b.action === "tourSave") { state.progress = b.progress; data = { ok: true }; }
    if (b.action === "tourTg") { data = state.tg; }
    if (b.action === "students") data = [{ user_id: "S1", name: "زيد الحقيقي", avatar: "🦁", gender: "m", points: 3, created_at: "2026-01-01" }];
    if (b.action === "classCode") data = { code: "1111" };
    if (b.action === "dashboard") data = { students: 1, lectures: 0, published: 0, drafts: 0, attendance: [], top: [] };
    if (b.action === "me") data = { points: 0, attended: [], rank: 1, total: 1 };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { if (!localStorage.getItem("serah_token")) { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); localStorage.setItem("serah_class", "C1"); } }, user);
  return { calls, state };
}

const TEST_STAGES = [
  { id: "x-one", title: "مرحلة أولى", icon: "star", practice: false, pages: ["/teacher/settings/"], steps: [
    { kind: "say", text: "أهلًا! دي خطوة كلام" },
    { kind: "point", target: "settings-tour", text: "اضغطي هنا" },
    { kind: "point", target: "no-such-thing", text: "عنصر مش موجود" },
    { kind: "done", text: "خلصتي" },
  ] },
  { id: "x-two", title: "مرحلة تانية", icon: "moon", practice: false, pages: ["/teacher/"], steps: [
    { kind: "go", href: "/teacher/students/", text: "روحي للطلاب" },
    { kind: "done", text: "تمام" },
  ] },
];
const load = async (page: Page) => {
  await page.waitForFunction(() => !!(window as unknown as { __tour?: unknown }).__tour);
  await page.evaluate((s) => (window as unknown as { __tour: { load: (x: unknown) => void } }).__tour.load(s), TEST_STAGES);
  await page.waitForFunction(() => (window as unknown as { __tour: { state: () => { stages: string[] } } }).__tour.state().stages.includes("x-one"));
};
const startStage = (page: Page, id: string) => page.evaluate((x) => (window as unknown as { __tour: { start: (i: string) => void } }).__tour.start(x), id);

test.describe("مشغّل رحلة التعلّم", () => {
  test("الترحيب يظهر مرة واحدة لما tourGet يرجع null، وما يظهرش تاني بعد «بعدين»", async ({ page }) => {
    const be = await backend(page, TEACHER);
    await page.goto("/Serah/teacher/");
    await expect(page.getByTestId("tour-welcome")).toBeVisible({ timeout: 20000 });
    await page.getByTestId("tour-welcome-later").click();
    await expect(page.getByTestId("tour-welcome")).toHaveCount(0);
    await expect.poll(() => be.calls.some((c) => c.action === "tourSave")).toBe(true);
    await page.reload();
    await load(page);
    await expect(page.getByTestId("tour-card")).toBeVisible();
    await expect(page.getByTestId("tour-welcome")).toHaveCount(0);
  });

  test("point يظلل العنصر ويتقدم عند الضغط عليه، والعنصر الغائب يعرض الكلام بعد ثانيتين، وخلصت تحفظ", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: { done: [], skipped: [], current: "", hidden: false, welcomed: true } });
    await page.goto("/Serah/teacher/settings/");
    await load(page);
    await startStage(page, "x-one");
    await expect(page.getByTestId("tour-text")).toHaveText("أهلًا! دي خطوة كلام");
    await page.getByTestId("tour-next").click();
    await expect(page.getByTestId("tour-text")).toHaveText("اضغطي هنا");
    await expect(page.getByTestId("tour-hole")).toBeVisible();
    await page.locator('[data-tour="settings-tour"]').click();
    await expect(page.getByTestId("tour-text")).toHaveText("عنصر مش موجود");
    await expect(page.getByTestId("tour-hole")).toHaveCount(0);
    await expect(page.getByTestId("tour-next")).toBeVisible({ timeout: 4000 });
    await page.getByTestId("tour-next").click();
    await page.getByTestId("tour-finish").click();
    await expect(page.getByTestId("tour-offer")).toBeVisible();
    await expect.poll(() => (be.state.progress as { done: string[] } | null)?.done ?? []).toContain("x-one");
  });

  test("تخطّي المرحلة يفتح اللي بعدها ويحفظ skipped، والتقدم يكمل بعد التحديث", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: { done: [], skipped: [], current: "", hidden: false, welcomed: true } });
    await page.goto("/Serah/teacher/settings/");
    await load(page);
    await startStage(page, "x-one");
    await page.getByTestId("tour-skip-stage").click();
    await expect.poll(() => (be.state.progress as { skipped: string[] } | null)?.skipped ?? []).toContain("x-one");
    await expect(page.getByTestId("tour-offer")).toBeVisible();
    await page.getByTestId("tour-offer-start").click();
    await expect(page.getByTestId("tour-text")).toHaveText("روحي للطلاب");
    await page.reload();
    await load(page);
    await expect(page.getByTestId("tour-text")).toHaveText("روحي للطلاب");
  });

  test("go يتقدم بالوصول للصفحة (ديسكتوب)", async ({ page }) => {
    await backend(page, TEACHER, { progress: { done: ["x-one"], skipped: [], current: "x-two", hidden: false, welcomed: true } });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/Serah/teacher/");
    await load(page);
    await startStage(page, "x-two");
    await expect(page.getByTestId("tour-hole")).toBeVisible();
    await page.locator('[data-tour="nav:/teacher/students/"]:visible').click();
    await expect(page.getByTestId("tour-text")).toHaveText("تمام");
  });

  test("go على الموبايل يشاور على زرار القائمة الأول", async ({ page }) => {
    await backend(page, TEACHER, { progress: { done: ["x-one"], skipped: [], current: "x-two", hidden: false, welcomed: true } });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/Serah/teacher/");
    await load(page);
    await startStage(page, "x-two");
    const menu = await page.locator('[data-tour="menu"]').boundingBox();
    await expect.poll(async () => { const h = await page.getByTestId("tour-hole").boundingBox(); return !!h && !!menu && Math.abs(h.x + 8 - menu.x) < 3; }).toBe(true);
  });

  test("التنقل لصفحة برا المرحلة في التجربة ممنوع برسالة", async ({ page }) => {
    await backend(page, TEACHER, { progress: { done: [], skipped: [], current: "", hidden: false, welcomed: true } });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/Serah/teacher/students/");
    await page.waitForFunction(() => !!(window as unknown as { __sandbox?: unknown }).__sandbox);
    await page.evaluate(() => (window as unknown as { __sandbox: { startSandbox: (a: string, b: string[]) => void } }).__sandbox.startSandbox("t-students", ["/teacher/students/"]));
    await expect(page.getByTestId("sandbox-banner")).toBeVisible();
    await page.locator('[data-tour="nav:/teacher/lectures/"]:visible').click();
    await expect(page.getByText("خلّصي التجربة الأول")).toBeVisible();
    await expect(page).toHaveURL(/\/teacher\/students\/$/);
  });
});
