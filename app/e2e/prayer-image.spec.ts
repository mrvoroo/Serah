import { test, expect, type Page } from "@playwright/test";
import fs from "fs";

// صورة جدول صلاة الأطفال: بزرار واحد لليوم والأسبوع والشهر، والصورة بتتعمل على الجهاز وتنزل
const TEACHER = { user_id: "T2", name: "فاطمة", role: "teacher", class_id: "C1", avatar: "" };
const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ALL = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
function kids() {
  const names = ["زيد خالد محمود", "آدم محمد علي", "زيد أحمد حسن", "حبيبة علي", "سارة حسن إبراهيم", "مريم"];
  return names.map((name, i) => {
    const days: Record<string, string[]> = {};
    for (let d = 0; d < 35; d++) { const day = new Date(Date.now() - d * 864e5), n = (i * 3 + d * 7) % 6; if (n) days[isoOf(day)] = ALL.slice(0, n === 5 ? 5 : n); }
    return { user_id: "K" + i, name, avatar: "", gender: i % 2 ? "f" : "m", days, starred: false };
  });
}
async function mock(page: Page) {
  const calls: { action: string; from?: string; to?: string }[] = [];
  await page.route(/script\.google\.com\/macros/, (r) => {
    const b = JSON.parse(r.request().postData() || "{}"); calls.push(b);
    const data = b.action === "kidsPrayers" ? { kids: kids(), today: isoOf(new Date()).replace(/-/g, ""), class_name: "فصل البراعم" }
      : b.action === "inbox" ? { unread: 0, messages: [], anns: [], annUnread: 0, ver: "v" } : b.action === "tourGet" ? { progress: { hidden: true, welcomed: true, done: [], skipped: [], current: "" } } : [];
    return r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, TEACHER);
  return calls;
}

test("صورة الجدول: اليوم والأسبوع والشهر، وبتنزل بزرار واحد", async ({ page }, info) => {
  const calls = await mock(page);
  await page.goto("/Serah/teacher/kids-prayer/");
  // الشهر: تبويب جديد بيجيب الشهر كله، والأسماء بالترتيب الأبجدي
  await page.getByRole("radio", { name: "الشهر" }).click();
  await expect(page.getByRole("list", { name: "صلاة الأطفال في الشهر" }).getByRole("listitem")).toHaveCount(6);
  const m = calls.filter((c) => c.action === "kidsPrayers").at(-1)!;
  expect(m.from!.slice(8)).toBe("01");
  expect(new Date(m.to! + "T12:00:00").getDate()).toBe(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate());
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const view of ["الشهر", "الأسبوع", "اليوم"]) {
    await page.getByRole("radio", { name: view }).click();
    await page.getByRole("button", { name: "صورة الجدول" }).click();
    const dlg = page.getByRole("dialog");
    const img = dlg.getByTestId("prayer-image");
    await expect(img).toBeVisible();
    const size = await img.evaluate((i: HTMLImageElement) => new Promise<[number, number]>((ok) => (i.complete ? ok([i.naturalWidth, i.naturalHeight]) : (i.onload = () => ok([i.naturalWidth, i.naturalHeight])))));
    expect(size[0]).toBeGreaterThanOrEqual(1080);
    expect(size[1]).toBeGreaterThan(size[0]);
    if (info.project.name === "desktop") {
      const dl = page.waitForEvent("download");
      await dlg.getByRole("button", { name: "حفظ أو مشاركة" }).click();
      const d = await dl;
      expect(d.suggestedFilename()).toMatch(/^صلاة-فصل-البراعم-\d{4}-\d{2}(-\d{2})?\.png$/);
      const out = info.outputPath(`${view}.png`); await d.saveAs(out);
      expect(fs.readFileSync(out).subarray(1, 4).toString()).toBe("PNG");
      if (process.env.SHOTS) fs.copyFileSync(out, `${process.env.SHOTS}/prayer-${view}.png`);
    }
    await dlg.getByRole("button", { name: "رجوع" }).click();
    await expect(dlg).toHaveCount(0);
  }
});
