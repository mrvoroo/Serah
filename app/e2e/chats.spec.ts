import { test, expect, type Route } from "@playwright/test";

// المحادثات (المطوّر/الأدمن): الكروت والزرار جوه عرض الشاشة حتى لو المعاينة طويلة جدًا، والشات كمان
const SA = { user_id: "SA", name: "م.احمد", role: "superadmin", class_id: "", avatar: "" };
const TOUR = { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } };
const LONG = "نزلت اذكار لـ جنات 👏🏼 دلوقتي تقدر تشوف الاذكار و تقراها كل يوم الصبح وبالليل، ولو عندك أي سؤال ابعتلنا هنا في أي وقت";

test("المحادثات: معاينة طويلة ما تطلعش الكروت برا الشاشة، وبتتقص جوه الكارت", async ({ page }) => {
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as { action: string };
    const data = b.action === "convos" ? { unread: 1, ver: "1", convos: [
        { user_id: "S1", name: "يوسف", avatar: "⚡", role: "student", last: LONG, at: "2026-12-27T10:00:00Z", unread: 1 },
        { user_id: "S2", name: "حمزة حسام", avatar: "✈️", role: "student", last: "حاضر ❤️", at: "2026-12-26T10:00:00Z", unread: 0 }] }
      : b.action === "convo" ? { user: { user_id: "S1", name: "يوسف", avatar: "⚡", role: "student" }, messages: [
        { msg_id: "U1", kind: "user", body: LONG + " " + "https://example.com/" + "x".repeat(120), at: "2026-12-27T10:00:00Z", ref: "", from_user: true, by: "" }] }
      : b.action === "tourGet" ? TOUR : b.action === "inbox" ? { unread: 0, messages: [] } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, SA);
  await page.goto("/Serah/teacher/chats/");
  const card = page.getByRole("button", { name: "محادثة يوسف" });
  await expect(card).toBeVisible();
  const vw = page.viewportSize()!.width;
  const inside = async (name: string, el: ReturnType<typeof page.locator>) => {
    const r = (await el.boundingBox())!;
    expect(r.x, name).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width, name).toBeLessThanOrEqual(vw + 0.5);
  };
  await inside("كارت يوسف", card);
  await inside("زرار رسالة جديدة", page.getByRole("link", { name: /رسالة جديدة للكل/ }));
  // الصفحة ما بتتسحبش بالعرض
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vw);
  // المعاينة بتتقص جوه الكارت (فيها … ومش أعرض من الكارت)
  const prev = card.locator("span.truncate");
  expect(await prev.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  await card.click();
  const chat = page.getByRole("region", { name: "المحادثة مع يوسف" });
  await expect(chat).toContainText("نزلت اذكار");
  await inside("الشات", chat);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vw);
});
