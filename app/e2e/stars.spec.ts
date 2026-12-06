import { test, expect, type Page, type Route } from "@playwright/test";

// مصادر النجوم + اختيار الفصل في لوحة الأدمن (كانت بتعرض أول فصل بس)
type Call = { action: string; [k: string]: unknown };
const ADMIN = { user_id: "T1", name: "المعلمة", role: "admin", class_id: "C1", avatar: "" };
const CATS = [{ id: "games", label: "الألعاب" }, { id: "azkar", label: "الأذكار" }, { id: "live", label: "المحاضرات المباشرة" }, { id: "other", label: "أخرى" }];
const DASH = { kids: 2, lectures: 1, published: 1, drafts: 0, attendanceRate: 0, totalPoints: 9, perLecture: [], days: [], top: [], recent: [], newSuggestions: 0 };

async function mock(page: Page) {
  const calls: Call[] = [];
  await page.route(/script\.google\.com\/macros/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    const c2 = b.class_id === "C2";
    const data = b.action === "classes" ? [{ class_id: "C1", name: "فصل البراعم", join_code: "A", teacher_id: "", teacher: "", teachers: [], kids: 2, lectures: 0, published: 0 }, { class_id: "C2", name: "فصل الزهور", join_code: "B", teacher_id: "", teacher: "", teachers: [], kids: 1, lectures: 0, published: 0 }]
      : b.action === "dashboard" ? { ...DASH, kids: c2 ? 1 : 2 }
      : b.action === "starsReport" && b.user_id ? { kid: { user_id: "S1", name: "يوسف", avatar: "🌟" }, cats: CATS, log: [{ points: 2, reason: "لعبة: match — المستوى 1", cat: "games", at: "2026-12-05T10:00:00Z" }, { points: 2, reason: "أذكار الصباح", cat: "azkar", at: "2026-12-05T08:00:00Z" }] }
      : b.action === "starsReport" ? (c2
        ? { class_id: "C2", class_name: "فصل الزهور", cats: CATS, totals: { live: 15 }, kids: [{ user_id: "S9", name: "ريم", avatar: "🌙", total: 15, by: { live: 15 } }], recent: [] }
        : { class_id: "C1", class_name: "فصل البراعم", cats: CATS, totals: { games: 4, azkar: 2 }, kids: [{ user_id: "S1", name: "يوسف", avatar: "🌟", total: 6, by: { games: 4, azkar: 2 } }, { user_id: "S2", name: "مريم", avatar: "🌙", total: 0, by: {} }], recent: [{ name: "يوسف", avatar: "🌟", points: 2, reason: "لعبة: match — المستوى 1", cat: "games", at: "2026-12-05T10:00:00Z" }] })
      : b.action === "tourGet" ? { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, ADMIN);
  return calls;
}

test("الأدمن تغيّر الفصل في الرئيسية فتتغير الإحصائيات، ورابط مصادر النجوم على نفس الفصل", async ({ page }) => {
  const calls = await mock(page);
  await page.goto("/Serah/teacher/");
  await expect(page.getByRole("heading", { name: "إحصائيات فصل البراعم" })).toBeVisible();
  await page.getByLabel("اختيار الفصل").selectOption("C2");
  await expect(page.getByRole("heading", { name: "إحصائيات فصل الزهور" })).toBeVisible();
  await expect.poll(() => calls.some((c) => c.action === "dashboard" && c.class_id === "C2")).toBe(true);
  await page.getByRole("link", { name: /مصادر النجوم/ }).click();
  await expect(page.getByText("ريم")).toBeVisible();
  await expect(page.getByRole("region", { name: "نجوم الفصل حسب المصدر" })).toContainText("المحاضرات المباشرة");
});

test("مصادر النجوم: مجموع الفصل من كل مصدر، وكل طفل ومصادره، وسجله كامل بأسماء الألعاب", async ({ page }) => {
  await mock(page);
  await page.goto("/Serah/teacher/stars/?class=C1");
  const total = page.getByRole("region", { name: "نجوم الفصل حسب المصدر" });
  await expect(total).toContainText("الألعاب");
  await expect(total).toContainText("الأذكار");
  const kid = page.getByRole("button", { name: "سجل نجوم يوسف" });
  await expect(kid).toContainText("الألعاب ٤");
  await expect(kid).toContainText("الأذكار ٢");
  await expect(page.getByRole("button", { name: "سجل نجوم مريم" })).toContainText("لسه مفيش نجوم");
  await kid.click();
  const log = page.getByRole("list", { name: "سجل نجوم يوسف" });
  await expect(log).toContainText("لعبة: طابِق النبي برمزه — المستوى ١");
  await expect(log).toContainText("أذكار الصباح");
});

test("مصادر النجوم في قسم «الأطفال والفصول»", async ({ page }) => {
  await mock(page);
  await page.goto("/Serah/teacher/s/kids/");
  await page.getByRole("link", { name: /مصادر النجوم/ }).click();
  await expect(page.getByRole("heading", { name: "مصادر النجوم" })).toBeVisible();
});
