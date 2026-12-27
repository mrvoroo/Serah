import { test, expect, type Page } from "@playwright/test";

// تقييم التلاوة: ملاحظة طويلة بسطورها وتشكيلها، وإيموجي وجُمل جاهزة، وزرار «راجع مع الشيخ» اللي بيفتح القرآن على السورة والآية،
// وترتيب السور عند الأطفال (الفاتحة ثم الناس … لحد البقرة) والكبار بترتيب المصحف
type Call = { action: string; [k: string]: unknown };
const TEACHER = { user_id: "T2", name: "فاطمة", role: "teacher", class_id: "C1", avatar: "" };
const KID = { user_id: "S1", name: "حبيبة", role: "student", class_id: "C1", avatar: "", gender: "f" };
const AYAH = "تَبَٰرَكَ ٱلَّذِي بِيَدِهِ ٱلۡمُلۡكُ";
const NOTE = `❌ غلط في آية ١: ${AYAH}\n⚠️ خلي بالك من المد في «ٱلۡمُلۡكُ»\n\n✅ الحفظ ممتاز`;
const REC = { rec_id: "R1", user_id: "S1", name: "حبيبة", avatar: "", surah: 112, surah_name: "الإخلاص", kind: "surah", label: "سورة الإخلاص", file_id: "f1", duration_sec: 30, status: "pending", rating: 0, note: "", gender: "f", created_at: "2026-12-26T10:00:00Z" };
const HREC = { ...REC, rec_id: "R2", kind: "hadith", label: "حديث «إنما الأعمال بالنيات»", surah: 0 };

async function mock(page: Page, user: object, recs: object[], notices: object[] = []) {
  const calls: Call[] = [];
  await page.route(/script\.google\.com\/macros/, (r) => {
    const b = JSON.parse(r.request().postData() || "{}") as Call; calls.push(b);
    const data = b.action === "recitations" || b.action === "myRecitations" ? recs : b.action === "reviewRecitation" ? { stars: 2 } : b.action === "notices" ? notices.filter((n) => !calls.some((c) => c.action === "readNotice" && c.notice_id === (n as { notice_id: string }).notice_id)) : b.action === "readNotice" ? true
      : b.action === "kidReleases" ? [{ zikr_id: "kalima", note: "", file_id: "", file_kind: "", file_name: "", released_at: "x" }, { zikr_id: "niyyah", note: "", file_id: "", file_kind: "", file_name: "", released_at: "x" }]
      : b.action === "inbox" ? { unread: 0, messages: [], anns: [], annUnread: 0, ver: "v" } : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "tourGet" ? { progress: { hidden: true, welcomed: true, done: [], skipped: [], current: "" } } : b.action === "classes" ? [] : [];
    return r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  // نص السورة (المصدر بيرجّع الآيات بالتشكيل العثماني ورقم الصفحة)
  await page.route(/api\.alquran\.cloud\/v1\/surah\/(\d+)\/quran-uthmani/, (r) => {
    const n = Number(/surah\/(\d+)/.exec(r.request().url())![1]);
    const ayahs = Array.from({ length: n === 67 ? 30 : 4 }, (_, i) => ({ numberInSurah: i + 1, page: 562, text: i === 0 ? "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ " + AYAH : `آية ${i + 1} ٱلۡمُلۡكُ` }));
    return r.fulfill({ contentType: "application/json", body: JSON.stringify({ data: { ayahs } }) });
  });
  await page.route(/everyayah\.com/, (r) => r.fulfill({ status: 404, body: "" }));
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); localStorage.removeItem("serah_q_prefs"); }, user);
  return calls;
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("المعلمة: ملاحظة طويلة بسطور وتشكيل، وإيموجي وجُمل جاهزة، وزرار المراجعة بسورة وآية", async ({ page }) => {
  const calls = await mock(page, TEACHER, [REC, HREC]);
  await page.goto("/Serah/teacher/recitations/");
  await page.getByRole("button", { name: "قيّمي" }).first().click();
  const dlg = page.getByRole("dialog");
  const box = dlg.getByTestId("note-input");
  // الحد: ٥٠٠٠ حرف (مش ٣٠٠)
  await box.fill("ب".repeat(5100));
  await expect(box).toHaveValue("ب".repeat(5000));
  await expect(dlg).toContainText("٥٬٠٠٠ / ٥٬٠٠٠");
  await box.fill(NOTE);
  await expect(box).toHaveValue(NOTE);
  await expect(box).toHaveClass(/font-quran/); // فيها تشكيل: خط المصحف
  // إيموجي مكان المؤشر، والجملة في سطر جديد وبصيغة البنت
  await box.evaluate((t: HTMLTextAreaElement) => { t.focus(); t.setSelectionRange(0, 0); });
  await dlg.getByRole("button", { name: "إضافة ⭐" }).click();
  await expect(box).toHaveValue("⭐ " + NOTE);
  await dlg.getByRole("tab", { name: /جُمل جاهزة/ }).click();
  await box.evaluate((t: HTMLTextAreaElement) => { t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
  await dlg.getByRole("button", { name: "أحسنتِ، كمّلي كده 💪" }).click();
  await expect(box).toHaveValue("⭐ " + NOTE + "\nأحسنتِ، كمّلي كده 💪");
  // زرار المراجعة: الافتراضي سورة التلاوة، ورقم الآية بالأرقام العربي، والغلط بيوقف الحفظ
  await dlg.getByRole("checkbox", { name: "زرار راجع مع الشيخ" }).check();
  const sel = dlg.getByRole("combobox", { name: "سورة المراجعة" });
  await expect(sel).toHaveValue("112");
  const opts = await sel.locator("option").allTextContents();
  expect(opts.slice(0, 3)).toEqual(["سورة الفاتحة", "سورة الناس", "سورة الفلق"]);
  expect(opts.at(-1)).toBe("سورة البقرة");
  expect(opts.join("")).not.toMatch(/[\u064B-\u0652\u0670\u06E1\u0671]/); // من غير تشكيل
  await sel.selectOption("67");
  const ay = dlg.getByRole("textbox", { name: "من آية" });
  await ay.fill("٩٩");
  await expect(dlg.getByRole("alert")).toContainText("من ١ لـ ٣٠");
  await expect(dlg.getByRole("button", { name: "حفظ", exact: true })).toBeDisabled();
  await ay.fill("٥");
  await expect(dlg).toContainText("سورة الملك من آية ٥");
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
  const save = dlg.getByRole("button", { name: "حفظ", exact: true });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  await save.click();
  await expect(dlg).toHaveCount(0);
  expect(calls.find((c) => c.action === "reviewRecitation")).toMatchObject({ rec_id: "R1", rating: 3, note: "⭐ " + NOTE + "\nأحسنتِ، كمّلي كده 💪", q_surah: 67, q_ayah: 5 });
  // تسميع الحديث: مالوش زرار قرآن
  await page.getByRole("button", { name: "قيّمي" }).nth(1).click();
  await expect(page.getByRole("dialog").getByRole("checkbox", { name: "زرار راجع مع الشيخ" })).toHaveCount(0);
});

test("الطفل: الملاحظة كاملة بسطورها وتشكيلها، والزرار بيفتح القرآن على السورة والآية", async ({ page }) => {
  await mock(page, KID, [{ ...REC, status: "reviewed", rating: 3, note: NOTE, q_surah: 67, q_ayah: 5, q_name: "الملك" }]);
  await page.goto("/Serah/kid/recite/");
  const note = page.getByTestId("review-note");
  await expect(note).toBeVisible();
  expect(await note.evaluate((p) => (p as HTMLElement).innerText)).toBe(NOTE);
  expect(await note.locator(".font-quran").count()).toBeGreaterThanOrEqual(2);
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
  const btn = page.getByTestId("review-quran");
  await expect(btn).toHaveText(/راجعي سورة الملك من آية ٥ مع الشيخ/);
  await expect(btn).toHaveAttribute("href", "/Serah/kid/quran/?surah=67&ayah=5");
  await btn.click();
  await expect(page.getByTestId("review-link")).toContainText("سورة الملك من آية ٥");
  const sel = page.getByRole("combobox", { name: "السورة" });
  await expect(sel).toHaveValue("67");
  await expect(page.locator('[data-ayah="5"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => location.search)).toBe("");
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem("serah_q_prefs") || "{}"));
  expect([prefs.surah, prefs.ayah]).toEqual([67, 5]);
  // ترتيب الأطفال
  const opts = await sel.locator("option").allTextContents();
  expect(opts.slice(0, 3)).toEqual(["١. سورة الفاتحة", "١١٤. سورة الناس", "١١٣. سورة الفلق"]);
  expect(opts.at(-1)).toBe("٢. سورة البقرة");
  expect(opts).toHaveLength(114);
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
});

test("رابط غلط ما يبوّظش الشاشة، والكبار بترتيب المصحف", async ({ page }) => {
  await mock(page, KID, []);
  await page.goto("/Serah/kid/quran/?surah=999&ayah=-3");
  await expect(page.getByRole("combobox", { name: "السورة" })).toHaveValue("1");
  await expect(page.getByTestId("review-link")).toHaveCount(0);
  await page.goto("/Serah/kid/quran/?surah=112&ayah=50");
  await expect(page.getByRole("combobox", { name: "السورة" })).toHaveValue("112");
  await expect(page.getByTestId("review-link")).not.toContainText("من آية");
  await page.unrouteAll();
  await mock(page, TEACHER, []);
  await page.goto("/Serah/teacher/quran/?surah=67");
  const sel = page.getByRole("combobox", { name: "السورة" });
  await expect(sel).not.toHaveValue("67"); // الرابط للأطفال بس
  const opts = await sel.locator("option").allTextContents();
  expect(opts.slice(0, 2)).toEqual(["١. سورة الفاتحة", "٢. سورة البقرة"]);
});

test("إشعار التقييم: الضغط عليه بيفتح التلاوة نفسها وبيتعلّم مقروء، والقديم من غير رابط برضه بيفتح الصفحة", async ({ page }) => {
  const recs = [REC, { ...REC, rec_id: "R7", status: "reviewed", rating: 3, note: NOTE, q_surah: 67, q_ayah: 5, q_name: "الملك" }, { ...REC, rec_id: "R8", surah: 113, surah_name: "الفلق", label: "سورة الفلق" }];
  const notices = [
    { notice_id: "N1", text: "المعلمة سمعت تلاوتك لسورة الملك ⭐⭐⭐ — ما شاء الله", at: "x", url: "/kid/recite/#rec-R7" },
    { notice_id: "N2", text: "المعلمة سمعت تلاوتك لسورة الفلق ⭐⭐", at: "x" },
    { notice_id: "N3", text: "تم تصحيح سؤال في اختبار", at: "x" },
    { notice_id: "N4", text: "المعلمة سمعت تسميعك لحديث «الكلمة الطيبة»", at: "x", url: "/kid/hadith/#h-kalima" },
    { notice_id: "N5", text: "إشعار غريب", at: "x", url: "https://evil.com/" },
  ];
  const calls = await mock(page, KID, recs, notices);
  // كتير من التلاوات عشان الصفحة تبقى طويلة والتلاوة المطلوبة تحت
  await page.goto("/Serah/kid/");
  const items = page.getByTestId("kid-notice");
  await expect(items).toHaveCount(5);
  await expect(items.nth(2).getByTestId("kid-notice-link")).toHaveCount(0); // مالوش صفحة
  await expect(items.nth(4).getByTestId("kid-notice-link")).toHaveCount(0); // رابط بره المنصة بيتجاهل
  await expect(items.nth(1).getByTestId("kid-notice-link")).toHaveAttribute("href", "/Serah/kid/recite/");
  await items.nth(0).getByTestId("kid-notice-link").click();
  await expect(page).toHaveURL(/\/kid\/recite\/$/);
  const target = page.locator("#rec-R7");
  await expect(target).toBeInViewport();
  await expect(target).toHaveAttribute("data-flash", "on");
  await expect(target.getByTestId("review-note")).toBeVisible();
  expect(calls.some((c) => c.action === "readNotice" && c.notice_id === "N1")).toBe(true);
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
  // تسميع الحديث: بيفتح الحديث نفسه
  await page.goto("/Serah/kid/");
  await page.getByTestId("kid-notice").filter({ hasText: "تسميعك" }).getByTestId("kid-notice-link").click();
  await expect(page).toHaveURL(/\/kid\/hadith\/$/);
  await expect(page.locator("#h-kalima")).toBeInViewport();
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
});
