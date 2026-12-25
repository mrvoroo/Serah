// «القصص»: مسلسلات فيها حلقات (يوتيوب أو جوجل درايف). الحلقة اللي ميعادها لسه بتظهر «قريبًا» بعدّ تنازلي ومن غير لينك
import type { LearnAudience } from "@/lib/learn";

export type StoryEp = { ep_id: string; series_id: string; title: string; description: string; cover: string; publish_at: number; live: boolean; kind?: "youtube" | "drive"; ref?: string; rkey?: string; watched?: boolean };
export type StorySeries = { series_id: string; title: string; hint: string; cover: string; episodes: StoryEp[]; next: StoryEp | null };
export type StoriesData = { series: StorySeries[]; now: number };
export type StoryAnnAud = "all" | "student" | "parent" | "teacher" | "class";
export type StoryAnn = { on: boolean; audience: StoryAnnAud[]; classes: string[]; title: string; body: string; teaser_on?: boolean; teaser?: string; teaser_title?: string; teaser_from?: number; live_on?: boolean };
export type StoryViewsCount = { total: number; student: number; parent: number; teacher: number; admin: number };
export type AdminEp = StoryEp & { audience: LearnAudience[]; visible: boolean; ann: StoryAnn | null; views: StoryViewsCount };
export type AdminSeries = { series_id: string; title: string; hint: string; cover: string; visible: boolean; episodes: string[] };
export type StoriesAdmin = { series: AdminSeries[]; episodes: AdminEp[]; classes: { class_id: string; name: string }[] };
export type StoryViewer = { name: string; role: string; class_name: string; at: string };

// الغلاف «yt:ID» أو «drive:ID» ← مصدر الصورة (ولو مفيش غلاف: صورة الفيديو نفسه)
export function coverSrc(cover: string): { kind: "youtube" | "drive"; ref: string; rkey: string } | null {
  const m = /^(yt|drive):([A-Za-z0-9_-]{6,100})$/.exec(cover || "");
  return m ? { kind: m[1] === "yt" ? "youtube" : "drive", ref: m[2], rkey: "" } : null;
}
export const coverLink = (cover: string) => { const c = coverSrc(cover); return !c ? "" : c.kind === "youtube" ? `https://www.youtube.com/watch?v=${c.ref}` : `https://drive.google.com/file/d/${c.ref}/view`; };

// العدّ التنازلي: «بعد ٢ يوم و٥ ساعات» / «بعد ٣ ساعات و١٠ دقايق» / «بعد ٤٥ ثانية»
export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  const a = (x: number) => x.toLocaleString("ar-EG");
  const hh = (x: number) => (x === 1 ? "ساعة" : x === 2 ? "ساعتين" : x <= 10 ? `${a(x)} ساعات` : `${a(x)} ساعة`);
  const mm = (x: number) => (x === 1 ? "دقيقة" : x === 2 ? "دقيقتين" : x <= 10 ? `${a(x)} دقايق` : `${a(x)} دقيقة`);
  if (d) return `${d === 1 ? "يوم" : d === 2 ? "يومين" : `${a(d)} أيام`}${h ? ` و${hh(h)}` : ""}`;
  if (h) return `${hh(h)}${m ? ` و${mm(m)}` : ""}`;
  if (m) return mm(m);
  return `${a(s)} ثانية`;
}
export const fmtWhen = (t: number) => { try { return new Date(t).toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
