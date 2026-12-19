import { test, expect, type Page, type Route } from "@playwright/test";

test.setTimeout(60_000);
// رسالة الغلط في دخول الطفل تختفي أول ما يكتب من جديد، وفشل التحميل ما يتعرضش كأن الصفحة فاضية
type Call = { action: string; pin?: string; code?: string };
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "🌟", gender: "m" };

async function mock(page: Page, reply: (b: Call) => unknown) {
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call, r = reply(b);
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(r instanceof Error ? { ok: false, error: r.message } : { ok: true, data: r }) });
  });
}

test("كود الفصل: رسالة الغلط تختفي أول ما الطفل يكتب تاني", async ({ page }) => {
  await mock(page, (b) => (b.action === "classInfo" ? new Error("كود الفصل غير صحيح") : []));
  await page.goto("/Serah/");
  const code = page.getByLabel("اكتب كود الفصل");
  await code.fill("1111");
  await page.getByRole("button", { name: /يلا نبدأ الرحلة/ }).click();
  await expect(page.getByText("كود الفصل غير صحيح")).toBeVisible();
  await code.fill("5");
  await expect(page.getByText("كود الفصل غير صحيح")).toHaveCount(0);
});

test("الرمز السري: رسالة الغلط تفضل لحد ما الطفل يكتب أول رقم", async ({ page }) => {
  await mock(page, (b) => (b.action === "classInfo" ? { class_id: "C1", name: "البراعم", kids: [KID] } : b.action === "login" ? new Error("الرمز غير صحيح") : []));
  await page.goto("/Serah/");
  await page.getByLabel("اكتب كود الفصل").fill("5274");
  await page.getByRole("button", { name: /يلا نبدأ الرحلة/ }).click();
  await page.getByRole("button", { name: /يوسف/ }).click();
  const pin = page.locator("input[data-input-otp]");
  await pin.pressSequentially("1111");
  await expect(page.getByText("الرمز غير صحيح")).toBeVisible();
  await page.waitForTimeout(300); // الخانة اتفضت والرسالة لسه ظاهرة
  await expect(page.getByText("الرمز غير صحيح")).toBeVisible();
  await pin.pressSequentially("4");
  await expect(page.getByText("الرمز غير صحيح")).toHaveCount(0);
});

for (const [name, path, action, empty, failed, ok, text] of [
  ["رسائلي", "/Serah/kid/messages/", "inbox", "لسه مفيش رسائل.", "مقدرناش نحمّل الرسايل", { unread: 0, messages: [{ msg_id: "M1", kind: "msg", body: "كمّل كده يا بطل", popup: false, at: "2026-12-05T10:00:00Z", ref: "", read: true }], anns: [] }, "كمّل كده يا بطل"],
  ["لوحة الإعلانات", "/Serah/kid/news/", "annBoard", "مفيش إعلانات دلوقتي 🌙", "مقدرناش نحمّل الإعلانات", [{ msg_id: "A1", kind: "ann", title: "إعلان تجريبي", body: "نص", popup: false, at: "2026-12-05T10:00:00Z", ref: "", read: true, skip: 0, pinned: false, cta: "", ends_at: 0, starts_at: 0 }], "إعلان تجريبي"],
] as const) {
  test(`${name}: فشل التحميل يتقال بصراحة، و«نجرّب تاني» يجيب المحتوى`, async ({ page }) => {
    let down = true;
    await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, KID);
    await mock(page, (b) => (b.action === action ? (down ? new Error("الشبكة ضعيفة") : ok) : b.action === "inbox" ? { unread: 0, messages: [], anns: [] }
      : b.action === "tourGet" ? { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } } : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 } : []));
    await page.goto(path);
    await expect(page.getByText(failed)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(empty)).toHaveCount(0);
    down = false;
    await page.getByRole("button", { name: "نجرّب تاني" }).click();
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByText(failed)).toHaveCount(0);
  });
}
