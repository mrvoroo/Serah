import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { test, expect, type Page, type Route } from "@playwright/test";
import salah from "../src/content/salah.json";

// الإشعارات كانت كلها بتبقى «سبحان الله وبحمده»: الخروج أو انتهاء الجلسة كان بيمسح مفتاح الجهاز ونصوصه والاشتراك شغال
test.use({ timezoneId: "Asia/Riyadh", locale: "ar-SA" });

const EXEC = "https://script.google.com/macros/s/TEST/exec";
const BARE = "سبحان الله وبحمده";
type Shown = { title: string; body: string; tag: string; silent?: boolean; data: { url: string; at: number } };
type Item = Record<string, unknown>;

// يشغّل public/sw.js الحقيقي ببيئة وهمية: تخزين الجهاز، ورد الخلفية، والإشعارات الظاهرة
function worker(store: Record<string, unknown>, pull: () => Item[] | Error, ios = false) {
  const on: Record<string, (e: unknown) => void> = {}, shown = new Map<string, Shown>(), log: Shown[] = [];
  let pulls = 0;
  const cache = {
    match: async (k: string | { url: string }) => { const u = typeof k === "string" ? k : k.url; const v = store[u.split("/__notify/")[1]]; return v ? { json: async () => v } : undefined; },
    keys: async () => [],
  };
  const self = {
    addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; }, skipWaiting() {},
    clients: { matchAll: async () => [], claim: async () => {} },
    registration: {
      scope: "https://imuntaha.com/",
      getNotifications: async () => [...shown.entries()].map(([k, n]) => ({ ...n, close: () => shown.delete(k) })),
      showNotification: async (title: string, o: Omit<Shown, "title">) => { const n = { title, ...o }; shown.set(ios ? `${o.tag}#${log.length}` : o.tag, n); log.push(n); },
    },
  };
  vm.runInNewContext(readFileSync(join(__dirname, "../public/sw.js"), "utf8"), {
    self, caches: { open: async () => cache, keys: async () => [] }, location: { origin: "https://imuntaha.com" }, URL, console, AbortController, clearTimeout,
    setTimeout: (f: () => void, ms: number) => setTimeout(f, ms > 5000 ? ms : Math.min(ms, 20)),
    fetch: async () => { pulls++; const r = pull(); if (r instanceof Error) throw r; return { json: async () => ({ ok: true, data: { items: r } }) }; },
  });
  return {
    log, shown, pulls: () => pulls,
    push: async () => { let p: Promise<unknown> = Promise.resolve(); on.push({ waitUntil: (x: Promise<unknown>) => { p = x; } }); await p; },
  };
}
const CFG = { api: EXEC, key: "a".repeat(64) };
const TEXTS = { reminders: salah.reminders, names: { dhuhr: "الظهر" }, who: { name: "أحمد", staff: true, prayerUrl: "/teacher/prayer/" } };
const only = (name: string) => test.skip(name !== "desktop", "منطق من غير متصفح: مرة واحدة تكفي");

test("عامل الخدمة: جهاز من غير مفتاح يطلب فتح المنصة مرة واحدة، ومش بيكرر ذكرًا ثابتًا", async ({}, info) => {
  only(info.project.name);
  const w = worker({}, () => []);
  for (let i = 0; i < 4; i++) await w.push();
  expect(w.log).toHaveLength(4); // سفاري لازم يشوف إشعار مع كل رسالة
  expect(w.log.some((n) => n.body === BARE)).toBe(false);
  expect(w.shown.size).toBe(1);
  expect([...w.shown.values()][0].title).toContain("محتاجة تحديث");
});

test("عامل الخدمة: كل الأنواع بتظهر بنصها", async ({}, info) => {
  only(info.project.name);
  const ts = Math.floor(Date.now() / 1000);
  const queue: Item[] = [
    { kind: "p:dhuhr", idx: 0, ts }, { kind: "ask:dhuhr", idx: 0, ts }, { kind: "duha", idx: 0, ts }, { kind: "fri", idx: 0, ts },
    { kind: "am", idx: 0, ts }, { kind: "pm", idx: 0, ts }, { kind: "msg", title: "رسالة 💌", body: "نص" },
    { kind: "dhikr", idx: 2, ts }, { kind: "dhikr", idx: 11, ts: ts - 1 },
  ];
  const w = worker({ cfg: CFG, texts: TEXTS }, () => queue.splice(0, 1));
  for (let i = 0; i < 9; i++) await w.push();
  expect(w.shown.size).toBe(9);
  expect(new Set(w.log.map((n) => n.title + n.body)).size).toBe(9);
  expect(w.log.slice(-2).map((n) => n.body)).toEqual([salah.reminders.dhikr[2].text, salah.reminders.dhikr[11].text]);
});

test("عامل الخدمة: إشعارين لنفس الموعد في نفس اللحظة على آيفون (ما بيستبدلش بالعلامة) يفضل منهم واحد", async ({}, info) => {
  only(info.project.name);
  const ts = Math.floor(Date.now() / 1000), queue: Item[] = [{ kind: "pre:dhuhr", idx: 0, ts }];
  const w = worker({ cfg: CFG, texts: TEXTS, plan: [[ts, "pre:dhuhr", 0]] }, () => queue.splice(0, 1), true);
  await Promise.all([w.push(), w.push()]);
  expect(w.log).toHaveLength(2);
  expect(w.shown.size).toBe(1);
});

test("عامل الخدمة: لو السحب فشل مرة بيحاول تاني ويعرض النص الصحيح", async ({}, info) => {
  only(info.project.name);
  let n = 0;
  const w = worker({ cfg: CFG, texts: TEXTS }, () => (n++ ? [{ kind: "msg", title: "رسالة 💌", body: "نص" }] : new Error("net")));
  await w.push();
  expect(w.pulls()).toBe(2);
  expect(w.log.map((x) => x.title)).toEqual(["رسالة 💌"]);
});

/* ===== التطبيق ===== */
const TOUR_DONE = { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } };
const TEACHER = { user_id: "T1", name: "فاطمة", role: "teacher", class_id: "C1", avatar: "" };
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "🌙", gender: "m" };

// جهاز مفعّل عليه الإشعارات، و«السيرفر» بيرد بخطأ لو fail اتحدد
async function device(page: Page, user: object, opt: { cache?: boolean; synced?: string; fail?: () => string } = {}) {
  const calls: string[] = [];
  await page.route(/script\.google\.com\/macros/, async (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as { action: string };
    calls.push(b.action);
    const err = opt.fail?.();
    if (err) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, error: err }) });
    const data = b.action === "tourGet" ? TOUR_DONE : b.action === "pushSubscribe" ? { key: "b".repeat(64) } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript(({ user, cache, synced }) => {
    if (!sessionStorage.getItem("t_init")) {
      sessionStorage.setItem("t_init", "1"); localStorage.setItem("t_sub", "1");
      localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(user));
      if (synced) localStorage.setItem("serah_push_sync", synced);
      if (cache) void caches.open("serah-notify").then((c) => c.put(`${location.origin}/Serah/__notify/cfg`, new Response(JSON.stringify({ key: "old" }))));
    }
    const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/test", unsubscribe: async () => { localStorage.removeItem("t_sub"); return true; } };
    const reg = { pushManager: { getSubscription: async () => (localStorage.getItem("t_sub") ? sub : null) } };
    Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg, addEventListener() {}, removeEventListener() {} } });
    (window as unknown as { PushManager: unknown }).PushManager = function () {};
    Object.defineProperty(Notification, "permission", { get: () => "granted" });
  }, { user, cache: opt.cache ?? false, synced: opt.synced ?? "" });
  return calls;
}
const state = (page: Page) => page.evaluate(async () => ({ sub: !!localStorage.getItem("t_sub"), cfg: (await (await caches.open("serah-notify")).keys()).some((r) => r.url.endsWith("/cfg")) }));
const chromeOnly = (name: string) => test.skip(name === "iphone", "محاكاة PushManager على كروم");

test("جهاز ضاع مفتاحه بيتصلّح لوحده من أول شاشة تتفتح، حتى لو اتزامن من شوية", async ({ page }, info) => {
  chromeOnly(info.project.name);
  const calls = await device(page, KID, { synced: `${Date.now()}:S1` });
  await page.goto("/Serah/kid/");
  await expect.poll(() => calls.filter((a) => a === "pushSubscribe").length).toBe(1);
  await expect.poll(() => state(page)).toEqual({ sub: true, cfg: true });
});

test("خروج المعلمة بيقفل اشتراك الجهاز مع مسح مفتاحه", async ({ page }, info) => {
  chromeOnly(info.project.name);
  const calls = await device(page, TEACHER, { cache: true });
  await page.goto("/Serah/teacher/");
  await page.getByRole("button", { name: "حسابي والإعدادات" }).click();
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await page.waitForURL(/teacher\/login/);
  await expect.poll(() => state(page)).toEqual({ sub: false, cfg: false });
  expect(calls).toContain("pushUnsubscribe");
});

test("انتهاء مدة الدخول (٣٠ يوم) ما يكسرش إشعارات الجهاز، وتغيير الرمز السري بيقفلها", async ({ page }, info) => {
  chromeOnly(info.project.name);
  let err = "";
  await device(page, KID, { cache: true, fail: () => err });
  await page.goto("/Serah/kid/");
  await expect.poll(async () => (await state(page)).cfg).toBe(true);
  err = "انتهت الجلسة";
  await page.reload();
  await page.waitForURL(/\/Serah\/$/);
  expect(await state(page)).toEqual({ sub: true, cfg: true });

  err = "انتهت الجلسة — تغيّر الرمز السري، يلزم الدخول مرة أخرى";
  await page.evaluate((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, KID);
  await page.goto("/Serah/kid/");
  await page.waitForURL(/\/Serah\/$/);
  await expect.poll(() => state(page)).toEqual({ sub: false, cfg: false });
});

test("صفحة الصلاة والإطار بيزامنوا مع بعض: تسجيل واحد بس للجهاز", async ({ page }, info) => {
  chromeOnly(info.project.name);
  const calls = await device(page, KID);
  await page.goto("/Serah/kid/prayer/");
  await expect.poll(() => calls.filter((a) => a === "pushSubscribe").length).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  expect(calls.filter((a) => a === "pushSubscribe")).toHaveLength(1);
});
