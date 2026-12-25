"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, ArrowDown, ArrowUp, CalendarClock, CheckCircle2, Eye, EyeOff, Loader2, Megaphone, Pencil, Plus, Trash2, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { linkOf, type LearnAudience, type LearnCheck } from "@/lib/learn";
import { coverLink, coverSrc, fmtWhen, type AdminEp, type AdminSeries, type StoriesAdmin, type StoryAnnAud, type StoryViewer } from "@/lib/stories";
import { LearnPlayer, Thumb } from "@/components/learn/learn-player";
import { Icon3D } from "@/components/icon3d";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const n = (x: number) => x.toLocaleString("ar-EG");
const AUD: [LearnAudience, string][] = [["student", "الأطفال"], ["parent", "أولياء الأمور"], ["teacher", "المعلمات"], ["admin", "المعلمات الأدمن"]];
const ANN: [StoryAnnAud, string][] = [["all", "كل المنصة"], ["student", "كل الأطفال"], ["parent", "أولياء الأمور"], ["teacher", "المعلمات"], ["class", "فصول معيّنة"]];
const ROLE: Record<string, string> = { student: "طفل", teacher: "معلمة", admin: "أدمن", parent: "ولي أمر", superadmin: "المطوّر" };
const audText = (a: LearnAudience[]) => a.length === AUD.length ? "الكل" : AUD.filter(([k]) => a.includes(k)).map(([, l]) => l).join("، ");
const card = "rounded-[24px] border bg-card p-3 shadow-soft";
const field = "flex flex-col gap-1.5 text-sm font-bold";
const modal = "max-h-[90svh] overflow-y-auto rounded-[28px] sm:max-w-xl";
// datetime-local بالتوقيت المحلي للجهاز
const toLocal = (t: number) => { if (!t) return ""; const d = new Date(t - new Date(t).getTimezoneOffset() * 60e3); return d.toISOString().slice(0, 16); };
const fromLocal = (s: string) => (s ? new Date(s).getTime() : 0);

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={cn("h-11 rounded-full border px-4 text-sm font-bold transition active:scale-95", on ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{on && "✓ "}{children}</button>;
}

// إدارة «القصص» (المطوّر بس): المسلسلات وترتيبها، والحلقات وترتيبها ومواعيدها وإعلانها، ومين شاف
export function StoriesManage() {
  const a = useApi<StoriesAdmin>("storiesAdmin");
  const [now] = useState(() => Date.now());
  const [series, setSeries] = useState<AdminSeries | "new" | null>(null);
  const [ep, setEp] = useState<{ e: AdminEp | null; series_id: string } | null>(null);
  const [del, setDel] = useState<{ title: string; note: string; run: () => Promise<unknown> } | null>(null);
  const [views, setViews] = useState<AdminEp | null>(null);
  const [busy, setBusy] = useState(false);
  const d = a.data;
  const byId = new Map((d?.episodes ?? []).map((e) => [e.ep_id, e]));
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); await a.reload(); if (ok) toast.success(ok); return true; }
    catch (e) { toast.error((e as Error).message); return false; } finally { setBusy(false); }
  };
  const swap = (ids: string[], i: number, by: number) => { const x = [...ids]; [x[i], x[i + by]] = [x[i + by], x[i]]; return x; };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3"><Icon3D name="books" size={52} float />
        <div className="min-w-0 flex-1"><h1 className="font-heading text-2xl font-extrabold">إدارة «القصص»</h1><p className="text-sm text-muted-foreground">المسلسلات والحلقات، والمواعيد، والإعلان الأوتوماتيك، ومين شاف</p></div>
        <Link href="/teacher/stories/?view=1" className="flex h-11 items-center gap-2 rounded-2xl bg-secondary px-4 font-bold"><Eye className="size-5" /> معاينة</Link>
      </div>
      {a.error && <p role="alert" className="rounded-2xl bg-destructive/10 p-3 font-bold text-destructive">{a.error} <button type="button" onClick={a.reload} className="underline">إعادة المحاولة</button></p>}
      {!d ? (!a.error && <Skeleton className="h-60 rounded-[24px]" />) : (
        <>
          <Button variant="hero" size="lg2" className="w-fit" onClick={() => setSeries("new")}><Plus /> مسلسل جديد</Button>
          {!d.series.length && <p className={cn(card, "p-8 text-center text-muted-foreground")}>لسه مفيش مسلسلات. اعمل مسلسل (مثلًا «حكايات قبل الهلال») وضيف فيه الحلقات.</p>}
          <ol aria-label="المسلسلات" className="flex flex-col gap-4">
            {d.series.map((s, si) => (
              <li key={s.series_id} data-testid="admin-series" className={cn(card, "flex flex-col gap-3 p-4")}>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-40 flex-1">
                    <p className="font-heading text-lg font-extrabold">{s.title} <span className="text-sm text-muted-foreground">({n(s.episodes.length)} حلقة)</span></p>
                    {s.hint && <p className="text-xs leading-6 text-muted-foreground">{s.hint}</p>}{!s.visible && <p className="text-xs font-bold text-destructive">مخفي</p>}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-xl" disabled={busy || si === 0} aria-label={`طلّع ${s.title} لفوق`} onClick={() => void run(() => api("storySort", { series: swap(d.series.map((x) => x.series_id), si, -1) }))}><ArrowUp /></Button>
                    <Button variant="ghost" size="icon-xl" disabled={busy || si === d.series.length - 1} aria-label={`نزّل ${s.title} لتحت`} onClick={() => void run(() => api("storySort", { series: swap(d.series.map((x) => x.series_id), si, 1) }))}><ArrowDown /></Button>
                    <Button variant="secondary" size="icon-xl" aria-label={`تعديل ${s.title}`} onClick={() => setSeries(s)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-xl" className="text-destructive" aria-label={`مسح ${s.title}`} onClick={() => setDel({ title: `مسح مسلسل «${s.title}»؟`, note: "لازم تمسح حلقاته الأول، أو اخفيه بدل المسح.", run: () => api("storyDeleteSeries", { series_id: s.series_id }) })}><Trash2 /></Button>
                  </div>
                </div>
                <ol aria-label={`حلقات ${s.title}`} className="flex flex-col gap-2">
                  {s.episodes.map((id, i) => { const e = byId.get(id); if (!e) return null; const later = e.publish_at > now;
                    return (
                      <li key={id} data-testid="admin-ep" className="flex flex-wrap items-center gap-3 rounded-2xl border p-2">
                        <span className={cn("block aspect-video w-28 shrink-0 overflow-hidden rounded-xl", !e.visible && "opacity-50")}><Thumb v={coverSrc(e.cover) ?? { kind: e.kind!, ref: e.ref!, rkey: e.rkey ?? "" }} /></span>
                        <div className="flex min-w-40 flex-1 flex-col gap-0.5">
                          <p className="font-bold leading-7">{n(i + 1)}. {e.title}</p>
                          <p className="text-xs leading-6 text-muted-foreground">يظهر لـ: {audText(e.audience)}</p>
                          {later ? <p className="flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300"><CalendarClock className="size-3.5" /> تنزل {fmtWhen(e.publish_at)}</p> : <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">نازلة ✓</p>}
                          {e.ann?.on && <p className="flex items-center gap-1 text-xs font-bold text-primary"><Megaphone className="size-3.5" /> إعلان أوتوماتيك: {ANN.filter(([k]) => e.ann!.audience.includes(k)).map(([, l]) => l).join("، ")}</p>}
                          {!e.visible && <p className="flex items-center gap-1 text-xs font-bold text-destructive"><EyeOff className="size-3.5" /> مخفية</p>}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <Button variant="secondary" size="lg2" aria-label={`مين شاف ${e.title}`} onClick={() => setViews(e)}><Users /> {n(e.views.total)}</Button>
                          <Button variant="ghost" size="icon-xl" disabled={busy || i === 0} aria-label={`طلّع ${e.title} لفوق`} onClick={() => void run(() => api("storySort", { series_id: s.series_id, episodes: swap(s.episodes, i, -1) }))}><ArrowUp /></Button>
                          <Button variant="ghost" size="icon-xl" disabled={busy || i === s.episodes.length - 1} aria-label={`نزّل ${e.title} لتحت`} onClick={() => void run(() => api("storySort", { series_id: s.series_id, episodes: swap(s.episodes, i, 1) }))}><ArrowDown /></Button>
                          <Button variant="secondary" size="icon-xl" aria-label={`تعديل ${e.title}`} onClick={() => setEp({ e, series_id: s.series_id })}><Pencil /></Button>
                          <Button variant="ghost" size="icon-xl" className="text-destructive" aria-label={`مسح ${e.title}`} onClick={() => setDel({ title: `مسح حلقة «${e.title}»؟`, note: "هتتشال من المسلسل، والإعلان اللي لسه ما طلعش هيتلغي. الفيديو الأصلي مش هيتأثر.", run: () => api("storyDeleteEpisode", { ep_id: e.ep_id }) })}><Trash2 /></Button>
                        </div>
                      </li>
                    ); })}
                </ol>
                <Button variant="secondary" size="lg2" className="w-fit" onClick={() => setEp({ e: null, series_id: s.series_id })}><Plus /> حلقة جديدة</Button>
              </li>
            ))}
          </ol>
        </>
      )}

      <Dialog open={!!series} onOpenChange={(o) => !o && !busy && setSeries(null)}>
        <DialogContent className={modal}>{series && <SeriesForm s={series === "new" ? null : series} busy={busy} onSave={async (p) => { if (await run(() => api("storySaveSeries", p), "المسلسل اتحفظ")) setSeries(null); }} />}</DialogContent>
      </Dialog>
      <Dialog open={!!ep} onOpenChange={(o) => !o && !busy && setEp(null)}>
        <DialogContent className={modal}>{ep && d && <EpisodeForm e={ep.e} seriesId={ep.series_id} series={d.series} classes={d.classes} busy={busy}
          onSave={async (p) => { setBusy(true); try { const r = await api<{ announced: number; scheduled: boolean }>("storySaveEpisode", p); await a.reload(); toast.success(r.announced ? (r.scheduled ? `الحلقة اتحفظت، والإعلان هيطلع في ميعادها (${n(r.announced)})` : `الحلقة نزلت وطلع الإعلان (${n(r.announced)})`) : "الحلقة اتحفظت"); setEp(null); } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); } }} />}</DialogContent>
      </Dialog>
      <Dialog open={!!views} onOpenChange={(o) => !o && setViews(null)}>
        <DialogContent className={modal}>{views && <ViewsList e={views} />}</DialogContent>
      </Dialog>
      <Dialog open={!!del} onOpenChange={(o) => !o && !busy && setDel(null)}>
        <DialogContent className="rounded-[28px] sm:max-w-sm">
          <DialogHeader><DialogTitle>{del?.title}</DialogTitle><DialogDescription>{del?.note}</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2"><Button variant="secondary" size="lg2" disabled={busy} onClick={() => setDel(null)}>رجوع</Button><Button variant="destructive" size="lg2" disabled={busy} onClick={async () => { if (del && await run(del.run, "اتمسح")) setDel(null); }}>{busy && <Loader2 className="animate-spin" />} مسح</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SeriesForm({ s, busy, onSave }: { s: AdminSeries | null; busy: boolean; onSave: (p: Record<string, unknown>) => void }) {
  const [title, setTitle] = useState(s?.title ?? "");
  const [hint, setHint] = useState(s?.hint ?? "");
  const [cover, setCover] = useState(s ? coverLink(s.cover) : "");
  const [visible, setVisible] = useState(s?.visible ?? true);
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); onSave({ series_id: s?.series_id, title: title.trim(), hint: hint.trim(), cover: cover.trim(), visible }); }}>
      <DialogHeader><DialogTitle>{s ? "تعديل المسلسل" : "مسلسل جديد"}</DialogTitle><DialogDescription>المسلسل بيظهر لو فيه حلقة نازلة أو جاية للمستخدم</DialogDescription></DialogHeader>
      <label className={field}>اسم المسلسل<Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} className="h-12 rounded-xl text-base" placeholder="حكايات قبل الهلال" /></label>
      <label className={field}>جملة تعريفية (اختياري)<Input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={150} className="h-12 rounded-xl text-base" placeholder="حلقة كل خميس لحد رمضان" /></label>
      <label className={field}>لينك صورة الغلاف من يوتيوب أو درايف (اختياري)<Input value={cover} onChange={(e) => setCover(e.target.value)} dir="ltr" inputMode="url" className="h-12 rounded-xl text-base" /></label>
      <label className="flex h-11 items-center justify-between font-bold">ظاهر للمستخدمين<Switch checked={visible} onCheckedChange={setVisible} aria-label="ظاهر للمستخدمين" /></label>
      <DialogFooter><Button type="submit" variant="hero" size="lg2" disabled={busy || !title.trim()}>{busy && <Loader2 className="animate-spin" />} حفظ</Button></DialogFooter>
    </form>
  );
}

function EpisodeForm({ e, seriesId, series, classes, busy, onSave }: { e: AdminEp | null; seriesId: string; series: AdminSeries[]; classes: StoriesAdmin["classes"]; busy: boolean; onSave: (p: Record<string, unknown>) => void }) {
  const [now] = useState(() => Date.now());
  const [sid, setSid] = useState(e?.series_id ?? seriesId);
  const [url, setUrl] = useState(e?.kind && e.ref ? linkOf({ kind: e.kind, ref: e.ref, rkey: e.rkey ?? "" }) : "");
  const [title, setTitle] = useState(e?.title ?? "");
  const [description, setDescription] = useState(e?.description ?? "");
  const [cover, setCover] = useState(e ? coverLink(e.cover) : "");
  const [aud, setAud] = useState<LearnAudience[]>(e?.audience ?? AUD.map(([k]) => k));
  const all = aud.length === AUD.length;
  const [visible, setVisible] = useState(e?.visible ?? true);
  const [later, setLater] = useState(!!(e && e.publish_at > now));
  const [when, setWhen] = useState(e && e.publish_at > now ? toLocal(e.publish_at) : "");
  const [annOn, setAnnOn] = useState(e ? !!e.ann?.on : true);
  const [annAud, setAnnAud] = useState<StoryAnnAud[]>(e?.ann?.audience ?? ["all"]);
  const [annCls, setAnnCls] = useState<string[]>(e?.ann?.classes ?? []);
  const [annTitle, setAnnTitle] = useState(e?.ann?.title ?? "");
  const [annBody, setAnnBody] = useState(e?.ann?.body ?? "");
  const [teaserOn, setTeaserOn] = useState(e ? !!e.ann?.teaser_on : true);
  const [teaser, setTeaser] = useState(e?.ann?.teaser ?? "");
  const [teaserTitle, setTeaserTitle] = useState(e?.ann?.teaser_title ?? "");
  const [teaserWhen, setTeaserWhen] = useState(e?.ann?.teaser_from && e.ann.teaser_from > now ? toLocal(e.ann.teaser_from) : "");
  const [liveOn, setLiveOn] = useState(e ? e.ann?.live_on !== false : true);
  const wasLive = !!e && !(e.publish_at > now);
  const [res, setRes] = useState<{ url: string; check?: LearnCheck; error?: string } | null>(null);
  const seq = useRef(0);
  const link = url.trim();
  useEffect(() => {
    const my = ++seq.current;
    if (!link) return;
    const t = setTimeout(async () => {
      try { const c = await api<LearnCheck>("learnCheck", { url: link }); if (my !== seq.current) return; setRes({ url: link, check: c }); if (c.title) setTitle((x) => x || c.title); }
      catch (x) { if (my === seq.current) setRes({ url: link, error: (x as Error).message }); }
    }, 600);
    return () => clearTimeout(t);
  }, [link]);
  const cur = res?.url === link ? res : null, c = cur?.check;
  const pub = later ? fromLocal(when) : 0;
  const togAnn = (k: StoryAnnAud) => setAnnAud((x) => k === "all" ? ["all"] : x.includes(k) ? x.filter((i) => i !== k) : [...x.filter((i) => i !== "all"), k]);
  const bad = !title.trim() || !link || !aud.length || !!cur?.error || (later && !(pub > now)) || (annOn && (!annAud.length || (annAud.includes("class") && !annCls.length) || (later && teaserOn && !teaser.trim())));
  return (
    <form className="flex flex-col gap-4" onSubmit={(x) => { x.preventDefault(); onSave({ ep_id: e?.ep_id, series_id: sid, url: link, title: title.trim(), description: description.trim(), cover: cover.trim(), audience: aud, visible, publish_at: pub,
      ann: { on: annOn, audience: annAud, classes: annCls, title: annTitle.trim(), body: annBody.trim(), teaser_on: later && teaserOn, teaser: teaser.trim(), teaser_title: teaserTitle.trim(), teaser_from: fromLocal(teaserWhen), live_on: liveOn } }); }}>
      <DialogHeader><DialogTitle>{e ? "تعديل الحلقة" : "حلقة جديدة"}</DialogTitle><DialogDescription>لينك من يوتيوب (يفضّل «غير مُدرج») أو ملف فيديو من جوجل درايف</DialogDescription></DialogHeader>
      <label className={field}>المسلسل
        <select value={sid} onChange={(x) => setSid(x.target.value)} className="h-12 rounded-xl border bg-background px-3 text-base">{series.map((s) => <option key={s.series_id} value={s.series_id}>{s.title}</option>)}</select>
      </label>
      <label className={field}>لينك الفيديو<Input value={url} onChange={(x) => setUrl(x.target.value)} dir="ltr" inputMode="url" placeholder="https://youtu.be/..." className="h-12 rounded-xl text-base" /></label>
      <div aria-live="polite">
        {link && !cur && <p className="flex items-center gap-2 text-sm font-bold text-muted-foreground"><Loader2 className="size-4 animate-spin" /> بنتأكد من اللينك…</p>}
        {cur?.error && <p className="flex items-start gap-2 text-sm font-bold text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {cur.error}</p>}
        {c && (c.ok ? <p className="flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-4" /> الفيديو متاح وهيشتغل للكل</p>
          : <p className={cn("flex items-start gap-2 rounded-2xl p-3 text-sm font-bold leading-7", c.ok === false ? "bg-destructive/10 text-destructive" : "bg-amber-500/15")}><AlertTriangle className="mt-1.5 size-4 shrink-0" /> {c.note}</p>)}
      </div>
      {c && c.ok !== false && <LearnPlayer key={c.ref} v={{ ...c, title: title || "الحلقة" }} />}
      <label className={field}>اسم الحلقة<Input value={title} onChange={(x) => setTitle(x.target.value)} maxLength={100} className="h-12 rounded-xl text-base" /></label>
      <label className={field}>شرح قصير (اختياري)<Textarea value={description} onChange={(x) => setDescription(x.target.value)} maxLength={1000} rows={3} className="rounded-xl text-base" /></label>
      <label className={field}>لينك صورة الغلاف (اختياري، وإلا صورة الفيديو)<Input value={cover} onChange={(x) => setCover(x.target.value)} dir="ltr" inputMode="url" className="h-12 rounded-xl text-base" /></label>
      <fieldset><legend className="mb-1.5 text-sm font-bold">الحلقة تظهر لمين؟</legend>
        <div className="flex flex-wrap gap-2"><Chip on={all} onClick={() => setAud(all ? [] : AUD.map(([k]) => k))}>الكل</Chip>
          {AUD.map(([k, l]) => <Chip key={k} on={!all && aud.includes(k)} onClick={() => setAud((x) => x.length === AUD.length ? [k] : x.includes(k) ? x.filter((i) => i !== k) : [...x, k])}>{l}</Chip>)}</div>
      </fieldset>
      <fieldset className="flex flex-col gap-2 rounded-2xl border p-3"><legend className="px-1 text-sm font-bold">إمتى تنزل؟</legend>
        <div className="flex flex-wrap gap-2"><Chip on={!later} onClick={() => setLater(false)}>دلوقتي</Chip><Chip on={later} onClick={() => setLater(true)}>في ميعاد</Chip></div>
        {later && <><Input type="datetime-local" value={when} onChange={(x) => setWhen(x.target.value)} className="h-12 rounded-xl text-base" aria-label="ميعاد النزول" />
          <p className="text-xs leading-6 text-muted-foreground">لحد الميعاد بتظهر «قريبًا» بعدّ تنازلي من غير الفيديو.{pub > now && ` تنزل ${fmtWhen(pub)}`}</p></>}
      </fieldset>
      <fieldset className="flex flex-col gap-3 rounded-2xl border p-3"><legend className="px-1 text-sm font-bold">الإعلان</legend>
        <label className="flex h-11 items-center justify-between font-bold">إعلان أوتوماتيك للحلقة<Switch checked={annOn} onCheckedChange={setAnnOn} aria-label="إعلان أوتوماتيك" /></label>
        {annOn && <>
          <p className="text-sm font-bold">يوصل لمين؟</p>
          <div className="flex flex-wrap gap-2">{ANN.map(([k, l]) => <Chip key={k} on={annAud.includes(k)} onClick={() => togAnn(k)}>{l}</Chip>)}</div>
          {annAud.includes("class") && <div className="flex flex-wrap gap-2">{classes.map((cl) => <Chip key={cl.class_id} on={annCls.includes(cl.class_id)} onClick={() => setAnnCls((x) => x.includes(cl.class_id) ? x.filter((i) => i !== cl.class_id) : [...x, cl.class_id])}>{cl.name}</Chip>)}</div>}
          {later && (
            <div className="flex flex-col gap-2 rounded-2xl bg-amber-400/10 p-3">
              <label className="flex h-11 items-center justify-between font-bold">① «قريبًا»: مقطع تشويقي وعدّاد لحد ما تنزل<Switch checked={teaserOn} onCheckedChange={setTeaserOn} aria-label="إعلان قريبًا" /></label>
              {teaserOn && <>
                <label className={field}>لينك المقطع التشويقي (يوتيوب أو درايف)<Input value={teaser} onChange={(x) => setTeaser(x.target.value)} dir="ltr" inputMode="url" placeholder="https://youtu.be/..." className="h-12 rounded-xl text-base" /></label>
                <label className={field}>يبدأ يظهر إمتى؟ (فاضي = دلوقتي)<Input type="datetime-local" value={teaserWhen} onChange={(x) => setTeaserWhen(x.target.value)} className="h-12 rounded-xl text-base" aria-label="ميعاد بداية إعلان قريبًا" /></label>
                <label className={field}>عنوانه (اختياري)<Input value={teaserTitle} onChange={(x) => setTeaserTitle(x.target.value)} maxLength={80} placeholder={`قريبًا: ${title || "…"}`} className="h-12 rounded-xl text-base" /></label>
                <p className="text-xs leading-6 text-muted-foreground">بيظهر على الشاشة مرة لكل حساب، ويفضل متثبّت في لوحة الإعلانات بعدّاد كبير لحد ما الحلقة تنزل، وبعدها يختفي لوحده.</p>
              </>}
            </div>
          )}
          <div className="flex flex-col gap-2 rounded-2xl bg-emerald-500/10 p-3">
            <label className="flex h-11 items-center justify-between font-bold">{later ? "② لما تنزل: " : ""}إعلان فيه الحلقة نفسها<Switch checked={liveOn} onCheckedChange={setLiveOn} aria-label="إعلان بالحلقة" /></label>
            {liveOn && <>
              <label className={field}>عنوانه (اختياري)<Input value={annTitle} onChange={(x) => setAnnTitle(x.target.value)} maxLength={80} placeholder={`الحلقة نزلت: ${title || "…"}`} className="h-12 rounded-xl text-base" /></label>
              <label className={field}>جملة قصيرة (اختياري)<Input value={annBody} onChange={(x) => setAnnBody(x.target.value)} maxLength={200} placeholder="يلا نتفرج 🎬" className="h-12 rounded-xl text-base" /></label>
              <p className="text-xs leading-6 text-muted-foreground">الحلقة بتشتغل جوه الإعلان على طول، ومعاه إشعار على الموبايل.{wasLive ? " الحلقة نازلة: لو إعلانها طلع قبل كده مش هيتعاد." : ""}</p>
            </>}
          </div>
        </>}
      </fieldset>
      <label className="flex h-11 items-center justify-between font-bold">ظاهرة للمستخدمين<Switch checked={visible} onCheckedChange={setVisible} aria-label="ظاهرة للمستخدمين" /></label>
      <DialogFooter><Button type="submit" variant="hero" size="lg2" disabled={busy || bad}>{busy && <Loader2 className="animate-spin" />} حفظ</Button></DialogFooter>
    </form>
  );
}

function ViewsList({ e }: { e: AdminEp }) {
  const { data, loading } = useApi<StoryViewer[]>("storyViews", { ep_id: e.ep_id });
  const list = Array.isArray(data) ? data : [];
  const v = e.views;
  return (
    <div className="flex flex-col gap-3">
      <DialogHeader><DialogTitle>مين شاف «{e.title}»</DialogTitle>
        <DialogDescription>{n(v.total)} شافوها: {n(v.student)} طفل · {n(v.parent)} ولي أمر · {n(v.teacher + v.admin)} معلمة</DialogDescription></DialogHeader>
      {loading && !data ? <Skeleton className="h-32 rounded-2xl" /> : !list.length ? <p className="p-4 text-center text-sm text-muted-foreground">لسه محدش شافها</p> : (
        <ul className="flex flex-col gap-1">{list.map((x, i) => <li key={i} className="flex items-center justify-between gap-2 rounded-xl bg-secondary/60 px-3 py-2 text-sm"><b>{x.name}</b><span className="text-xs text-muted-foreground">{ROLE[x.role] ?? x.role}{x.class_name ? ` · ${x.class_name}` : ""}</span></li>)}</ul>
      )}
    </div>
  );
}
