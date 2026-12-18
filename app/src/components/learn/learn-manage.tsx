"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp, CheckCircle2, Eye, EyeOff, Loader2, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { fmtAt, linkOf, type AdminSection, type AdminVideo, type LearnAdmin, type LearnAudience, type LearnCheck, type LearnComment, type LearnInboxRow } from "@/lib/learn";
import { LearnPlayer, Thumb } from "@/components/learn/learn-player";
import { OrderTab, toOrders, type Drafts } from "@/components/learn/learn-order";
import { Thread } from "@/components/learn/learn-view";
import { KidAvatar } from "@/components/kid/kid-avatar";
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
const audText = (a: LearnAudience[]) => a.length === AUD.length ? "الكل" : AUD.filter(([k]) => a.includes(k)).map(([, l]) => l).join("، ");
const ROLE: Record<string, string> = { student: "طفل", teacher: "معلمة", admin: "أدمن", parent: "ولي أمر" };
const card = "rounded-[24px] border bg-card p-3 shadow-soft";
const field = "flex flex-col gap-1.5 text-sm font-bold";
const modal = "max-h-[90svh] overflow-y-auto rounded-[28px] sm:max-w-xl";
const TABS = [["videos", "الفيديوهات"], ["sections", "الأقسام"], ["order", "الترتيب"], ["comments", "التعليقات"]] as const;
type Tab = (typeof TABS)[number][0];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={cn("h-11 rounded-full border px-4 text-sm font-bold transition active:scale-95", on ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{on && "✓ "}{children}</button>;
}

// إدارة «تعلّم المنصة» (المطوّر بس): الفيديوهات، والأقسام وترتيبها، والتعليقات والرد عليها
export function LearnManage() { return <Suspense fallback={<Skeleton className="h-60 rounded-[28px]" />}><Inner /></Suspense>; }

function Inner() {
  const start = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>(TABS.some(([k]) => k === start) ? (start as Tab) : "videos");
  const a = useApi<LearnAdmin>("learnAdmin");
  const [video, setVideo] = useState<AdminVideo | "new" | null>(null);
  const [section, setSection] = useState<AdminSection | "new" | null>(null);
  const [del, setDel] = useState<{ title: string; note: string; run: () => Promise<unknown> } | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [busy, setBusy] = useState(false);
  const d = a.data;
  const nameOf = new Map((d?.sections ?? []).map((s) => [s.section_id, s.title]));

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); await a.reload(); if (ok) toast.success(ok); return true; }
    catch (e) { toast.error((e as Error).message); return false; } finally { setBusy(false); }
  };
  const moveSection = (i: number, by: number) => { const ids = d!.sections.map((s) => s.section_id); [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; void run(() => api("learnSort", { ids })); };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3"><Icon3D name="cap" size={52} float />
        <div className="min-w-0 flex-1"><h1 className="font-heading text-2xl font-extrabold">إدارة «تعلّم المنصة»</h1><p className="text-sm text-muted-foreground">الفيديوهات والأقسام والتعليقات</p></div>
        <Link href="/teacher/learn/" className="flex h-11 items-center gap-2 rounded-2xl bg-secondary px-4 font-bold"><Eye className="size-5" /> معاينة</Link>
      </div>
      <div role="tablist" aria-label="إدارة الفيديوهات" className="flex gap-1 rounded-[20px] border bg-card p-1">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("flex h-11 flex-auto items-center justify-center gap-1 rounded-2xl px-1 text-sm font-bold sm:text-base", tab === k ? "bg-hero text-white" : "text-muted-foreground")}>
            {label}{k === "comments" && !!d?.unread && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs text-white">{n(d.unread)}</span>}
          </button>
        ))}
      </div>
      {a.error && <p role="alert" className="rounded-2xl bg-destructive/10 p-3 font-bold text-destructive">{a.error} <button type="button" onClick={a.reload} className="underline">إعادة المحاولة</button></p>}

      {tab === "comments" ? <CommentsTab onSeen={a.reload} /> : !d ? (!a.error && <Skeleton className="h-60 rounded-[24px]" />) : tab === "videos" ? (
        <>
          <Button variant="hero" size="lg2" className="w-fit" onClick={() => setVideo("new")}><Plus /> إضافة فيديو</Button>
          {!d.videos.length && <p className={cn(card, "p-8 text-center text-muted-foreground")}>لسه مفيش فيديوهات. أضف أول فيديو بلينك من يوتيوب أو جوجل درايف.</p>}
          <ul aria-label="الفيديوهات" className="grid gap-3 lg:grid-cols-2">
            {d.videos.map((v) => (
              <li key={v.video_id} className={cn(card, "flex gap-3")}>
                <span className={cn("block aspect-video w-32 shrink-0 self-start overflow-hidden rounded-2xl sm:w-40", !v.visible && "opacity-50")}><Thumb v={v} /></span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="line-clamp-2 font-heading font-extrabold leading-7">{v.title}</p>
                  <p className="text-xs leading-6 text-muted-foreground">{v.kind === "youtube" ? "يوتيوب" : "جوجل درايف"} · {v.section_ids.length ? v.section_ids.map((s) => nameOf.get(s)).join("، ") : <b className="text-amber-600 dark:text-amber-300">مش في أي قسم، فمش ظاهر لحد</b>}</p>
                  <p className="flex items-start gap-1 text-xs font-bold leading-6"><Eye className="mt-1 size-3.5 shrink-0 text-primary" /> يظهر لـ: {audText(v.audience)}</p>
                  {!v.visible && <p className="flex items-center gap-1 text-xs font-bold text-destructive"><EyeOff className="size-3.5" /> مخفي</p>}
                  <div className="mt-auto flex justify-end gap-1">
                    <Button variant="secondary" size="icon-xl" aria-label={`تعديل ${v.title}`} onClick={() => setVideo(v)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-xl" className="text-destructive" aria-label={`مسح ${v.title}`} onClick={() => setDel({ title: `مسح فيديو «${v.title}»؟`, note: "هيتشال من كل الأقسام، وتعليقاته هتتمسح. الفيديو الأصلي على يوتيوب أو درايف مش هيتأثر.", run: () => api("learnDeleteVideo", { video_id: v.video_id }) })}><Trash2 /></Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : tab === "order" ? (
        <OrderTab sections={d.sections} sectionOrders={d.sectionOrders} videos={d.videos} views={AUD} drafts={drafts} setDrafts={setDrafts} busy={busy}
          onSave={async () => { if (await run(() => api("learnOrder", { orders: toOrders(drafts) }), "الترتيب اتحفظ")) setDrafts({}); }} />
      ) : (
        <>
          <Button variant="hero" size="lg2" className="w-fit" onClick={() => setSection("new")}><Plus /> إضافة قسم</Button>
          {!d.sections.length && <p className={cn(card, "p-8 text-center text-muted-foreground")}>لسه مفيش أقسام. اعمل قسم ورتّب فيه الفيديوهات.</p>}
          <ol aria-label="الأقسام" className="flex flex-col gap-3">
            {d.sections.map((s, i) => (
              <li key={s.section_id} className={cn(card, "flex flex-wrap items-center gap-2")}>
                <div className="min-w-40 flex-1">
                  <p className="font-heading text-lg font-extrabold">{s.title} <span className="text-sm text-muted-foreground">({n(s.videos.length)})</span></p>
                  {s.hint && <p className="text-xs leading-6 text-muted-foreground">{s.hint}</p>}{!s.visible && <p className="text-xs font-bold text-destructive">مخفي</p>}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon-xl" disabled={busy || i === 0} aria-label={`طلّع ${s.title} لفوق`} onClick={() => moveSection(i, -1)}><ArrowUp /></Button>
                  <Button variant="ghost" size="icon-xl" disabled={busy || i === d.sections.length - 1} aria-label={`نزّل ${s.title} لتحت`} onClick={() => moveSection(i, 1)}><ArrowDown /></Button>
                  <Button variant="secondary" size="icon-xl" aria-label={`تعديل ${s.title}`} onClick={() => setSection(s)}><Pencil /></Button>
                  <Button variant="ghost" size="icon-xl" className="text-destructive" aria-label={`مسح ${s.title}`} onClick={() => setDel({ title: `مسح قسم «${s.title}»؟`, note: "الفيديوهات نفسها مش هتتمسح، هتفضل في «الفيديوهات».", run: () => api("learnDeleteSection", { section_id: s.section_id }) })}><Trash2 /></Button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      <Dialog open={!!video} onOpenChange={(o) => !o && !busy && setVideo(null)}>
        <DialogContent className={modal}>{video && d && <VideoForm v={video === "new" ? null : video} sections={d.sections} busy={busy} onSave={async (p) => { if (await run(() => api("learnSaveVideo", p), "الفيديو اتحفظ")) setVideo(null); }} />}</DialogContent>
      </Dialog>
      <Dialog open={!!section} onOpenChange={(o) => !o && !busy && setSection(null)}>
        <DialogContent className={modal}>{section && d && <SectionForm s={section === "new" ? null : section} videos={d.videos} busy={busy} onSave={async (p) => { if (await run(() => api("learnSaveSection", p), "القسم اتحفظ")) setSection(null); }} />}</DialogContent>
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

function VideoForm({ v, sections, busy, onSave }: { v: AdminVideo | null; sections: AdminSection[]; busy: boolean; onSave: (p: Record<string, unknown>) => void }) {
  const [url, setUrl] = useState(v ? linkOf(v) : "");
  const [title, setTitle] = useState(v?.title ?? "");
  const [description, setDescription] = useState(v?.description ?? "");
  const [ids, setIds] = useState<string[]>(v?.section_ids ?? []);
  const [aud, setAud] = useState<LearnAudience[]>(v?.audience ?? AUD.map(([k]) => k));
  const all = aud.length === AUD.length;
  const [visible, setVisible] = useState(v?.visible ?? true);
  // نتيجة الفحص مربوطة باللينك اللي اتفحص: تغيير اللينك يلغيها لوحده
  const [res, setRes] = useState<{ url: string; check?: LearnCheck; error?: string } | null>(null);
  const seq = useRef(0);
  const link = url.trim();
  // فحص اللينك بعد ما يقف عن الكتابة: متاح للكل ولا لأ، وبيجيب اسم الفيديو
  useEffect(() => {
    const my = ++seq.current;
    if (!link) return;
    const t = setTimeout(async () => {
      try {
        const c = await api<LearnCheck>("learnCheck", { url: link });
        if (my !== seq.current) return;
        setRes({ url: link, check: c });
        if (c.title) setTitle((x) => x || c.title);
      } catch (e) { if (my === seq.current) setRes({ url: link, error: (e as Error).message }); }
    }, 600);
    return () => clearTimeout(t);
  }, [link]);
  const cur = res?.url === link ? res : null, c = cur?.check;
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); onSave({ video_id: v?.video_id, url: link, title: title.trim(), description: description.trim(), audience: aud, section_ids: ids, visible }); }}>
      <DialogHeader><DialogTitle>{v ? "تعديل الفيديو" : "إضافة فيديو"}</DialogTitle><DialogDescription>لينك فيديو من يوتيوب (يفضّل «غير مُدرج») أو ملف فيديو من جوجل درايف</DialogDescription></DialogHeader>
      <label className={field}>لينك الفيديو<Input value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" inputMode="url" placeholder="https://youtu.be/..." className="h-12 rounded-xl text-base" /></label>
      <div aria-live="polite">
        {link && !cur && <p className="flex items-center gap-2 text-sm font-bold text-muted-foreground"><Loader2 className="size-4 animate-spin" /> بنتأكد من اللينك…</p>}
        {cur?.error && <p className="flex items-start gap-2 text-sm font-bold text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {cur.error}</p>}
        {c && (c.ok ? <p className="flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-4" /> الفيديو متاح وهيشتغل للكل</p>
          : <p className={cn("flex items-start gap-2 rounded-2xl p-3 text-sm font-bold leading-7", c.ok === false ? "bg-destructive/10 text-destructive" : "bg-amber-500/15")}><AlertTriangle className="mt-1.5 size-4 shrink-0" /> {c.note}</p>)}
      </div>
      {c && c.ok !== false && <LearnPlayer key={c.ref} v={{ ...c, title: title || "الفيديو" }} />}
      <label className={field}>اسم الفيديو<Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} className="h-12 rounded-xl text-base" /></label>
      <label className={field}>شرح قصير (اختياري)<Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} className="rounded-xl text-base" /></label>
      <fieldset><legend className="mb-1.5 text-sm font-bold">يظهر لمين؟</legend>
        {/* «الكل» شغال: الضغط على نوع يختاره لوحده. وبعدها ينفع يزوّد أنواع تانية */}
        <div className="flex flex-wrap gap-2"><Chip on={all} onClick={() => setAud(all ? [] : AUD.map(([k]) => k))}>الكل</Chip>
          {AUD.map(([k, l]) => <Chip key={k} on={!all && aud.includes(k)} onClick={() => setAud((x) => x.length === AUD.length ? [k] : x.includes(k) ? x.filter((i) => i !== k) : [...x, k])}>{l}</Chip>)}</div>
        {!aud.length && <p role="status" className="mt-1.5 text-sm font-bold text-destructive">اختار نوع حساب واحد على الأقل</p>}
      </fieldset>
      <fieldset><legend className="mb-1.5 text-sm font-bold">الأقسام (ينفع أكتر من قسم)</legend>
        {sections.length ? <div className="flex flex-wrap gap-2">{sections.map((s) => <Chip key={s.section_id} on={ids.includes(s.section_id)} onClick={() => setIds((x) => x.includes(s.section_id) ? x.filter((i) => i !== s.section_id) : [...x, s.section_id])}>{s.title}</Chip>)}</div>
          : <p className="text-sm leading-7 text-muted-foreground">لسه مفيش أقسام. احفظ الفيديو، وبعدها اعمل قسم وضيفه فيه.</p>}
      </fieldset>
      <label className="flex h-11 items-center justify-between font-bold">ظاهر للمستخدمين<Switch checked={visible} onCheckedChange={setVisible} aria-label="ظاهر للمستخدمين" /></label>
      <DialogFooter><Button type="submit" variant="hero" size="lg2" disabled={busy || !title.trim() || !link || !aud.length || !!cur?.error}>{busy && <Loader2 className="animate-spin" />} حفظ</Button></DialogFooter>
    </form>
  );
}

function SectionForm({ s, videos, busy, onSave }: { s: AdminSection | null; videos: AdminVideo[]; busy: boolean; onSave: (p: Record<string, unknown>) => void }) {
  const [title, setTitle] = useState(s?.title ?? "");
  const [hint, setHint] = useState(s?.hint ?? "");
  const [visible, setVisible] = useState(s?.visible ?? true);
  const [list, setList] = useState<string[]>(s?.videos ?? []);
  const byId = new Map(videos.map((v) => [v.video_id, v]));
  const rest = videos.filter((v) => !list.includes(v.video_id));
  const move = (i: number, by: number) => setList((x) => { const y = [...x]; [y[i], y[i + by]] = [y[i + by], y[i]]; return y; });
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); onSave({ section_id: s?.section_id, title: title.trim(), hint: hint.trim(), visible, videos: list }); }}>
      <DialogHeader><DialogTitle>{s ? "تعديل القسم" : "إضافة قسم"}</DialogTitle><DialogDescription>اختار فيديوهات القسم ورتّبها. كل مستخدم هيشوف فيه الفيديوهات اللي تخص نوع حسابه بس</DialogDescription></DialogHeader>
      <label className={field}>اسم القسم<Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} className="h-12 rounded-xl text-base" /></label>
      <label className={field}>وصف قصير (اختياري)<Input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={150} className="h-12 rounded-xl text-base" /></label>
      <div>
        <p className="mb-1.5 text-sm font-bold">فيديوهات القسم بالترتيب</p>
        {!list.length && <p className="text-sm text-muted-foreground">اختار من الفيديوهات الموجودة تحت</p>}
        <ol aria-label="فيديوهات القسم" className="flex flex-col gap-1.5">
          {list.map((id, i) => {
            const t = byId.get(id)?.title ?? "";
            return (
              <li key={id} className="flex items-center gap-1 rounded-2xl bg-secondary/60 ps-3">
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{n(i + 1)}. {t}</span>
                <Button variant="ghost" size="icon-xl" disabled={i === 0} aria-label={`طلّع ${t} لفوق`} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button variant="ghost" size="icon-xl" disabled={i === list.length - 1} aria-label={`نزّل ${t} لتحت`} onClick={() => move(i, 1)}><ArrowDown /></Button>
                <Button variant="ghost" size="icon-xl" aria-label={`شيل ${t} من القسم`} onClick={() => setList((x) => x.filter((y) => y !== id))}><X /></Button>
              </li>
            );
          })}
        </ol>
      </div>
      {!!rest.length && (
        <div>
          <p className="mb-1.5 text-sm font-bold">أضف فيديو موجود</p>
          <ul aria-label="فيديوهات متاحة" className="flex max-h-60 flex-col gap-1.5 overflow-y-auto">
            {rest.map((v) => (
              <li key={v.video_id}><button type="button" aria-label={`ضيف ${v.title}`} onClick={() => setList((x) => [...x, v.video_id])} className="flex w-full items-center gap-3 rounded-2xl border p-1.5 text-start text-sm font-bold">
                <span className="block aspect-video w-16 shrink-0 overflow-hidden rounded-xl"><Thumb v={v} /></span><span className="min-w-0 flex-1"><span className="block truncate">{v.title}</span><span className="block truncate text-xs font-normal text-muted-foreground">{audText(v.audience)}</span></span><Plus className="me-2 size-5 text-primary" />
              </button></li>
            ))}
          </ul>
        </div>
      )}
      <label className="flex h-11 items-center justify-between font-bold">ظاهر للمستخدمين<Switch checked={visible} onCheckedChange={setVisible} aria-label="ظاهر للمستخدمين" /></label>
      <DialogFooter><Button type="submit" variant="hero" size="lg2" disabled={busy || !title.trim()}>{busy && <Loader2 className="animate-spin" />} حفظ</Button></DialogFooter>
    </form>
  );
}

function CommentsTab({ onSeen }: { onSeen: () => void }) {
  const box = useApi<LearnInboxRow[]>("learnInbox");
  const [open, setOpen] = useState<LearnInboxRow | null>(null);
  if (open) return <Reply key={`${open.video_id}:${open.user_id}`} row={open} onBack={() => { setOpen(null); void box.reload(); onSeen(); }} />;
  if (!box.data) return box.error ? <p role="alert" className={cn(card, "text-center font-bold text-destructive")}>{box.error}</p> : <Skeleton className="h-40 rounded-[24px]" />;
  if (!box.data.length) return <p className={cn(card, "p-8 text-center text-muted-foreground")}>لسه مفيش تعليقات</p>;
  return (
    <ul aria-label="التعليقات" className="flex flex-col gap-2">
      {box.data.map((r) => (
        <li key={`${r.video_id}:${r.user_id}`}>
          <button type="button" onClick={() => setOpen(r)} className={cn(card, "flex w-full items-center gap-3 text-start", r.unread > 0 && "border-primary")}>
            <KidAvatar value={r.avatar} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{r.name} <span className="text-xs font-normal text-muted-foreground">· {ROLE[r.role] ?? r.role} · {fmtAt(r.at)}</span></span>
              <span className="block truncate text-xs font-bold text-primary">🎬 {r.video}</span>
              <span className="block truncate text-sm text-muted-foreground">{r.last}</span>
            </span>
            {r.unread > 0 ? <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{n(r.unread)}</span> : r.answered && <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">تم الرد</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Reply({ row, onBack }: { row: LearnInboxRow; onBack: () => void }) {
  const who = { video_id: row.video_id, user_id: row.user_id };
  const t = useApi<LearnComment[]>("learnThread", who);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); await t.reload(); toast.success(ok); return true; } catch (e) { toast.error((e as Error).message); return false; } finally { setBusy(false); }
  };
  return (
    <section className={cn(card, "flex flex-col gap-3 p-4")}>
      <div className="flex items-center gap-2"><Button variant="secondary" size="icon-xl" aria-label="رجوع للتعليقات" onClick={onBack}><ArrowRight /></Button><KidAvatar value={row.avatar} size={40} />
        <div className="min-w-0"><h2 className="font-heading text-lg font-extrabold">{row.name}</h2><p className="truncate text-sm text-primary">🎬 {row.video}</p></div></div>
      {t.error && <p role="alert" className="font-bold text-destructive">{t.error}</p>}
      {!t.data ? <Skeleton className="h-24 rounded-2xl" /> : <Thread list={t.data} action={(c) => <button type="button" disabled={busy} aria-label="مسح التعليق" onClick={() => act(() => api("learnDeleteComment", { comment_id: c.comment_id }), "التعليق اتمسح")} className="ms-auto grid size-8 place-items-center rounded-full text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>} />}
      <form className="flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && !busy && await act(() => api("learnReply", { ...who, body: text.trim() }), "الرد اتبعت")) setText(""); }}>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={2} aria-label="الرد" placeholder="اكتب الرد" className="min-h-12 flex-1 rounded-2xl text-base" />
        <Button type="submit" variant="hero" size="icon-xl" aria-label="إرسال الرد" disabled={!text.trim() || busy}>{busy ? <Loader2 className="animate-spin" /> : <Send className="rtl:-scale-x-100" />}</Button>
      </form>
      <p className="text-xs text-muted-foreground">الرد بيظهر لصاحب التعليق بس، وبيوصله كمان في «رسائلي».</p>
    </section>
  );
}
