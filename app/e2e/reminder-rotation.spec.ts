import { test, expect } from "@playwright/test";
import azkar from "../src/content/morning-evening.json";
import salah from "../src/content/salah.json";
import { addDays, buildPlan, DEFAULT_PREFS, PRAYER_IDS } from "../src/lib/prayer";

// التذكيرات كانت بتكرر نفس النص كل يوم: أذكار الصباح بسبب مولّد عشوائي ضعيف، والصلاة والضحى لأن العدّ كان بيبدأ من يوم المزامنة
const PLACE = { name: "الرياض", lat: 24.7136, lng: 46.6753 };
const R = salah.reminders, K = azkar.reminders;
// الجهاز بيتزامن كل يوم: بناخد من كل جدول يومه الأول بس. ٢٠٠ يوم تغطي لفّة الرقم (٩٨) مرتين
const DAYS = Array.from({ length: 200 }, (_, i) => buildPlan(PLACE, { ...DEFAULT_PREFS, friday: false }, false, addDays(new Date(), i + 1), 1));
const seq = (kind: string) => DAYS.map((p) => p.find((e) => e[1] === kind)?.[2]).filter((x): x is number => x !== undefined);

function rotates(name: string, idx: number[], len: number) {
  const shown = idx.map((x) => x % len);
  expect(Math.max(...idx), name).toBeLessThan(100); // الخلفية بتقص أي رقم فوق ٩٩
  expect(shown.some((x, i) => i > 0 && x === shown[i - 1]), `${name}: نفس النص يومين ورا بعض`).toBe(false);
  expect(new Set(shown.slice(0, len)).size, `${name}: كل النصوص بتظهر`).toBeGreaterThanOrEqual(len - 1); // -1: يوم اللفّة
  expect(new Set(shown).size, name).toBe(len);
}

test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "منطق من غير متصفح: مرة واحدة تكفي"));

test("أذكار الصباح والمساء والضحى: نص مختلف كل يوم، وكل النصوص بتظهر", () => {
  for (const len of [K.adults.am.length, K.kids.boys.am.length, K.kids.girls.am.length]) rotates("am", seq("am"), len);
  for (const len of [K.adults.pm.length, K.kids.boys.pm.length, K.kids.girls.pm.length]) rotates("pm", seq("pm"), len);
  rotates("duha", seq("duha"), R.duha.length);
});

test("حديث الصلاة: بيتغير كل يوم لكل صلاة ولكل نوع حساب", () => {
  const who = [["all"], ["all", "boys"], ["all", "adults"], ["all", "boys", "adults"]];
  for (const p of PRAYER_IDS) for (const aud of who) {
    const len = R.prayerHadith.filter((h) => (h.prayer === p || h.prayer === "any") && aud.includes(h.aud)).length;
    rotates(`p:${p}`, seq(`p:${p}`), len);
    rotates(`pre:${p}`, seq(`pre:${p}`), len);
  }
});

test("«اذكر الله»: ٣ أذكار مختلفة في اليوم، ومن غير تكرار بين يومين، والـ٢٥ كلهم بيظهروا", () => {
  const all = DAYS.map((p) => p.filter((e) => e[1] === "dhikr").map((e) => e[2]));
  for (const d of all) expect(new Set(d).size).toBe(d.length);
  all.forEach((d, i) => { if (i) expect(d.some((x) => all[i - 1].includes(x))).toBe(false); });
  // اللفّة ٩ أيام، ولو تذكير ما لقاش وقت فاضي في يوم (قريب من صلاة) نصه بيظهر في اللفّة اللي بعدها
  expect(new Set(all.slice(0, 18).flat()).size).toBe(R.dhikr.length);
});
