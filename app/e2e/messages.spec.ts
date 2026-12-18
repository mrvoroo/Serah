import { test, expect, type Page, type Route } from "@playwright/test";

// رسائل المنتهى: نافذة أول ما الطفل يفتح، و«رسائلي»، وصفحة الإرسال، والرد على الاقتراحات
type Call = { action: string; [k: string]: unknown };
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "🌟", gender: "m" };
const SA = { user_id: "SA", name: "م.احمد", role: "superadmin", class_id: "", avatar: "" };
const ADMIN = { user_id: "T1", name: "المعلمة", role: "admin", class_id: "C1", avatar: "" };
const TOUR = { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } };

async function mock(page: Page, user: { role: string }) {
  const calls: Call[] = [];
  let read: string[] = [];
  const extra: { msg_id: string; kind: string; body: string; popup: boolean; at: string; ref: string; read: boolean; from?: string }[] = [];
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    if (b.action === "msgRead") read = read.concat(b.ids as string[]);
    const msgs = [
      ...extra.map((m) => ({ ...m, read: read.includes(m.msg_id) })),
      { msg_id: "M2", kind: "reply", body: "حاضر يا بطل", popup: true, at: "2026-12-06T10:00:00Z", ref: "عايز لعبة جديدة", read: read.includes("M2") },
      { msg_id: "M1", kind: "msg", body: "ما شاء الله يا يوسف، كمّل كده 🌟", popup: true, at: "2026-12-05T10:00:00Z", ref: "", read: read.includes("M1") },
    ];
    const data = b.action === "inbox" ? (user.role !== "teacher" && user.role !== "admin" && user.role !== "superadmin" || (user as { inbox?: boolean }).inbox ? { unread: msgs.filter((m) => !m.read).length, messages: msgs } : { unread: 0, messages: [] })
      : b.action === "sendMessage" ? { msg_id: "M9", sent: 12 }
      : b.action === "sentMessages" ? [{ msg_id: "M1", body: "ما شاء الله يا {الاسم}", audience: "student", target: "", at: "x", total: 12, seen: 5 }]
      : b.action === "suggestions" ? [{ id: "sg1", text: "عايز لعبة جديدة", status: "جديد", at: "2026-12-06", name: "يوسف", role: "student", mine: false, reply: "" }]
      : b.action === "classes" ? [{ class_id: "C1", name: "فصل البراعم", kids: 2 }]
      : b.action === "dashboard" ? { kids: 0, lectures: 0, published: 0, drafts: 0, attendanceRate: 0, totalPoints: 0, perLecture: [], days: [], top: [], recent: [], newSuggestions: 0 }
      : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "tourGet" ? TOUR : b.action === "msgRead" || b.action === "suggestReply" ? true : b.action === "msgSend" ? { msg_id: "U1", at: "x" } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, user);
  return Object.assign(calls, { add: (m: (typeof extra)[number]) => extra.unshift(m) });
}

test("الطفل: رسالة جديدة = سحابة مشعّة تحت أيقونة الرسائل فيها أول الرسالة وتختفي لوحدها، و«رسائلي» فيها الكل ويقدر يرد", async ({ page }) => {
  const calls = await mock(page, KID);
  await page.goto("/Serah/kid/");
  const cloud = page.getByTestId("msg-cloud");
  await expect(cloud).toContainText("على اقتراحك");
  await expect(cloud).toContainText("حاضر يا بطل");
  await expect(cloud).toContainText("رسالة تانية");
  await expect(cloud).toHaveCount(0, { timeout: 9000 }); // بتختفي لوحدها
  await page.getByRole("link", { name: /رسائلي/ }).click();
  const thread = page.getByRole("list", { name: "رسائلي" });
  await expect(thread).toContainText("ما شاء الله يا يوسف");
  await expect.poll(() => calls.filter((c) => c.action === "msgRead").flatMap((c) => c.ids as string[]).sort()).toEqual(["M1", "M2"]);
  await page.getByLabel("اكتب رسالتك").fill("شكرًا يا منتهى");
  await page.getByRole("button", { name: "إرسال" }).click();
  await expect.poll(() => calls.find((c) => c.action === "msgSend")).toMatchObject({ body: "شكرًا يا منتهى" });
});

test("المطوّر يبعت رسالة لكل الأطفال، ويشوف كام واحد شافها", async ({ page }) => {
  const calls = await mock(page, SA);
  await page.goto("/Serah/teacher/send-message/");
  await page.getByRole("radio", { name: "كل الأطفال" }).click();
  await page.getByLabel("الرسالة").fill("ما شاء الله يا {الاسم} 🌟");
  await page.getByRole("button", { name: "ابعت الرسالة" }).click();
  await expect.poll(() => calls.find((c) => c.action === "sendMessage")).toMatchObject({ audience: "student", body: "ما شاء الله يا {الاسم} 🌟", push: true });
  await expect(page.getByRole("region", { name: "اللي اتبعت" })).toContainText("شافها ٥ من ١٢");
});

test("الأدمن ترد على اقتراح طفل من صفحة الاقتراحات", async ({ page }) => {
  const calls = await mock(page, ADMIN);
  await page.goto("/Serah/teacher/suggestions/");
  await page.getByRole("button", { name: "رد على يوسف" }).click();
  await page.getByLabel("الرد على يوسف").fill("حاضر يا بطل");
  await page.getByRole("button", { name: "ابعت الرد" }).click();
  await expect.poll(() => calls.find((c) => c.action === "suggestReply")).toMatchObject({ id: "sg1", text: "حاضر يا بطل" });
});

const PARENT = { user_id: "P1", name: "أم زيد", role: "parent", class_id: "", avatar: "", gender: "f" };
const TEACHER = { user_id: "T2", name: "فاطمة", role: "teacher", class_id: "C1", avatar: "", inbox: true };

test("رسالة جديدة توصل والطفل فاتح «رسائلي» تظهر لوحدها من غير ريفريش، فوق خانة الكتابة", async ({ page }) => {
  const calls = await mock(page, KID);
  await page.goto("/Serah/kid/messages/");
  const thread = page.getByRole("list", { name: "رسائلي" });
  await expect(thread).toContainText("ما شاء الله يا يوسف");
  calls.add({ msg_id: "M7", kind: "msg", body: "رسالة جديدة دلوقتي ✨", popup: true, at: "2026-12-07T10:00:00Z", ref: "", read: false, from: "م.احمد" });
  await page.evaluate(() => window.dispatchEvent(new Event("focus"))); // نفس اللي بيحصل كل ١٥ ثانية أو لما يرجع للتاب
  await expect(thread).toContainText("رسالة جديدة دلوقتي ✨");
  await expect(thread).toContainText("م.احمد");
  const msg = await page.getByText("رسالة جديدة دلوقتي ✨").boundingBox(), input = await page.getByLabel("اكتب رسالتك").boundingBox();
  expect(msg!.y + msg!.height).toBeLessThanOrEqual(input!.y + 1);
});

test("ولي الأمر: أيقونة الرسائل والسحابة، و«رسائلي» ويقدر يبعت", async ({ page }) => {
  const calls = await mock(page, PARENT);
  await page.goto("/Serah/parent/");
  await expect(page.getByRole("link", { name: "رسائلي (2 جديدة)" })).toBeVisible();
  await page.goto("/Serah/parent/messages/");
  await expect(page.getByRole("list", { name: "رسائلي" })).toContainText("ما شاء الله");
  await page.getByLabel("اكتب رسالتك").fill("جزاكم الله خيرًا");
  await page.getByRole("button", { name: "إرسال" }).click();
  await expect.poll(() => calls.find((c) => c.action === "msgSend")).toMatchObject({ body: "جزاكم الله خيرًا" });
});

test("المعلمة العادية: رسائلها بس، من غير صفحة المحادثات ولا الإرسال للكل", async ({ page }) => {
  await mock(page, TEACHER);
  await page.goto("/Serah/teacher/");
  await expect(page.getByRole("link", { name: /رسائلي/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /^المحادثات/ })).toHaveCount(0);
  await page.goto("/Serah/teacher/s/kids/");
  await expect(page.getByRole("link", { name: /رسالة من المنتهى/ })).toHaveCount(0);
});
