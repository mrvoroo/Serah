import { test, expect, type Page } from "@playwright/test";
import { backend, TEACHER } from "./tour-helpers";
// رحلة التعلّم متوقفة بطلب المالك (2026-12-03) لحد ما تتعاد مع التحديث الجديد، واختباراتها هتتحدّث معاها
test.skip(true, "رحلة التعلّم متوقفة لحد ما تتعاد");

// رحلة التعلّم: المشغّل (ترحيب، تظليل، تنقل، تخطّي، حفظ) ثم مراحل كل دور
const TEST_STAGES = [
  { id: "x-one", title: "مرحلة أولى", icon: "star", practice: false, pages: ["/teacher/settings/"], steps: [
    { kind: "say", text: "أهلًا! دي خطوة كلام" },
    { kind: "point", target: "settings-code", text: "اضغطي هنا" },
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
    await page.locator('[data-tour="settings-code"]').click();
    await expect(page.getByTestId("tour-text")).toHaveText("عنصر مش موجود");
    await expect(page.getByTestId("tour-hole")).toHaveCount(0);
    await expect(page.getByTestId("tour-next")).toBeVisible({ timeout: 4000 });
    await page.getByTestId("tour-next").click();
    await page.getByTestId("tour-finish").click();
    // مفيش انتقال تلقائي: يرجع للرئيسية والكارت ينوّر من غير أي نافذة
    await expect(page).toHaveURL(/\/teacher\/$/);
    await expect(page.getByTestId("tour-bubble")).toHaveCount(0);
    await expect(page.locator('[data-testid="tour-card"][data-glow="1"]')).toBeVisible();
    await expect.poll(() => (be.state.progress as { done: string[] } | null)?.done ?? []).toContain("x-one");
  });

  test("تخطّي المرحلة يرجّع للكارت المنوّر ويحفظ skipped، والتقدم يكمل بعد التحديث", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: { done: [], skipped: [], current: "", hidden: false, welcomed: true } });
    await page.goto("/Serah/teacher/settings/");
    await load(page);
    await startStage(page, "x-one");
    await page.getByTestId("tour-skip-stage").click();
    await expect.poll(() => (be.state.progress as { skipped: string[] } | null)?.skipped ?? []).toContain("x-one");
    await expect(page.locator('[data-testid="tour-card"][data-glow="1"]')).toBeVisible();
    await expect(page.getByTestId("tour-bubble")).toHaveCount(0);
    await page.getByTestId("tour-card-open").click();
    await page.getByTestId("tour-stage-x-two").click();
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
    // الطلاب جوه قسم «الأطفال»: الرحلة بتشاور على القسم الأول وبعدين على مربع الطلاب
    await page.locator('[data-tour="nav-section:kids"]:visible').click();
    await page.locator('[data-tour="nav:/teacher/students/"]:visible').click();
    await expect(page.getByTestId("tour-text")).toHaveText("تمام");
  });

  test("go على الموبايل يشاور على زرار القسم الأول (الشريط اللي تحت)", async ({ page }) => {
    await backend(page, TEACHER, { progress: { done: ["x-one"], skipped: [], current: "x-two", hidden: false, welcomed: true } });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/Serah/teacher/");
    await load(page);
    await startStage(page, "x-two");
    const menu = await page.locator('[data-tour="nav-section:kids"]:visible').boundingBox();
    await expect.poll(async () => { const h = await page.getByTestId("tour-hole").boundingBox(); return !!h && !!menu && Math.abs(h.x + 8 - menu.x) < 3; }).toBe(true);
  });

  test("التنقل لصفحة برا المرحلة في التجربة ممنوع برسالة", async ({ page }) => {
    await backend(page, TEACHER, { progress: { done: [], skipped: [], current: "", hidden: false, welcomed: true } });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/Serah/teacher/students/");
    await page.waitForFunction(() => !!(window as unknown as { __sandbox?: unknown }).__sandbox);
    await page.evaluate(() => (window as unknown as { __sandbox: { startSandbox: (a: string, b: string[]) => void } }).__sandbox.startSandbox("t-students", ["/teacher/students/"]));
    await expect(page.getByTestId("sandbox-banner")).toBeVisible();
    await page.locator('[data-tour="nav-section:lessons"]:visible').click();
    await expect(page.getByText("خلّصي التجربة الأول")).toBeVisible();
    await expect(page).toHaveURL(/\/teacher\/students\/$/);
  });
});

test("نداءين «التالي» في نفس اللحظة (الودجت والسؤال الدوري) يقدّموا خطوة واحدة بس", async ({ page }) => {
  await backend(page, TEACHER, { progress: { done: [], skipped: [], current: "", hidden: false, welcomed: true } });
  await page.goto("/Serah/teacher/settings/");
  await load(page);
  await startStage(page, "x-one");
  await expect(page.getByTestId("tour-text")).toHaveText("أهلًا! دي خطوة كلام");
  await page.evaluate(() => { const t = (window as unknown as { __tour: { next: () => void } }).__tour; t.next(); t.next(); });
  await expect(page.getByTestId("tour-text")).toHaveText("اضغطي هنا");
});
