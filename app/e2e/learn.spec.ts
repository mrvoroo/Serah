import { test, expect, type Page, type Route } from "@playwright/test";

// «تعلّم المنصة»: المشاهدة والتعليق الخاص، وإدارة الفيديوهات والأقسام والرد (المطوّر بس)
type Call = { action: string; [k: string]: unknown };
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "3d:star", gender: "m" };
const SA = { user_id: "SA", name: "احمد", role: "superadmin", class_id: "", avatar: "" };
const V1 = { video_id: "V1", title: "الدخول لأول مرة", description: "اكتب كود الفصل", kind: "youtube", ref: "dQw4w9WgXcQ", rkey: "", created_at: "x", unread: 1 };
const V2 = { video_id: "V2", title: "سماع المحاضرة", description: "", kind: "drive", ref: "1AbCdEfGhIjKlMnOp", rkey: "", created_at: "x", unread: 0 };
const DATA = { sections: [{ section_id: "A", title: "البداية", hint: "أول خطوات", videos: ["V1", "V2"] }, { section_id: "B", title: "المحاضرات", hint: "", videos: ["V2"] }], videos: [V1, V2] };
const ADMIN = { unread: 1, sectionOrders: {}, sections: [{ ...DATA.sections[0], visible: true, orders: {} }, { ...DATA.sections[1], visible: true, orders: {} }], videos: [{ ...V1, audience: ["student", "parent", "teacher", "admin"], visible: true, section_ids: ["A"] }, { ...V2, audience: ["admin"], visible: true, section_ids: ["A", "B"] }] };

async function mock(page: Page, user: object, key = "") {
  const calls: Call[] = [];
  const thread = [{ comment_id: "c1", body: "مش فاهم الخطوة دي", at: "2026-12-18T09:00:00Z", mine: true, by: "يوسف" }];
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    if (b.action === "learnComment") thread.push({ comment_id: "c2", body: String(b.body), at: "2026-12-18T10:00:00Z", mine: true, by: "يوسف" });
    if (b.action === "learnReply") thread.push({ comment_id: "c3", body: String(b.body), at: "2026-12-18T10:00:00Z", mine: false, by: "م. احمد" });
    const data = b.action === "learn" ? DATA : b.action === "learnAdmin" ? ADMIN : b.action === "learnThread" ? thread
      : b.action === "learnInbox" ? [{ video_id: "V1", video: V1.title, user_id: "S1", name: "يوسف", avatar: "", role: "student", last: "مش فاهم", at: "2026-12-18T09:00:00Z", unread: 1, answered: false }]
      : b.action === "learnCheck" ? (String(b.url).includes("private") ? { ok: false, title: "", note: "الفيديو مقفول", kind: "drive", ref: "private0000000", rkey: "" } : { ok: true, title: "اسم من يوتيوب", note: "", kind: "youtube", ref: "dQw4w9WgXcQ", rkey: "" })
      : b.action === "inbox" ? { unread: 0, messages: [], anns: [], annUnread: 0, ver: "v" }
      : b.action === "config" ? { driveKey: key } : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "tourGet" ? { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } } : b.action.startsWith("learn") ? true : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.route(/youtube-nocookie\.com|drive\.google\.com|ytimg\.com/, (r) => r.fulfill({ contentType: "text/html", body: "ok" }));
  await page.route(/googleapis\.com\/drive/, (r) => r.fulfill({ status: 404, body: "" }));
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, user);
  return calls;
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("الطفل: الأقسام والبحث، والفيديو يشتغل جوه المنصة، وتعليقه خاص", async ({ page }) => {
  const calls = await mock(page, KID);
  await page.goto("/Serah/kid/");
  await page.getByRole("link", { name: "تعلّم المنصة" }).click();
  await expect(page.getByRole("heading", { name: "تعلّم المنصة" })).toBeVisible();
  await expect(page.getByRole("region", { name: "البداية" }).getByRole("link")).toHaveCount(2);
  await expect(page.getByText("رد جديد")).toBeVisible();
  await page.getByRole("navigation", { name: "الأقسام" }).getByRole("link", { name: "المحاضرات" }).click();
  await expect(page.getByRole("region", { name: "البداية" })).toHaveCount(0);
  await page.getByRole("searchbox").fill("الدخول");
  await noOverflow(page);
  await page.getByRole("link", { name: /الدخول لأول مرة/ }).click();
  await expect(page.getByRole("heading", { name: V1.title })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: `تشغيل ${V1.title}` }).click();
  await expect(page.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
  await page.getByLabel("تعليقك", { exact: true }).fill("شكرًا، فهمت");
  await page.getByRole("button", { name: "إرسال التعليق" }).click();
  await expect(page.getByRole("list", { name: "التعليقات" })).toContainText("شكرًا، فهمت");
  expect(calls.find((c) => c.action === "learnComment")).toMatchObject({ video_id: "V1", body: "شكرًا، فهمت" });
  await noOverflow(page);
  await page.getByRole("link", { name: "التالي" }).click();
  await expect(page.getByRole("heading", { name: V2.title })).toBeVisible();
});

test("درايف: الملف الأصلي الأول، ولو فشل يرجع لمشغّل درايف لوحده", async ({ page, browserName }) => {
  await mock(page, KID, "KEY");
  // WebKit على ويندوز ما بيشغّلش وسائط خالص: هناك بنتأكد من الرجوع للمشغّل التاني بس
  const asked = browserName === "webkit" ? null : page.waitForRequest(/googleapis\.com\/drive\/v3\/files\/1AbCdEfGhIjKlMnOp\?alt=media&key=KEY/);
  await page.goto("/Serah/kid/learn/?v=V2");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("serah_media_key"))).toBe("KEY");
  await page.getByRole("button", { name: `تشغيل ${V2.title}` }).click();
  await asked;
  await expect(page.locator("iframe")).toHaveAttribute("src", "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview");
});

test("المطوّر: إضافة فيديو بفحص اللينك، وقسم جديد من فيديوهات موجودة، والرد على تعليق", async ({ page }) => {
  const calls = await mock(page, SA);
  await page.goto("/Serah/teacher/learn-manage/");
  await page.getByRole("button", { name: "إضافة فيديو" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("لينك الفيديو").fill("https://drive.google.com/file/d/private0000000/view");
  await expect(dlg).toContainText("الفيديو مقفول");
  await dlg.getByLabel("لينك الفيديو").fill("https://youtu.be/dQw4w9WgXcQ");
  await expect(dlg).toContainText("الفيديو متاح وهيشتغل للكل");
  await expect(dlg.getByLabel("اسم الفيديو")).toHaveValue("اسم من يوتيوب");
  // الفيديو لأنواع حسابات محددة: «الكل» هو الأساس، والضغط على نوع يختاره لوحده
  await expect(dlg.getByRole("button", { name: "الكل" })).toHaveAttribute("aria-pressed", "true");
  const pick = (n: RegExp) => dlg.getByRole("button", { name: n });
  await pick(/المعلمات الأدمن$/).click();
  await pick(/المعلمات الأدمن$/).click();
  await expect(dlg.getByRole("button", { name: "حفظ" })).toBeDisabled();
  await pick(/المعلمات الأدمن$/).click();
  await pick(/المعلمات$/).click();
  await dlg.getByRole("button", { name: "البداية" }).click();
  await dlg.getByRole("button", { name: "المحاضرات" }).click();
  await dlg.getByRole("button", { name: "حفظ" }).click();
  await expect(dlg).toHaveCount(0);
  expect(calls.find((c) => c.action === "learnSaveVideo")).toMatchObject({ url: "https://youtu.be/dQw4w9WgXcQ", title: "اسم من يوتيوب", audience: ["admin", "teacher"], section_ids: ["A", "B"], visible: true });
  const rows = page.getByRole("list", { name: "الفيديوهات" }).getByRole("listitem");
  await expect(rows.nth(0)).toContainText("يظهر لـ: الكل");
  await expect(rows.nth(1)).toContainText("يظهر لـ: المعلمات الأدمن");

  await page.getByRole("tab", { name: "الأقسام" }).click();
  await page.getByRole("button", { name: "نزّل البداية لتحت" }).click();
  await expect.poll(() => calls.find((c) => c.action === "learnSort")).toMatchObject({ ids: ["B", "A"] });
  await page.getByRole("button", { name: "إضافة قسم" }).click();
  await dlg.getByLabel("اسم القسم").fill("قسم جديد");
  await dlg.getByRole("button", { name: `ضيف ${V1.title}` }).click();
  await dlg.getByRole("button", { name: `ضيف ${V2.title}` }).click();
  await dlg.getByRole("button", { name: `طلّع ${V2.title} لفوق` }).click();
  await dlg.getByRole("button", { name: "حفظ" }).click();
  await expect(dlg).toHaveCount(0);
  expect(calls.find((c) => c.action === "learnSaveSection")).toMatchObject({ title: "قسم جديد", videos: ["V2", "V1"] });
  await noOverflow(page);

  await page.getByRole("tab", { name: /التعليقات/ }).click();
  await page.getByRole("button", { name: /يوسف/ }).click();
  await page.getByLabel("الرد", { exact: true }).fill("اضغط على الزرار");
  await page.getByRole("button", { name: "إرسال الرد" }).click();
  await expect(page.getByRole("list", { name: "التعليقات" })).toContainText("اضغط على الزرار");
  expect(calls.find((c) => c.action === "learnReply")).toMatchObject({ video_id: "V1", user_id: "S1" });
  await noOverflow(page);
});

test("المطوّر: ترتيب الفيديوهات جوه القسم، وترتيب خاص لنوع حساب، بالأسهم وبالسحب", async ({ page }) => {
  const calls = await mock(page, SA);
  const admin = { ...ADMIN, videos: ADMIN.videos.map((v) => ({ ...v, audience: v.video_id === "V1" ? ["student", "parent", "teacher", "admin"] : ["student", "admin"] })) };
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (r) => (r.request().postData() ?? "").includes('"learnAdmin"') ? r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data: admin }) }) : r.fallback());
  await page.goto("/Serah/teacher/learn-manage/?tab=order");
  const items = page.getByRole("list", { name: "ترتيب البداية" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  await page.getByRole("button", { name: "المعلمات", exact: true }).click();
  await expect(items).toHaveCount(1); // المعلمة ما بتشوفش التاني
  await page.getByRole("button", { name: "الأطفال" }).click();
  await items.nth(0).getByRole("button", { name: /لتحت/ }).click();
  await expect(items.nth(0)).toContainText(V2.title);
  await expect(page.getByText("ترتيب خاص")).toBeVisible();
  // الأساسي ما اتأثرش، وبالسحب من المقبض
  await page.getByRole("button", { name: "الترتيب الأساسي" }).click();
  await expect(items.nth(0)).toContainText(V1.title);
  await items.nth(0).getByTestId("drag").evaluate((e) => e.scrollIntoView({ block: "center" }));
  const h = (await items.nth(0).getByTestId("drag").boundingBox())!, to = (await items.nth(1).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  // حركة بسرعة الإيد: خطوة مع كل إطار (المكتبة بتتابع السحب إطار بإطار)
  const x = h.x + h.width / 2, y0 = h.y + h.height / 2, y1 = to.y + to.height;
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 20);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
  }
  await page.mouse.up();
  await expect(items.nth(0)).toContainText(V2.title);
  await noOverflow(page);
  // ترتيب الأقسام نفسها عند نوع حساب
  await page.getByRole("button", { name: "المعلمات الأدمن" }).click();
  const secs = page.getByRole("list", { name: "ترتيب الأقسام" }).getByRole("listitem");
  await secs.nth(0).getByRole("button", { name: /لتحت/ }).click();
  await expect(secs.nth(0)).toContainText("المحاضرات");
  await page.getByRole("button", { name: "حفظ الترتيب" }).click();
  await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toHaveCount(0);
  expect(calls.find((c) => c.action === "learnOrder")?.orders).toEqual([{ role: "student", section_id: "A", ids: ["V2", "V1"] }, { role: "", section_id: "A", ids: ["V2", "V1"] }, { role: "admin", section_id: "*", ids: ["B", "A"] }]);
});
