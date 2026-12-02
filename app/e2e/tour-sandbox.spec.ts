import { test, expect, type Page, type Route } from "@playwright/test";
// رحلة التعلّم متوقفة بطلب المالك (2026-12-03) لحد ما تتعاد مع التحديث الجديد، واختباراتها هتتحدّث معاها
test.skip(true, "رحلة التعلّم متوقفة لحد ما تتعاد");
// الاختبار ده عايز الرحلة شغالة (في الاختبارات الآلية بتبقى مقفولة إلا بالعلامة دي)
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("serah_tour_e2e", "1")); });

// وضع التجربة لرحلة التعلّم: كل الإضافات وهمية في الجهاز، ولا يخرج أي طلب كتابة للسيرفر الحقيقي
type Call = { action: string; [k: string]: unknown };
const TEACHER = { user_id: "T1", name: "أ. هدى", role: "teacher", class_id: "C1", avatar: "", gender: "f" };
const SAFE = new Set(["config", "journey", "prophet", "ping", "quran", "pushConfig", "tourGet", "tourSave", "tourTg", "me", "notices", "suggestions", "dashboard", "students", "classCode", "classes", "lectures"]);

async function setup(page: Page) {
  const calls: Call[] = [];
  await page.route(/script\.google\.com\/macros/, async (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    let data: unknown = [];
    if (b.action === "students") data = [{ user_id: "S1", name: "زيد الحقيقي", avatar: "🦁", gender: "m", points: 3, created_at: "2026-01-01" }];
    if (b.action === "classCode") data = { code: "1111" };
    if (b.action === "tourGet") data = { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { if (!localStorage.getItem("serah_token")) { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); localStorage.setItem("serah_class", "C1"); } }, TEACHER);
  return calls;
}
const start = async (page: Page, id = "t-students") => { await page.waitForFunction(() => !!(window as unknown as { __sandbox?: unknown }).__sandbox); return page.evaluate((s) => (window as unknown as { __sandbox: { startSandbox: (a: string, b: string[]) => void } }).__sandbox.startSandbox(s, ["/teacher/students/"]), id); };
const end = (page: Page) => page.evaluate(() => (window as unknown as { __sandbox: { endSandbox: () => void } }).__sandbox.endSandbox());

test.describe("وضع التجربة", () => {
  test("في التجربة لا يخرج أي طلب كتابة للسيرفر، والطالب التجريبي يظهر ثم يختفي", async ({ page }) => {
    const calls = await setup(page);
    await page.goto("/Serah/teacher/students/");
    await expect(page.getByText("زيد الحقيقي")).toBeVisible();
    await start(page);
    await expect(page.getByText("طالب تجريبي ١")).toBeVisible();
    await expect(page.getByText("زيد الحقيقي")).toHaveCount(0);
    const before = calls.length;
    // إضافة ثم حذف عبر api مباشرة (الواجهة نفسها تُختبر في مراحل المعلمة)
    await page.evaluate(() => (window as unknown as { __tourApi: (a: string, p: object) => Promise<unknown> }).__tourApi("addStudent", { name: "طفل جديد", pin: "1234", gender: "m" }));
    await page.evaluate(() => (window as unknown as { __tourApi: (a: string, p: object) => Promise<unknown> }).__tourApi("removeStudent", { user_id: "S-sb-3" }));
    const real = calls.slice(before).map((c) => c.action).filter((a) => !SAFE.has(a));
    expect(real).toEqual([]);
    await end(page);
    await expect(page.getByText("زيد الحقيقي")).toBeVisible();
    await expect(page.getByText("طالب تجريبي ١")).toHaveCount(0);
  });

  test("أكشن غير محاكى في التجربة يرجع «مش متاحة في التجربة» ولا يوصل للسيرفر", async ({ page }) => {
    const calls = await setup(page);
    await page.goto("/Serah/teacher/students/");
    await start(page);
    const before = calls.length;
    const msg = await page.evaluate(() => (window as unknown as { __tourApi: (a: string, p: object) => Promise<unknown> }).__tourApi("deleteClass", { class_id: "C1" }).then(() => "ok", (e: Error) => e.message));
    expect(msg).toBe("الحاجة دي مش متاحة في التجربة");
    expect(calls.slice(before).some((c) => c.action === "deleteClass")).toBe(false);
  });

  test("تحديث الصفحة يكمل التجربة", async ({ page }) => {
    await setup(page);
    await page.goto("/Serah/teacher/students/");
    await start(page);
    await expect(page.getByText("طالب تجريبي ١")).toBeVisible();
    await page.reload();
    await expect(page.getByText("طالب تجريبي ١")).toBeVisible();
  });

  test("الخروج من الحساب ينهي التجربة ويرجّع localStorage كما كان", async ({ page }) => {
    await setup(page);
    await page.goto("/Serah/teacher/students/");
    await page.evaluate(() => localStorage.setItem("serah_me:T1", "real"));
    await start(page);
    await page.evaluate(() => { localStorage.setItem("serah_me:T1", "fake"); localStorage.setItem("serah_plog:T1", "fake"); });
    await page.evaluate(() => (window as unknown as { __tourSession: { clear: () => void } }).__tourSession.clear());
    const st = await page.evaluate(() => ({ sb: sessionStorage.getItem("serah_tour_sb"), plog: localStorage.getItem("serah_plog:T1") }));
    expect(st.sb).toBeNull();
    expect(st.plog).toBeNull();
  });
});

test.describe("وضع التجربة: أمان الحسابات", () => {
  test("الخروج أثناء التجربة ما يرجّعش جلسة المطوّر (عرض كـ) ولا تقدم الرحلة المحلي", async ({ page }) => {
    await setup(page);
    await page.goto("/Serah/teacher/students/");
    await page.evaluate(() => { localStorage.setItem("serah_admin_session", "SUPER"); localStorage.setItem("serah_view_as", "x"); localStorage.setItem("serah_tour:T1", "{}"); });
    await start(page);
    await page.evaluate(() => { localStorage.removeItem("serah_admin_session"); localStorage.removeItem("serah_view_as"); });
    await page.evaluate(() => (window as unknown as { __tourSession: { clear: () => void } }).__tourSession.clear());
    const st = await page.evaluate(() => ({ a: localStorage.getItem("serah_admin_session"), v: localStorage.getItem("serah_view_as"), t: localStorage.getItem("serah_tour:T1"), snap: localStorage.getItem("serah_tour_snap") }));
    expect(st).toEqual({ a: null, v: null, t: null, snap: null });
  });

  test("التجربة مربوطة بصاحبها: لو الحساب اتغير في نفس التاب التجربة تقف", async ({ page }) => {
    await setup(page);
    await page.goto("/Serah/teacher/students/");
    await start(page);
    await expect(page.getByTestId("sandbox-banner")).toBeVisible();
    await page.evaluate(() => localStorage.setItem("serah_user", JSON.stringify({ user_id: "T2", name: "معلمة تانية", role: "teacher", class_id: "C1", gender: "f" })));
    await page.reload();
    await expect(page.getByText("زيد الحقيقي")).toBeVisible();
    await expect(page.getByTestId("sandbox-banner")).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem("serah_tour_sb"))).toBeNull();
  });
});
