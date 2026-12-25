"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { BellRing, Eye, Loader2, Pin, PinOff, Plus, RotateCcw, Send, Square, Trash2, X } from "lucide-react";
import type { StoriesAdmin } from "@/lib/stories";
import { api, session } from "@/lib/api";
import { useApi, invalidate } from "@/hooks/use-api";
import { safeUrl } from "@/lib/links";
import { Icon3D } from "@/components/icon3d";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClassSelect, useClassScope } from "@/components/teacher/class-picker";
import { CTA, LinkEmbed, REACTS, RichText, VoiceNote } from "@/components/messages/rich";
import { PrayerSlots, VarChips, VoiceRecorder, type Voice } from "@/components/messages/composer-tools";
import { cn } from "@/lib/utils";

// رسالة أو إعلان: المطوّر للكل أو لدور أو لفصل أو لشخص، والأدمن لفصلها أو لطفل فيه.
// الرسالة: سحابة تحت أيقونة الرسائل وتفضل في «رسائلي». الإعلان: يظهر على الشاشة كلها أول ما يدخلوا، ويفضل في «لوحة الإعلانات».
type Aud = "all" | "student" | "teacher" | "parent" | "class" | "user";
type Kind = "msg" | "ann";
type Sent = {
  msg_id: string; kind: Kind; title: string; body: string; link: string; audio: string; audience: Aud; target: string; at: string; total: number; seen: number;
  reacts: Record<string, number>; poll: { options: string[]; counts: number[] } | null; starts_at: number; ends_at: number; pinned: boolean; cta: string;
  scheduled: boolean; active: boolean; auto: boolean; by: string;
};
const AUD_LABEL: Record<Aud, string> = { all: "الكل", student: "كل الأطفال", teacher: "كل المعلمات", parent: "كل أولياء الأمور", class: "فصل", user: "طفل واحد" };
const ar = (n: number) => n.toLocaleString("ar-EG");
const when = (t: number | string) => { try { return new Date(t).toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
const DUR: { id: string; label: string; ms: number }[] = [
  { id: "none", label: "لحد ما أشيله", ms: 0 }, { id: "1d", label: "يوم", ms: 864e5 }, { id: "3d", label: "٣ أيام", ms: 3 * 864e5 }, { id: "7d", label: "أسبوع", ms: 7 * 864e5 }, { id: "30d", label: "شهر", ms: 30 * 864e5 },
];

function Chips<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
          className={cn("h-10 rounded-2xl px-3 text-sm font-bold transition active:scale-95", value === o.v ? "bg-primary text-primary-foreground" : "bg-secondary")}>{o.l}</button>
      ))}
    </div>
  );
}

export default function SendMessage() {
  const sa = session.user()?.role === "superadmin";
  const scope = useClassScope();
  const cp = scope.class_id ? { class_id: scope.class_id } : {};
  const [kind, setKind] = useState<Kind>("msg");
  const [aud, setAud] = useState<Aud>(sa ? "student" : "class");
  const [kid, setKid] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [voice, setVoice] = useState<Voice | null>(null);
  const [voiceKey, setVoiceKey] = useState(0);
  const [skip, setSkip] = useState(5);
  const [dur, setDur] = useState("3d");
  const [pinned, setPinned] = useState(false);
  const [pollOn, setPollOn] = useState(false);
  const [opts, setOpts] = useState<string[]>(["", ""]);
  const [cta, setCta] = useState("");
  const [later, setLater] = useState(false);
  const [at, setAt] = useState("");
  const [push, setPush] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pv, setPv] = useState<{ name: string; body: string; title: string } | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null), titleRef = useRef<HTMLInputElement>(null);
  const kids = useApi<{ user_id: string; name: string }[]>("students", cp, { enabled: aud === "user" && scope.ready });
  const sent = useApi<Sent[]>("sentMessages");
  const dev = session.user()?.role === "superadmin";
  const st = useApi<StoriesAdmin>("storiesAdmin", {}, { enabled: dev });
  const auds: Aud[] = sa ? ["all", "student", "teacher", "parent", "class", "user"] : ["class", "user"];
  const ann = kind === "ann";
  const linkOk = !link.trim() || !!safeUrl(link.trim());
  const pollOpts = opts.map((o) => o.trim()).filter(Boolean);
  const startsAt = later && at ? new Date(at).getTime() : 0;
  const ready = linkOk && (aud !== "user" || kid) && (!later || startsAt > 0) && (!pollOn || pollOpts.length >= 2)
    && (ann ? !!title.trim() && (!!body.trim() || !!link.trim() || !!voice || pollOn) : !!body.trim() || !!voice || !!link.trim());

  const payload = () => {
    const durMs = DUR.find((d) => d.id === dur)?.ms ?? 0;
    return {
      ...cp, kind, audience: aud, user_id: kid, title: title.trim(), body: body.trim(), link: link.trim(), push,
      starts_at: startsAt || undefined, voice: voice ?? undefined,
      ...(ann ? { skip, pinned, cta, poll: pollOn ? pollOpts : undefined, ends_at: durMs ? (startsAt || Date.now()) + durMs : undefined } : {}),
    };
  };
  const reset = () => { setTitle(""); setBody(""); setLink(""); setVoice(null); setVoiceKey((k) => k + 1); setPollOn(false); setOpts(["", ""]); setCta(""); setPinned(false); setLater(false); setAt(""); setPv(null); };
  const send = async () => {
    if (later && startsAt <= Date.now() + 60e3) { toast.error("الميعاد لازم يكون بعد دلوقتي"); return; }
    setBusy(true);
    try {
      const r = await api<{ sent: number; scheduled: boolean }>("sendMessage", payload());
      toast.success(r.scheduled ? `اتجدولت، وهتوصل لـ ${ar(r.sent)} في ميعادها ⏰` : `${ann ? "الإعلان اتنشر" : "الرسالة اتبعتت"} لـ ${ar(r.sent)} 💌`);
      reset(); invalidate("sentMessages"); sent.reload();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const preview = async () => {
    try { setPv(await api<{ name: string; body: string; title: string }>("msgPreview", { ...cp, body, title, user_id: aud === "user" ? kid : "" })); }
    catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Icon3D name="speech" size={56} float />
        <div><h1 className="font-heading text-2xl font-extrabold">رسالة أو إعلان</h1><p className="text-sm leading-6 text-muted-foreground">الرسالة تظهر سحابة جنب أيقونة الرسائل، والإعلان يظهر على الشاشة كلها أول ما يدخلوا</p></div>
      </div>
      <section className="flex flex-col gap-3 rounded-[24px] border bg-card p-4 shadow-soft">
        <Chips label="النوع" value={kind} onChange={setKind} options={[{ v: "msg", l: "💌 رسالة" }, { v: "ann", l: "📢 إعلان" }]} />
        <Label>تبعتها لمين؟</Label>
        <Chips label="تبعتها لمين" value={aud} onChange={setAud} options={auds.map((a) => ({ v: a, l: AUD_LABEL[a] }))} />
        {(aud === "class" || aud === "user") && <ClassSelect scope={scope} />}
        {aud === "user" && (kids.loading && !kids.data ? <Skeleton className="h-11 rounded-xl" /> : (
          <select aria-label="اختيار الطفل" value={kid} onChange={(e) => setKid(e.target.value)} className="h-11 rounded-xl border bg-background px-3 text-base">
            <option value="">اختار الطفل…</option>
            {(kids.data ?? []).map((k) => <option key={k.user_id} value={k.user_id}>{k.name}</option>)}
          </select>
        ))}

        {ann && <>
          <Label htmlFor="ann-title">عنوان الإعلان</Label>
          <Input id="ann-title" ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className="h-12 rounded-xl text-base" placeholder="تحدي الأسبوع يا {الاسم} 🌟" />
          <VarChips target={titleRef} value={title} onChange={setTitle} only={["{الاسم}", "{الفصل}"]} />
        </>}

        <Label htmlFor="msg-body">{ann ? "نص الإعلان" : "الرسالة"}</Label>
        <VarChips target={bodyRef} value={body} onChange={setBody} />
        <Textarea id="msg-body" ref={bodyRef} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1500} rows={4} className="rounded-2xl text-base leading-8"
          placeholder="ما شاء الله يا {الاسم}، عندك {النجوم} نجمة، كمّل كده 🌟" />
        <p className="text-xs leading-6 text-muted-foreground">اضغط على أي زرار وهيتحط مكان الكتابة، وكل طفل هيشوف قيمته هو.</p>

        <Label htmlFor="msg-link">لينك (يوتيوب، ملف درايف، صورة، أو أي موقع) — اختياري</Label>
        <Input id="msg-link" dir="ltr" value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} placeholder="https://" className={cn("h-12 rounded-xl text-base", !linkOk && "border-destructive")} />
        {!linkOk && <p className="text-sm font-bold text-destructive">اللينك لازم يبدأ بـ https://</p>}
        {link.trim() && linkOk && <div aria-label="معاينة اللينك"><LinkEmbed href={link.trim()} /></div>}
        <p className="text-xs leading-6 text-muted-foreground">ملف درايف لازم يكون متشارك «لأي حد معاه اللينك» علشان يظهر عندهم.</p>

        <VoiceRecorder key={voiceKey} onChange={setVoice} />

        {ann && <>
          <Label>التخطي بعد</Label>
          <Chips label="التخطي بعد" value={skip} onChange={setSkip} options={[0, 3, 5, 10].map((n) => ({ v: n, l: n ? `${ar(n)} ثواني` : "على طول" }))} />
          <Label>يفضل ظاهر لحد إمتى؟</Label>
          <Chips label="مدة الإعلان" value={dur} onChange={setDur} options={DUR.map((d) => ({ v: d.id, l: d.label }))} />
          <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="size-5" /> 📌 ثبّته فوق في لوحة الإعلانات</label>
          <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={pollOn} onChange={(e) => setPollOn(e.target.checked)} className="size-5" /> 🗳️ فيه تصويت</label>
          {pollOn && (
            <div className="flex flex-col gap-2 rounded-2xl bg-secondary/40 p-3">
              {opts.map((o, i) => (
                <div key={i} className="flex gap-2">
                  <Input aria-label={`اختيار ${ar(i + 1)}`} value={o} maxLength={40} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} className="h-11 rounded-xl" placeholder={`اختيار ${ar(i + 1)}`} />
                  {opts.length > 2 && <Button type="button" variant="ghost" size="icon-lg" aria-label="شيل الاختيار" onClick={() => setOpts(opts.filter((_, j) => j !== i))}><X /></Button>}
                </div>
              ))}
              {opts.length < 4 && <Button type="button" variant="secondary" onClick={() => setOpts([...opts, ""])}><Plus /> اختيار كمان</Button>}
            </div>
          )}
          <Label htmlFor="ann-cta">زرار «ابدأ» يفتح مكان في المنصة — اختياري</Label>
          <select id="ann-cta" value={cta} onChange={(e) => setCta(e.target.value)} className="h-11 rounded-xl border bg-background px-3 text-base">
            <option value="">من غير زرار</option>
            {Object.entries(CTA).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            {!!st.data?.episodes.length && <optgroup label="حلقة معيّنة من القصص">
              {st.data.series.flatMap((s) => s.episodes.map((id) => st.data!.episodes.find((e) => e.ep_id === id)).filter((e): e is NonNullable<typeof e> => !!e).map((e) => <option key={e.ep_id} value={`story:${e.ep_id}`}>🎬 {s.title}: {e.title}</option>))}
            </optgroup>}
          </select>
        </>}

        <Label>إمتى؟</Label>
        <Chips label="إمتى" value={later ? "later" : "now"} onChange={(v) => setLater(v === "later")} options={[{ v: "now", l: "دلوقتي" }, { v: "later", l: "⏰ في ميعاد" }]} />
        {later && <>
          <Input type="datetime-local" aria-label="ميعاد الإرسال" value={at} onChange={(e) => setAt(e.target.value)} className="h-12 rounded-xl text-base" />
          <PrayerSlots onPick={setAt} />
          {ann && <p className="text-xs leading-6 text-muted-foreground">⏰ لو الميعاد بعد أكتر من يوم، هيوصلك تذكير في الجرس 🔔 قبلها بيوم علشان تراجعه.</p>}
        </>}
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="size-5" /> إشعار على الموبايل كمان</label>
        <div className="flex flex-wrap gap-2">
          <Button size="lg2" variant="secondary" onClick={preview} disabled={!body.trim() && !title.trim()}><Eye /> معاينة</Button>
          <Button size="lg2" className="flex-1" onClick={send} disabled={busy || !ready}>{busy ? <Loader2 className="animate-spin" /> : <Send />} {later ? "جدول" : ann ? "انشر الإعلان" : "ابعت الرسالة"}</Button>
        </div>
      </section>

      <Dialog open={!!pv} onOpenChange={(o) => !o && setPv(null)}>
        <DialogContent className="rounded-[28px] sm:max-w-md">
          <DialogHeader><DialogTitle>كده هتظهر{pv?.name ? ` عند ${pv.name}` : ""}</DialogTitle><DialogDescription>كل واحد هيشوف بياناته هو.</DialogDescription></DialogHeader>
          <div className="flex flex-col gap-2 rounded-2xl border bg-secondary/30 p-3" aria-label="المعاينة">
            {ann && pv?.title && <p className="font-heading text-lg font-extrabold">{pv.title}</p>}
            {pv?.body && <RichText text={pv.body} className="leading-8" />}
          </div>
          <DialogFooter><Button onClick={() => setPv(null)}>تمام</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {sa && <Bulletin />}
      <SentList sent={sent.data} loading={sent.loading} reload={() => { invalidate("sentMessages"); sent.reload(); }} />
    </div>
  );
}

// نشرة الجمعة التلقائية (المطوّر): تشغيل وإيقاف
function Bulletin() {
  const st = useApi<{ on: boolean }>("bulletinGet");
  const set = async (on: boolean) => { try { await api("bulletinSet", { on }); invalidate("bulletinGet"); st.reload(); toast.success(on ? "نشرة الجمعة شغالة" : "نشرة الجمعة اتوقفت"); } catch (e) { toast.error((e as Error).message); } };
  return (
    <section className="flex items-center gap-3 rounded-[24px] border bg-card p-4 shadow-soft">
      <Icon3D name="mosque" size={44} />
      <div className="min-w-0 flex-1"><p className="font-bold">نشرة الجمعة التلقائية</p><p className="text-sm leading-6 text-muted-foreground">كل جمعة الصبح: أبطال نجوم الأسبوع في كل فصل، وتذكير بسورة الكهف والصلاة على النبي ﷺ</p></div>
      <label className="flex items-center gap-2 font-bold"><input type="checkbox" aria-label="نشرة الجمعة" checked={st.data?.on ?? true} disabled={!st.data} onChange={(e) => set(e.target.checked)} className="size-5" /> شغالة</label>
    </section>
  );
}

function SentList({ sent, loading, reload }: { sent?: Sent[]; loading: boolean; reload: () => void }) {
  const [del, setDel] = useState<Sent | null>(null);
  const act = async (action: string, p: Record<string, unknown>, ok: string) => {
    try { const r = await api<{ reminded?: number }>(action, p); toast.success(action === "msgRemind" ? `اتبعت تذكير لـ ${ar(r?.reminded ?? 0)}` : ok); reload(); }
    catch (e) { toast.error((e as Error).message); }
  };
  return (
    <section aria-label="اللي اتبعت" className="rounded-[24px] border bg-card p-4 shadow-soft">
      <h2 className="mb-2 font-heading text-lg font-extrabold">اللي اتبعت</h2>
      {loading && !sent ? <Skeleton className="h-20 rounded-xl" /> : (
        <ul className="divide-y">
          {(sent ?? []).map((m) => {
            const total = m.poll ? m.poll.counts.reduce((a, b) => a + b, 0) : 0;
            return (
              <li key={m.msg_id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                  <span className={cn("rounded-full px-2 py-0.5", m.kind === "ann" ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200" : "bg-primary/15 text-primary")}>{m.kind === "ann" ? "📢 إعلان" : "💌 رسالة"}</span>
                  {m.auto && <span className="rounded-full bg-secondary px-2 py-0.5">تلقائي</span>}
                  {m.scheduled && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">⏰ {when(m.starts_at)}</span>}
                  {m.kind === "ann" && !m.active && !m.scheduled && <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">خلص</span>}
                  {m.pinned && <span className="rounded-full bg-secondary px-2 py-0.5">📌 مثبّت</span>}
                </div>
                {m.title && <p className="font-bold">{m.title}</p>}
                {m.body && <RichText text={m.body} className="leading-7" />}
                {m.link && <p className="truncate text-xs text-primary" dir="ltr">{m.link}</p>}
                {m.audio && <VoiceNote id={m.audio} />}
                {m.poll && (
                  <ul className="flex flex-col gap-1 text-sm" aria-label="نتيجة التصويت">
                    {m.poll.options.map((o, i) => <li key={i} className="flex justify-between rounded-xl bg-secondary/50 px-3 py-1.5"><span>{o}</span><b>{ar(m.poll!.counts[i] ?? 0)}{total ? ` (${ar(Math.round(((m.poll!.counts[i] ?? 0) / total) * 100))}٪)` : ""}</b></li>)}
                  </ul>
                )}
                <p className="text-xs text-muted-foreground">
                  {AUD_LABEL[m.audience]}{m.target ? `: ${m.target}` : ""} · {m.by} · شافها {ar(m.seen)} من {ar(m.total)}
                  {m.ends_at ? ` · لحد ${when(m.ends_at)}` : ""}
                  {Object.keys(m.reacts ?? {}).length > 0 && " · " + REACTS.filter((r) => m.reacts[r.id]).map((r) => `${r.short} ${ar(m.reacts[r.id])}`).join("، ")}
                </p>
                {!m.auto && (
                  <div className="flex flex-wrap gap-1.5">
                    {!m.scheduled && m.seen < m.total && <Button size="lg" variant="secondary" onClick={() => act("msgRemind", { msg_id: m.msg_id }, "")}><BellRing /> ذكّر اللي ما شافوهاش</Button>}
                    {m.kind === "ann" && m.active && <Button size="lg" variant="secondary" onClick={() => act("annSet", { msg_id: m.msg_id, pinned: !m.pinned }, m.pinned ? "اتشال التثبيت" : "اتثبّت فوق")}>{m.pinned ? <PinOff /> : <Pin />} {m.pinned ? "شيل التثبيت" : "ثبّت"}</Button>}
                    {m.kind === "ann" && m.active && <Button size="lg" variant="secondary" onClick={() => { if (window.confirm("يظهر الإعلان تاني على الشاشة لكل اللي يخصهم (مرة واحدة)، ومعاه إشعار؟")) void act("annReshow", { msg_id: m.msg_id, push: true }, "الإعلان هيظهر تاني للكل"); }}><RotateCcw /> اعرضه تاني للكل</Button>}
                    {m.kind === "ann" && m.active && <Button size="lg" variant="secondary" onClick={() => act("annSet", { msg_id: m.msg_id, end: true }, "الإعلان خلص")}><Square /> أنهِ الإعلان</Button>}
                    <Button size="lg" variant="ghost" className="text-destructive" onClick={() => setDel(m)}><Trash2 /> امسح</Button>
                  </div>
                )}
              </li>
            );
          })}
          {!sent?.length && <li className="py-2 text-muted-foreground">لسه مفيش حاجة اتبعتت.</li>}
        </ul>
      )}
      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent className="rounded-[28px] sm:max-w-sm">
          <DialogHeader><DialogTitle>تمسح {del?.kind === "ann" ? "الإعلان" : "الرسالة"}؟</DialogTitle><DialogDescription>هتختفي من عند كل اللي وصلتهم، ومش هترجع.</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2"><Button variant="secondary" onClick={() => setDel(null)}>لا</Button><Button variant="destructive" onClick={() => { if (del) void act("msgDelete", { msg_id: del.msg_id }, "اتمسحت"); setDel(null); }}>امسح</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
