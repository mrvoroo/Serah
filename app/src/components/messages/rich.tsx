"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExternalLink, FileText, Loader2, PlayCircle } from "lucide-react";
import { api, session } from "@/lib/api";
import { embedOf, hostOf, splitLinks, type Embed } from "@/lib/links";
import { AudioPlayer } from "@/components/audio-player";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/* أجزاء الرسائل والإعلانات: النص باللينكات، والعرض جوه المنصة (يوتيوب/درايف/صورة)، والرد السريع، والتصويت.
 * الأمان: كل النصوص بتتعرض كنص React (مفيش HTML)، واللينكات https بس، والـ iframe من قايمة ثابتة وفي sandbox */

const isKid = () => session.user()?.role === "student";

// لينك خارج المنصة: الطفل بيتسأل الأول «هتخرج من المنتهى»
function OutLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const [ask, setAsk] = useState(false);
  const host = hostOf(href);
  return (
    <>
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={className}
        onClick={(e) => { if (isKid()) { e.preventDefault(); setAsk(true); } }}>{children}</a>
      <Dialog open={ask} onOpenChange={setAsk}>
        <DialogContent className="rounded-[28px] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>هتخرج من المنتهى 🚪</DialogTitle>
            <DialogDescription>اللينك ده هيفتح موقع تاني: <b dir="ltr">{host}</b>. لو مش متأكد، اسأل بابا أو ماما الأول.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="secondary" size="lg" onClick={() => setAsk(false)}>خليني هنا</Button>
            <Button size="lg" onClick={() => { setAsk(false); window.open(href, "_blank", "noopener,noreferrer"); }}>افتح</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// النص: اللينكات بتبقى زراير (رسايل المنتهى بس — رسايل المستخدمين نص عادي)
export function RichText({ text, links = true, className }: { text: string; links?: boolean; className?: string }) {
  if (!links || !text.includes("https://")) return <p className={cn("whitespace-pre-wrap break-words", className)}>{text}</p>;
  return (
    <p className={cn("whitespace-pre-wrap break-words", className)}>
      {splitLinks(text).map((s, i) => s.t === "text" ? <span key={i}>{s.v}</span> : (
        <OutLink key={i} href={s.href} className="font-bold text-primary underline underline-offset-4 [overflow-wrap:anywhere]"><span dir="ltr">{s.label}</span></OutLink>
      ))}
    </p>
  );
}

// العرض جوه المنصة: يوتيوب بيبدأ بصورة الفيديو وزرار تشغيل (ما يحمّلش غير لما يضغط)، ودرايف وصورة على طول
export function LinkEmbed({ href, autoload = false, className }: { href: string; autoload?: boolean; className?: string }) {
  const e = embedOf(href);
  const [go, setGo] = useState(autoload);
  if (!e) return (
    <OutLink href={href} className={cn("flex items-center gap-3 rounded-2xl border bg-secondary/40 p-3 font-bold", className)}>
      <ExternalLink className="size-5 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate" dir="ltr">{hostOf(href)}</span><span className="text-sm text-primary">افتح</span>
    </OutLink>
  );
  return <EmbedView e={e} go={go} onGo={() => setGo(true)} className={className} />;
}

function EmbedView({ e, go, onGo, className }: { e: Embed; go: boolean; onGo: () => void; className?: string }) {
  if (e.kind === "image") return (
    // eslint-disable-next-line @next/next/no-img-element -- صورة من لينك خارجي (مفيش تحسين صور في التصدير الثابت)
    <img src={e.src} alt="صورة مرفقة" loading="lazy" referrerPolicy="no-referrer" className={cn("max-h-[60svh] w-full rounded-2xl border bg-secondary/40 object-contain", className)} />
  );
  if (e.kind === "youtube" && !go) return (
    <button type="button" onClick={onGo} aria-label="تشغيل الفيديو" className={cn("group relative block aspect-video w-full overflow-hidden rounded-2xl border bg-black", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- صورة الفيديو من يوتيوب */}
      <img src={e.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover opacity-90 transition group-hover:opacity-100" />
      <span className="absolute inset-0 grid place-items-center"><PlayCircle className="size-16 text-white drop-shadow-lg" /></span>
    </button>
  );
  return (
    <div className={cn("relative aspect-video w-full overflow-hidden rounded-2xl border bg-secondary/40", e.kind === "drive" && "aspect-[4/3]", className)}>
      {e.kind === "drive" && <FileText aria-hidden className="absolute inset-0 m-auto size-10 text-muted-foreground" />}
      <iframe src={e.src} title={e.kind === "youtube" ? "فيديو" : "ملف من درايف"} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
        // بدون allow-popups: الطفل ما يخرجش من المنصة لو ضغط على لوجو يوتيوب أو زرار الفتح في درايف
        sandbox="allow-scripts allow-same-origin allow-presentation"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
        className="relative size-full" />
    </div>
  );
}

// رسالة صوتية
export function VoiceNote({ id, className }: { id: string; className?: string }) {
  return <div className={cn("flex flex-col gap-1", className)}><span className="text-xs font-bold text-muted-foreground">🎙️ رسالة صوتية</span><AudioPlayer id={id} /></div>;
}

// الردود السريعة (قايمة ثابتة، مفيش نص حر)
export const REACTS: { id: string; label: string; short: string }[] = [
  { id: "jzk", label: "جزاكم الله خيرًا", short: "جزاكم الله خيرًا 🤲" },
  { id: "insha", label: "إن شاء الله", short: "إن شاء الله 🌟" },
  { id: "hamd", label: "الحمد لله", short: "الحمد لله 🤍" },
  { id: "mashallah", label: "ما شاء الله", short: "ما شاء الله ✨" },
  { id: "heart", label: "❤️", short: "❤️" },
];
export function QuickReplies({ msgId, value, onDone, className }: { msgId: string; value: string; onDone?: (v: string) => void; className?: string }) {
  const [cur, setCur] = useState(value);
  const [busy, setBusy] = useState("");
  const pick = async (id: string) => {
    const next = cur === id ? "" : id;
    setBusy(id);
    try { await api("msgReact", { msg_id: msgId, react: next }); setCur(next); onDone?.(next); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(""); }
  };
  return (
    <div role="group" aria-label="رد سريع" className={cn("flex flex-wrap gap-1.5", className)}>
      {REACTS.map((r) => (
        <button key={r.id} type="button" aria-pressed={cur === r.id} disabled={!!busy} onClick={() => pick(r.id)}
          className={cn("h-9 rounded-full border px-3 text-sm font-bold transition active:scale-95", cur === r.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary")}>
          {busy === r.id ? <Loader2 className="size-4 animate-spin" /> : r.short}
        </button>
      ))}
    </div>
  );
}

// التصويت: اختيار واحد، وبعده النتيجة بالنسبة
export type Poll = { options: string[]; mine: number; counts?: number[] };
export function PollBox({ msgId, poll, onDone }: { msgId: string; poll: Poll; onDone?: () => void }) {
  const [p, setP] = useState(poll);
  const [busy, setBusy] = useState(-1);
  const total = (p.counts ?? []).reduce((a, b) => a + b, 0);
  const vote = async (i: number) => {
    setBusy(i);
    try { const r = await api<{ choice: number; counts: number[] }>("msgVote", { msg_id: msgId, choice: i }); setP({ ...p, mine: r.choice, counts: r.counts }); toast.success("صوتك اتسجل 🗳️"); onDone?.(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(-1); }
  };
  const done = p.mine >= 0 || !!p.counts;
  return (
    <div role="group" aria-label="التصويت" className="flex flex-col gap-2">
      {p.options.map((o, i) => {
        const n = p.counts?.[i] ?? 0, pct = total ? Math.round((n / total) * 100) : 0;
        return done ? (
          <div key={i} className={cn("relative overflow-hidden rounded-2xl border p-3 font-bold", p.mine === i && "border-primary")}>
            <span aria-hidden className="absolute inset-y-0 start-0 bg-primary/15" style={{ width: `${pct}%` }} />
            <span className="relative flex items-center justify-between gap-2"><span>{p.mine === i && "✓ "}{o}</span><span className="text-sm">{pct.toLocaleString("ar-EG")}٪</span></span>
          </div>
        ) : (
          <button key={i} type="button" disabled={busy >= 0} onClick={() => vote(i)} className="flex h-12 items-center justify-between rounded-2xl border bg-card px-4 font-bold transition hover:bg-secondary active:scale-[0.98]">
            {o}{busy === i && <Loader2 className="size-4 animate-spin" />}
          </button>
        );
      })}
      {done && <p className="text-xs text-muted-foreground">{total.toLocaleString("ar-EG")} صوت</p>}
    </div>
  );
}

// زرار «ابدأ» في الإعلان: أماكن ثابتة في المنصة (الطفل بس — لباقي الأدوار المكان لو موجود عندهم)
export const CTA: Record<string, { label: string; kid: string; staff?: string; parent?: string }> = {
  quran: { label: "افتح القرآن 📖", kid: "/kid/quran/", staff: "/teacher/quran/", parent: "/parent/quran/" },
  azkar: { label: "الأذكار 📿", kid: "/kid/azkar/", staff: "/teacher/azkar/", parent: "/parent/azkar/" },
  prayer: { label: "الصلاة 🕌", kid: "/kid/prayer/", staff: "/teacher/prayer/", parent: "/parent/prayer/" },
  journey: { label: "رحلة الأنبياء 🌟", kid: "/kid/journey/" },
  games: { label: "الألعاب 🎮", kid: "/kid/games/" },
  names: { label: "أسماء الله الحسنى ✨", kid: "/kid/names/", staff: "/teacher/names/" },
  tasks: { label: "الاختبارات والواجبات 📝", kid: "/kid/tasks/" },
  duas: { label: "الأدعية 🤲", kid: "/kid/duas/" },
  hadith: { label: "الأحاديث 📜", kid: "/kid/hadith/" },
  lectures: { label: "المحاضرات 🎧", kid: "/kid/lectures/" },
  stories: { label: "اتفرج على الحلقة 🎬", kid: "/kid/stories/", staff: "/teacher/stories/", parent: "/parent/stories/" },
};
export function ctaHref(key: string): string {
  const ep = /^story:(SE[0-9a-f]{8})$/.exec(key || "");
  const c = CTA[ep ? "stories" : key]; if (!c) return "";
  if (ep) { const r = session.user()?.role, base = r === "student" ? c.kid : r === "parent" ? c.parent ?? "" : c.staff ?? ""; return base ? `${base}?e=${ep[1]}` : ""; }
  const r = session.user()?.role;
  return r === "student" ? c.kid : r === "parent" ? c.parent ?? "" : c.staff ?? "";
}
export function CtaButton({ cta, onGo }: { cta: string; onGo?: () => void }) {
  const href = ctaHref(cta);
  if (!href) return null;
  const story = cta.startsWith("story:") || cta === "stories";
  // القصص: نجيب القايمة من جديد علشان الحلقة اللي نزلت دلوقتي تظهر على طول
  return <Link href={href} onClick={() => { if (story) window.dispatchEvent(new Event("serah-stories")); onGo?.(); }} className={cn(buttonVariants({ variant: "hero", size: "lg2" }), "w-full")}>{cta.startsWith("story:") ? "اتفرج على الحلقة 🎬" : CTA[cta].label}</Link>;
}
