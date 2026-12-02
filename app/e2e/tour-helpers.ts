import type { Page, Route } from "@playwright/test";

// أدوات مشتركة لاختبارات رحلة التعلّم: خادم وهمي يسجل كل الطلبات ويحفظ التقدم
type Call = { action: string; [k: string]: unknown };
export const TEACHER = { user_id: "T1", name: "هدى", role: "teacher", class_id: "C1", avatar: "", gender: "f" };

export async function backend(page: Page, user: object, opts: { progress?: unknown; tg?: { linked: boolean; practice: boolean } } = {}) {
  const calls: Call[] = [];
  const state: { progress: unknown; tg: { linked: boolean; practice: boolean } } = { progress: opts.progress === undefined ? null : opts.progress, tg: opts.tg ?? { linked: false, practice: false } };
  await page.route(/script\.google\.com\/macros/, async (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    let data: unknown = [];
    if (b.action === "tourGet") data = { progress: state.progress };
    if (b.action === "tourSave") { state.progress = b.progress; data = { ok: true }; }
    if (b.action === "tourTg") { data = state.tg; }
    if (b.action === "students") data = [{ user_id: "S1", name: "زيد الحقيقي", avatar: "🦁", gender: "m", points: 3, created_at: "2026-01-01" }];
    if (b.action === "classCode") data = { code: "1111" };
    if (b.action === "dashboard") data = { students: 1, lectures: 0, published: 0, drafts: 0, attendance: [], top: [] };
    if (b.action === "me") data = { points: 0, attended: [], rank: 1, total: 1 };
    if (b.action === "salahExtras") data = { videos: {}, azkar: [] };
    if (b.action === "games") data = { prophets: 25, need: [3, 5, 7], stars: 2, progress: [] };
    if (b.action === "garden") data = { items: [], juz: false };
    if (b.action === "prayerLog") data = { days: {} };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript(() => localStorage.setItem("serah_tour_e2e", "1")); // الاختبار ده عايز الرحلة شغالة
  await page.addInitScript((u) => { if (!localStorage.getItem("serah_token")) { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); localStorage.setItem("serah_class", "C1"); } }, user);
  return { calls, state };
}

