import { test, expect, type Page } from "@playwright/test";

// الشهادات: تأكيد الحفظ من جوه تقييم التلاوة، وإشعار الطفل بزرار «افتح شهادتك» اللي بيفتح الشهادة نفسها،
// وصفحة «شهادات الطفل» للمعلمة/الأدمن/المطوّر بالفتح والطباعة
type Call = { action: string; [k: string]: unknown };
const TEACHER = { user_id: "T2", name: "فاطمة", role: "teacher", class_id: "C1", avatar: "" };
const KID = { user_id: "S1", name: "حبيبة", role: "student", class_id: "C1", avatar: "", gender: "f" };
const REC = { rec_id: "R1", user_id: "S1", name: "حبيبة", avatar: "", surah: 112, surah_name: "الإخلاص", kind: "surah", label: "سورة الإخلاص", file_id: "f1", duration_sec: 30, status: "pending", rating: 0, note: "", gender: "f", created_at: "2026-12-20T10:00:00Z", reviewed_at: "", confirmed: false };
const DONE = { ...REC, rec_id: "R3", surah: 113, surah_name: "الفلق", label: "سورة الفلق", status: "reviewed", rating: 3, confirmed: true };
const HREC = { ...REC, rec_id: "R2", kind: "hadith", label: "حديث «إنما الأعمال بالنيات»", surah: 0 };
const CERTS = { kid: { name: "حبيبة أحمد", gender: "f", class_name: "فصل النور" }, teacher: "أ. فاطمة", items: [
  { id: "ABC12345", kind: "surah", title: "سورة الإخلاص", at: "2026-12-20T10:00:00Z" },
  { id: "STG00001", kind: "stage", title: "المرحلة الأولى: من آدم إلى صالح عليهم السلام", at: "2026-12-18T10:00:00Z" }] };
const NOTICE = { notice_id: "N1", text: "المعلمة أكدت حفظكِ لسورة الإخلاص 🏅 وطلعت لكِ شهادة — +١٠ نجوم ⭐", at: "2026-12-20T10:00:00Z", url: "/kid/certificates/?c=ABC12345" };

async function mock(page: Page, user: object) {
  const calls: Call[] = [];
  await page.route(/script\.google\.com\/macros/, (r) => {
    const b = JSON.parse(r.request().postData() || "{}") as Call; calls.push(b);
    const read = (id: string) => calls.some((c) => c.action === "readNotice" && c.notice_id === id);
    const data = b.action === "recitations" ? [REC, DONE, HREC] : b.action === "reviewRecitation" ? { stars: 12, juz: false }
      : b.action === "certificates" ? CERTS : b.action === "notices" ? [NOTICE].filter((n) => !read(n.notice_id))
      : b.action === "students" ? [{ user_id: "S1", name: "حبيبة", avatar: "", gender: "f", class_id: "C1", created_at: "2026-01-01" }]
      : b.action === "inbox" ? { unread: 0, messages: [], anns: [], annUnread: 0, ver: "v" } : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "tourGet" ? { progress: { hidden: true, welcomed: true, done: [], skipped: [], current: "" } } : b.action === "readNotice" ? true : [];
    return r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.route(/everyayah\.com/, (r) => r.fulfill({ status: 404, body: "" }));
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, user);
  return calls;
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("المعلمة: «أكّدي حفظ السورة» جوه التقييم بيبعت التأكيد، ومش موجود للحديث، والمؤكدة بتوري الشهادة", async ({ page }) => {
  const calls = await mock(page, TEACHER);
  await page.goto("/Serah/teacher/recitations/");
  await expect(page.getByTestId("rec-row").nth(1)).toContainText("الحفظ مؤكد");
  await page.getByRole("button", { name: "قيّمي" }).first().click();
  const dlg = page.getByRole("dialog");
  const box = dlg.getByTestId("rec-confirm");
  await expect(box).not.toBeChecked(); // مش متعلّم لوحده
  await expect(dlg).toContainText("تطلع لها شهادة");
  await box.check();
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
  const save = dlg.getByRole("button", { name: "حفظ", exact: true });
  await save.scrollIntoViewIfNeeded();
  await save.click();
  await expect(dlg).toHaveCount(0);
  expect(calls.find((c) => c.action === "reviewRecitation")).toMatchObject({ rec_id: "R1", rating: 3, confirm: true });
  await expect(page.getByText(/طلعت لها شهادة سورة الإخلاص/)).toBeVisible();
  // من غير تعليم المربع: مفيش تأكيد
  await page.getByRole("button", { name: "قيّمي" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(calls.filter((c) => c.action === "reviewRecitation")[1]).not.toHaveProperty("confirm");
  // الحديث: مفيش تأكيد حفظ
  await page.getByRole("button", { name: "قيّمي" }).nth(1).click();
  await expect(page.getByRole("dialog").getByTestId("rec-confirm")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // المؤكدة: مكتوب إنها مؤكدة ولينك الشهادات
  await page.getByRole("button", { name: "تعديل التقييم" }).first().click();
  await expect(page.getByRole("dialog").getByTestId("rec-confirmed")).toBeVisible();
  await expect(page.getByRole("dialog").getByTestId("rec-confirm")).toHaveCount(0);
  await expect(page.getByRole("dialog").getByRole("link", { name: "🏅 الشهادات" })).toHaveAttribute("href", /\/teacher\/certificates\/\?kid=S1$/);
});

test("الطفل: إشعار الشهادة فيه زرار «افتحي شهادتك» بيفتح الشهادة نفسها ويتعلّم مقروء", async ({ page }) => {
  const calls = await mock(page, KID);
  await page.goto("/Serah/kid/");
  const n = page.getByTestId("kid-notice").filter({ hasText: "شهادة" });
  await expect(n.getByTestId("cert-notice-btn")).toHaveText(/افتحي شهادتك/);
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
  await n.getByTestId("cert-notice-btn").click();
  await expect(page).toHaveURL(/\/kid\/certificates\/\?c=ABC12345$/);
  await expect(page.getByRole("button", { name: /طباعة/ })).toBeVisible();
  await expect(page.locator("main")).toContainText("سورة الإخلاص");
  expect(calls.some((c) => c.action === "readNotice" && c.notice_id === "N1")).toBe(true);
});

test("المعلمة: من «الطلاب» تفتح شهادات الطفل، وتفتح الشهادة وتطبعها", async ({ page }) => {
  const calls = await mock(page, TEACHER);
  await page.goto("/Serah/teacher/students/");
  await page.getByTestId("kid-certs").first().click();
  await expect(page).toHaveURL(/\/teacher\/certificates\/\?kid=S1$/);
  await expect(page.getByRole("heading", { name: "شهادات حبيبة أحمد" })).toBeVisible();
  await expect(page.getByTestId("cert-item")).toHaveCount(2);
  expect(calls.find((c) => c.action === "certificates")).toMatchObject({ user_id: "S1" });
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
  await page.getByTestId("cert-item").first().click();
  await expect(page).toHaveURL(/\/teacher\/certificates\/\?kid=S1&c=ABC12345$/);
  await expect(page.getByRole("button", { name: /طباعة/ })).toBeVisible();
  await expect(page.locator("main")).toContainText("حبيبة أحمد");
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
  // الرجوع للقائمة
  await page.getByRole("link", { name: "الشهادات" }).click();
  await expect(page.getByTestId("cert-item")).toHaveCount(2);
});
