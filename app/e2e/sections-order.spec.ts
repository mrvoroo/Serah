import { test, expect, type Page, type Route } from "@playwright/test";

// ترتيب أقسام المنصة: «تعلّم المنصة» الأول عند الكل، والمطوّر يغيّر الترتيب لكل نوع حساب
type Call = { action: string; [k: string]: unknown };
const U = (role: string) => ({ user_id: "U1", name: "تجربة", role, class_id: "C1", avatar: "", gender: "m" });
async function mock(page: Page, role: string, order: object = {}) {
  const calls: Call[] = [];
  let all: object = {};
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    if (b.action === "homeOrderSave") all = { student: { home: (b.orders as { ids: string[] }[])[0].ids } };
    const data = b.action === "homeOrder" ? order : b.action === "homeOrderAdmin" ? all : b.action === "homeOrderSave" ? all
      : b.action === "inbox" ? { unread: 0, messages: [], anns: [], annUnread: 0, ver: "v" } : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "dashboard" ? { kids: 0, lectures: 0, published: 0, drafts: 0, attendanceRate: 0, totalPoints: 0, perLecture: [], days: [], top: [], recent: [], newSuggestions: 0 }
      : b.action === "learn" ? { sections: [], videos: [] } : b.action === "config" ? { driveKey: "" }
      : b.action === "tourGet" ? { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, U(role));
  return calls;
}
// ترتيب ظهور روابط معيّنة في الصفحة
const seq = (page: Page, hrefs: string[]) => page.evaluate((h) => [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href")!.replace("/Serah", "")).filter((x) => h.includes(x)), hrefs);

for (const [role, home, first, second] of [["student", "/kid/", "/kid/learn/", "/kid/journey/"], ["parent", "/parent/", "/parent/learn/", "/parent/prayer/"], ["teacher", "/teacher/", "/teacher/learn/", "/teacher/s/lessons/"], ["admin", "/teacher/", "/teacher/learn/", "/teacher/s/lessons/"]]) {
  test(`«تعلّم المنصة» أول قسم، والترتيب المحفوظ يتطبق ويفضل: ${role}`, async ({ page }) => {
    await mock(page, role);
    await page.goto(`/Serah${home}`);
    await expect(page.locator("main").getByRole("link", { name: /تعلّم المنصة/ })).toBeVisible();
    expect(await seq(page, [first, second])).toEqual([first, second]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.unrouteAll();
    await mock(page, role, { home: [second, first] });
    await page.reload();
    await expect.poll(() => seq(page, [first, second])).toEqual([second, first]);
  });
}

test("المطوّر: يرتّب أقسام كل نوع حساب ويحفظ ويرجّع الأصلي", async ({ page }) => {
  const calls = await mock(page, "superadmin");
  await page.goto("/Serah/admin/sections-order/");
  const rows = page.getByRole("list", { name: "ترتيب أقسام الرئيسية" }).getByRole("listitem");
  await expect(rows.nth(0)).toContainText("تعلّم المنصة");
  await rows.nth(0).getByRole("button", { name: /لتحت/ }).click();
  await expect(rows.nth(0)).toContainText("رحلة الأنبياء");
  await page.getByRole("button", { name: "المعلمات", exact: true }).click();
  await expect(page.getByRole("region", { name: /جوه/ })).toHaveCount(3);
  await expect(page.getByText("سجل العمليات")).toHaveCount(0); // مربعات الأدمن مش عند المعلمة
  await page.getByRole("button", { name: "المعلمات الأدمن" }).click();
  await expect(page.getByText("سجل العمليات")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "حفظ الترتيب" }).click();
  await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toHaveCount(0);
  const sent = calls.find((c) => c.action === "homeOrderSave")!.orders as { role: string; group: string; ids: string[] }[];
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ role: "student", group: "home" });
  expect(sent[0].ids.slice(0, 2)).toEqual(["/kid/journey/", "/kid/learn/"]);
  await page.getByRole("button", { name: "الأطفال", exact: true }).click();
  await expect(page.getByText("ترتيب خاص")).toBeVisible();
  await page.getByRole("button", { name: "ارجع للأساسي" }).click();
  await expect(rows.nth(0)).toContainText("تعلّم المنصة");
});
