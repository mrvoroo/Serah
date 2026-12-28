import { CalculationMethod, Coordinates, PrayerTimes, type CalculationParameters } from "adhan";
import salah from "@/content/salah.json";

// مواقيت الصلاة تُحسب على الجهاز (مكتبة adhan) — تقريبية، والمعتمد أذان المسجد المحلي
export const PRAYER_IDS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerId = (typeof PRAYER_IDS)[number];
export const PRAYER_NAMES: Record<PrayerId, string> = { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };

export type Place = { name: string; lat: number; lng: number; auto?: boolean };
// مدينة افتراضية حسب المنطقة الزمنية للجهاز، وطريقة الحساب المعتمدة في كل بلد
const ZONES: Record<string, Place & { method: string }> = {
  "Asia/Riyadh": { name: "الرياض", lat: 24.7136, lng: 46.6753, method: "UmmAlQura" },
  "Africa/Cairo": { name: "القاهرة", lat: 30.0444, lng: 31.2357, method: "Egyptian" },
  "Asia/Dubai": { name: "دبي", lat: 25.2048, lng: 55.2708, method: "Dubai" },
  "Asia/Kuwait": { name: "الكويت", lat: 29.3759, lng: 47.9774, method: "Kuwait" },
  "Asia/Qatar": { name: "الدوحة", lat: 25.2854, lng: 51.531, method: "Qatar" },
  "Asia/Bahrain": { name: "المنامة", lat: 26.2285, lng: 50.586, method: "UmmAlQura" },
  "Asia/Muscat": { name: "مسقط", lat: 23.588, lng: 58.3829, method: "UmmAlQura" },
  "Asia/Amman": { name: "عمّان", lat: 31.9454, lng: 35.9284, method: "MuslimWorldLeague" },
};
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ""; } };
const zone = () => ZONES[tz()] ?? ZONES["Asia/Riyadh"];
// لنجوم الأذكار والأدعية: الخادم يحسب «اليوم» بمنطقة الجهاز الزمنية (نفس منطقة مواقيت الصلاة) وخط طول مكان المواقيت
export const dayContext = () => ({ tz: tz(), lng: Math.round(loadPlace().lng * 100) / 100 });
export const defaultPlace = (): Place => { const z = zone(); return { name: z.name, lat: z.lat, lng: z.lng }; };

function params(): CalculationParameters {
  const m = zone().method as keyof typeof CalculationMethod;
  return (CalculationMethod[m] ?? CalculationMethod.UmmAlQura)();
}

const PLACE_KEY = "serah_prayer_place";
export function loadPlace(): Place {
  try { const p = JSON.parse(localStorage.getItem(PLACE_KEY) || "null"); if (p && isFinite(p.lat) && isFinite(p.lng)) return p; } catch { /* افتراضي */ }
  return defaultPlace();
}
export function savePlace(p: Place | null) { try { if (p) localStorage.setItem(PLACE_KEY, JSON.stringify(p)); else localStorage.removeItem(PLACE_KEY); } catch { /* لا شيء */ } }

export type DayTimes = Record<PrayerId | "sunrise", Date>;
export function timesFor(date: Date, place: Place): DayTimes {
  const t = new PrayerTimes(new Coordinates(place.lat, place.lng), date, params());
  return { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
}

// تواريخ محلية بصيغة yyyy-mm-dd (لا toISOString لأنه بتوقيت جرينتش)
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (d: Date, n: number) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; };
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
// الأسبوع يبدأ السبت
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 1) % 7));
export const fmtTime = (d: Date) => d.toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
export const fmtDay = (d: Date, o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => d.toLocaleDateString("ar-EG", o);
export const fmtHijri = (d: Date) => { try { return d.toLocaleDateString("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }); } catch { return ""; } };

/* ===== جدول الإشعارات (١٤ يومًا) يُرسل للخادم الذي يرسلها في وقتها ===== */
export type NotifyPrefs = { prayer: boolean; dhikr: boolean; duha: boolean; friday: boolean; tasks: boolean; azkar: boolean };
export const DEFAULT_PREFS: NotifyPrefs = { prayer: true, dhikr: true, duha: true, friday: true, tasks: true, azkar: true };
// تذكير أذكار الصباح بعد الفجر بساعة، والمساء بعد العصر بساعة (بعد «صليت؟» بنص ساعة مش وراه على طول)
// (للطفل يرسله الخادم فقط لو فصله فُتح له ذكر)
export const AZKAR_AFTER_SEC = 60 * 60;
// التذكيرات غير الصلاة: بعيدة عن تنبيهات الصلاة ٢٥ دقيقة، وعن بعضها ٥٠ دقيقة (الخادم بيشترط ٢٠ و٤٥)
const GAP_PRAYER = 25 * 60, GAP_OTHER = 50 * 60;
const PREFS_KEY = "serah_notify_prefs";
export function loadPrefs(): NotifyPrefs { try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") }; } catch { return DEFAULT_PREFS; } }
export function savePrefs(p: NotifyPrefs) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* لا شيء */ } }

type PlanEntry = [number, string, number];
export const PRE_PRAYER_SEC = 10 * 60;
export const ASK_AFTER_SEC = 30 * 60;
const R = salah.reminders as { dhikr: unknown[]; duha: unknown[]; friday: { title: string; body: string; boys?: boolean }[] };
const fridayIdx = (re: RegExp, fallback: number) => { const i = R.friday.findIndex((f) => re.test(f.title + f.body)); return i >= 0 ? i : fallback; };

// رقم النص في كل تذكير من تاريخ اليوم نفسه (مش من يوم المزامنة ولا عشوائي): بيتغير كل يوم ويلف على كل النصوص.
// ٩٨: الخلفية بتقبل لحد ٩٩، ومع اللفّة ما بيتكررش نص يومين ورا بعض (٩٧ عدد أولي)
const textIdx = (dayNo: number, shift = 0) => (dayNo + shift) % 98;

// مولّد عشوائي ثابت لكل يوم لمواعيد الذكر (حتى لا تتغير مواعيد الذكر كل مرة يُعاد فيها الحساب)
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

export function buildPlan(place: Place, prefs: NotifyPrefs, girl: boolean, from = new Date(), days = 14): PlanEntry[] {
  const out: PlanEntry[] = [];
  const sec = (d: Date) => Math.floor(d.getTime() / 1000);
  const at = (day: Date, h: number, m = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i), dayNo = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 864e5), t = timesFor(day, place), r = rng(Number(iso(day).replace(/-/g, "")));
    // لكل صلاة ٣ تنبيهات بس: قبلها بـ١٠ دقائق «اقترب وقت الصلاة»، وعند الأذان «حان وقت الصلاة»،
    // و«صليت الظهر؟» بعده بنص ساعة يفتح جدول الصلاة ليعلّم عليها (الخادم لا يرسله لمن علّم خلاص)
    const pr: number[] = [];
    PRAYER_IDS.forEach((p) => { pr.push(sec(t[p]) - PRE_PRAYER_SEC, sec(t[p]), sec(t[p]) + ASK_AFTER_SEC); });
    if (prefs.prayer) PRAYER_IDS.forEach((p) => { out.push([sec(t[p]) - PRE_PRAYER_SEC, `pre:${p}`, textIdx(dayNo, 3)]); out.push([sec(t[p]), `p:${p}`, textIdx(dayNo)]); out.push([sec(t[p]) + ASK_AFTER_SEC, `ask:${p}`, i]); });
    // باقي التذكيرات: أي واحد قريب من تنبيه صلاة أو من تذكير تاني ما يتحطش
    const other: number[] = [];
    const fits = (ts: number) => !pr.some((x) => Math.abs(x - ts) < GAP_PRAYER) && !other.some((x) => Math.abs(x - ts) < GAP_OTHER);
    const add = (ts: number, kind: string, idx: number) => { if (!fits(ts)) return; other.push(ts); out.push([ts, kind, idx]); };
    if (prefs.friday && day.getDay() === 5) {
      add(sec(at(day, 8, 30)), "fri", fridayIdx(/الكهف/, 1));
      add(sec(new Date(t.dhuhr.getTime() - 75 * 60e3)), "fri", girl ? fridayIdx(/الصلاة على النبي/, 2) : fridayIdx(/الغسل|بكّر/, 4));
      add(sec(new Date(t.maghrib.getTime() - 45 * 60e3)), "fri", fridayIdx(/ساعة/, 3));
    }
    if (prefs.azkar) { add(sec(t.fajr) + AZKAR_AFTER_SEC, "am", textIdx(dayNo)); add(sec(t.asr) + AZKAR_AFTER_SEC, "pm", textIdx(dayNo, 3)); }
    // الضحى: منتصف ما بين الشروق والظهر
    if (prefs.duha) add(sec(new Date((t.sunrise.getTime() + t.dhuhr.getTime()) / 2)), "duha", textIdx(dayNo));
    if (prefs.dhikr) {
      // ٣ تذكيرات ذكر متوزعة على اليوم (٩ ص – ٨ م): واحد في كل تلت (الصبح، نص اليوم، آخر اليوم)،
      // في وقت فاضي أقرب ما يكون لنص التلت (مع تغيير بسيط كل يوم)
      [0, 1, 2].forEach((w) => {
        const from = w * 220, mid = from + 110 + Math.round((r() - 0.5) * 60);
        const c: number[] = [];
        for (let m = from; m < from + 220; m += 5) { const ts = sec(at(day, 9, m)); if (fits(ts)) c.push(ts); }
        const want = sec(at(day, 9, mid));
        c.sort((x, y) => Math.abs(x - want) - Math.abs(y - want));
        // خطوة ٧: يلف على كل الأذكار من غير تكرار، والأذكار المتشابهة (المتجاورة في القايمة) ما تجيش في نفس اليوم
        if (c.length) add(c[0], "dhikr", ((dayNo * 3 + w) * 7) % R.dhikr.length);
      });
    }
  }
  const now = sec(new Date());
  return out.filter((e) => e[0] > now).sort((a, b) => a[0] - b[0]);
}
