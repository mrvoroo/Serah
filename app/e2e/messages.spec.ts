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
  await page.route(/script\.google\.com\/macros/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    if (b.action === "msgRead") read = read.concat(b.ids as string[]);
    const msgs = [
      { msg_id: "M2", kind: "reply", body: "حاضر يا بطل", popup: true, at: "2026-12-06T10:00:00Z", ref: "عايز لعبة جديدة", read: read.includes("M2") },
      { msg_id: "M1", kind: "msg", body: "ما شاء الله يا يوسف، كمّل كده 🌟", popup: true, at: "2026-12-05T10:00:00Z", ref: "", read: read.includes("M1") },
    ];
    const data = b.action === "inbox" ? (user.role === "student" ? { unread: msgs.filter((m) => !m.read).length, messages: msgs } : { unread: 0, messages: [] })
      : b.action === "sendMessage" ? { msg_id: "M9", sent: 12 }
      : b.action === "sentMessages" ? [{ msg_id: "M1", body: "ما شاء الله يا {الاسم}", audience: "student", target: "", at: "x", total: 12, seen: 5 }]
      : b.action === "suggestions" ? [{ id: "sg1", text: "عايز لعبة جديدة", status: "جديد", at: "2026-12-06", name: "يوسف", role: "student", mine: false, reply: "" }]
      : b.action === "classes" ? [{ class_id: "C1", name: "فصل البراعم", kids: 2 }]
      : b.action === "dashboard" ? { kids: 0, lectures: 0, published: 0, drafts: 0, attendanceRate: 0, totalPoints: 0, perLecture: [], days: [], top: [], recent: [], newSuggestions: 0 }
      : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "tourGet" ? TOUR : b.action === "msgRead" || b.action === "suggestReply" ? true : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, user);
  return calls;
}

test("الطفل: نافذة الرسائل الجديدة واحدة ورا التانية، وبعد «تمام» تتعلم مقروءة، و«رسائلي» فيها كل الرسائل", async ({ page }) => {
  const calls = await mock(page, KID);
  await page.goto("/Serah/kid/");
  const pop = page.getByTestId("inbox-popup");
  await expect(pop).toContainText("المنتهى رد على اقتراحك");
  await expect(pop).toContainText("اقتراحك: «عايز لعبة جديدة»");
  await expect(pop).toContainText("حاضر يا بطل");
  await pop.getByRole("button", { name: "تمام 🌟" }).click();
  await expect(pop).toContainText("ما شاء الله يا يوسف");
  await pop.getByRole("button", { name: "تمام 🌟" }).click();
  await expect(page.getByTestId("inbox-popup")).toHaveCount(0);
  expect(calls.filter((c) => c.action === "msgRead").flatMap((c) => c.ids as string[])).toEqual(["M2", "M1"]);
  await page.getByRole("link", { name: /رسائلي/ }).click();
  const thread = page.getByRole("list", { name: "رسائلي" });
  await expect(thread).toContainText("ما شاء الله يا يوسف");
  await expect(thread).toContainText("رد المنتهى على اقتراحك");
});

test("المطوّر يبعت رسالة لكل الأطفال، ويشوف كام واحد شافها", async ({ page }) => {
  const calls = await mock(page, SA);
  await page.goto("/Serah/teacher/send-message/");
  await page.getByRole("radio", { name: "كل الأطفال" }).click();
  await page.getByLabel("الرسالة").fill("ما شاء الله يا {الاسم} 🌟");
  await page.getByRole("button", { name: "ابعت الرسالة" }).click();
  await expect.poll(() => calls.find((c) => c.action === "sendMessage")).toMatchObject({ audience: "student", body: "ما شاء الله يا {الاسم} 🌟", popup: true, push: true });
  await expect(page.getByRole("region", { name: "الرسائل اللي اتبعتت" })).toContainText("شافها ٥ من ١٢");
});

test("الأدمن ترد على اقتراح طفل من صفحة الاقتراحات", async ({ page }) => {
  const calls = await mock(page, ADMIN);
  await page.goto("/Serah/teacher/suggestions/");
  await page.getByRole("button", { name: "رد على يوسف" }).click();
  await page.getByLabel("الرد على يوسف").fill("حاضر يا بطل");
  await page.getByRole("button", { name: "ابعت الرد" }).click();
  await expect.poll(() => calls.find((c) => c.action === "suggestReply")).toMatchObject({ id: "sg1", text: "حاضر يا بطل" });
});
