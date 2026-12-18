"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, BellRing, CalendarPlus, CheckCircle2, ChevronDown, Circle, Loader2, Mic, MicOff, Pause, Play, Radio, School, Square, Trash2, Users } from "lucide-react";
import { api, session } from "@/lib/api";
import { invalidate, useApi } from "@/hooks/use-api";
import { Icon3D } from "@/components/icon3d";
import { JitsiRoom } from "@/components/live/jitsi-room";
import { LiveStage } from "@/components/live/live-stage";
import { ClassSelect, useClassScope } from "@/components/teacher/class-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DAYS, LiveRecorder, fmtMinutes, fmtSlot, isAppleMobile, liveSession, myTz, nextSlot, recoverUpload, toWeekMin, type AttendStatus, type JitsiApi, type LiveAttendRow, type LiveRoom, type LiveState, type RecState } from "@/lib/live";
import { cn } from "@/lib/utils";
import { KidAvatar } from "@/components/kid/kid-avatar";

const ST: Record<AttendStatus, { label: string; tone: string }> = {
  present: { label: "حاضر", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  partial: { label: "حضر جزءًا", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  absent: { label: "غائب", tone: "bg-secondary text-muted-foreground" },
  here: { label: "موجود الآن", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const RECOVER_KEY = "serah_live_recovered";
type RecOp = "start" | "pause" | "resume" | "stop";

// المحاضرة المباشرة للمعلمة: زر واحد يبدأ كل شيء (الغرفة + التسجيل + إشعار الأطفال)، وزر واحد ينهي (الحضور + حفظ التسجيل للأدمن)
export default function TeacherLive() {
  // الأدمن تختار الفصل اللي المحاضرة هتظهر له (المعلمة على فصلها دايمًا)
  const scope = useClassScope();
  const cp = scope.class_id ? { class_id: scope.class_id } : {};
  const { data, loading, reload } = useApi<LiveState>("liveState", cp, { enabled: scope.ready });
  const isAdmin = ["admin", "superadmin"].includes(session.user()?.role ?? "");
  // المحاضرة الجارية تعيش خارج الصفحة (لو المعلمة فتحت صفحة ثانية ورجعت، تلاقيها والتسجيل شغال)
  const [room, setRoom] = useState<LiveRoom | null>(() => liveSession.get()?.room ?? null);
  const rec = useRef<LiveRecorder | null>(liveSession.get()?.rec ?? null);
  const [inside, setInside] = useState(false);
  const [busy, setBusy] = useState(false);
  const ending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [recAtStart, setRecAtStart] = useState(true);
  const [askEnd, setAskEnd] = useState(false);
  const [askStopRec, setAskStopRec] = useState(false);
  const [done, setDone] = useState<{ live_id: string; lecture: boolean; failed?: boolean; server?: boolean; noRec?: boolean } | null>(null);
  const [progress, setProgress] = useState(0);
  const [recOn, setRecOn] = useState<boolean | null>(() => (liveSession.get()?.rec ? true : null));
  const [silent, setSilent] = useState(false);
  const [muted, setMuted] = useState(false);
  const [secs, setSecs] = useState(0);
  const [here, setHere] = useState(0);
  const jitsi = useRef<JitsiApi | null>(null);
  const next = data ? nextSlot(data.slots) : null;
  const apple = typeof navigator !== "undefined" && isAppleMobile();
  // التسجيل من السيرفر: جهاز المعلمة مش بيسجل خالص، والسيرفر بيسجل الصوت كله (يشتغل مع أي جهاز)
  const serverRec = !!data?.serverRec;
  const [srvOn, setSrvOn] = useState(false);
  const [recState, setRecState] = useState<RecState>(() => liveSession.get()?.room?.rec_state ?? "on");
  const [recBusy, setRecBusy] = useState<RecOp | "">("");
  const className = data?.class_name || scope.current?.name || "";

  // بعد إعادة تحميل الصفحة في نص محاضرة: نحفظ الجزء اللي اترفع قبلها
  useEffect(() => {
    recoverUpload().then((r) => {
      if (!r) return;
      try { localStorage.setItem(RECOVER_KEY, JSON.stringify(r)); } catch { /* */ }
      api("liveAttach", { live_id: r.live_id, audio_file_id: r.fileId, duration_sec: r.seconds })
        .then(() => { localStorage.removeItem(RECOVER_KEY); toast.success("اتحفظ تسجيل المحاضرة السابقة للمراجعة"); invalidate("lectures"); }).catch(() => { /* لسه شغالة: يُستخدم عند الإنهاء */ });
    });
  }, []);
  // عداد التسجيل، ونبضة المعلمة (كل دقيقة)، وحالة مسجّل السيرفر (كل ١٠ ثواني)
  useEffect(() => {
    if (!room) return;
    const t = setInterval(() => setSecs(rec.current?.seconds ?? 0), 1000);
    const tick = () => { api<{ ended?: boolean }>("liveBeat", { live_id: room.live_id }).catch(() => {}); };
    const recTick = () => {
      if (!serverRec) return;
      api<LiveState>("liveState", cp).then((r) => {
        setSrvOn(!!r.recOn);
        if (r.live?.live_id === room.live_id && r.live.rec_state) setRecState(r.live.rec_state);
      }).catch(() => {});
    };
    tick(); recTick(); const c = setInterval(tick, 60000), rc = setInterval(recTick, 10000);
    return () => { clearInterval(t); clearInterval(c); clearInterval(rc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, serverRec, scope.class_id]);
  // لو أغلقت التبويب أثناء المحاضرة: تنبيه المتصفح
  useEffect(() => {
    if (!room) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [room]);

  const enter = async (r: LiveRoom) => {
    setRoom(r); setInside(true); setDone(null); if (r.rec_state) setRecState(r.rec_state);
    liveSession.set({ room: r, rec: rec.current });
    if (r.mine && !serverRec && LiveRecorder.supported() && !rec.current) {
      const x = new LiveRecorder();
      x.onSilent = () => setSilent(true);
      try { await x.start(r.live_id, `${r.title} ${new Date().toLocaleDateString("ar-EG")}`); rec.current = x; setRecOn(true); liveSession.set({ room: r, rec: x }); }
      catch { setRecOn(false); toast.error("لم يُسمح بالمايك للتسجيل — المحاضرة شغالة لكن بدون تسجيل"); }
    }
  };
  const start = async (t?: string) => {
    setBusy(true);
    try {
      const r = await api<LiveRoom>("liveStart", { ...cp, title: (t ?? title).trim() || next?.slot.title || "محاضرة مباشرة", rec: recAtStart });
      if (r.fresh) toast.success("بدأت المحاضرة ووصل إشعار للأطفال 🎙️");
      await enter(r); invalidate("liveState");
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const rejoin = async () => {
    if (!data?.live) return;
    setBusy(true);
    try { await enter(await api<LiveRoom>("liveJoin", { live_id: data.live.live_id })); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  // من كارت الصفحة الرئيسية (?go=1): تدخل المحاضرة الشغالة أو تبدأ المحاضرة المجدولة بضغطة واحدة
  const went = useRef(false);
  useEffect(() => {
    if (went.current || !data?.ready || room || busy) return;
    if (new URLSearchParams(location.search).get("go") !== "1") return;
    went.current = true;
    history.replaceState(null, "", location.pathname + location.search.replace(/[?&]go=1/, "").replace(/^&/, "?"));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (data.live) rejoin(); else start(next?.slot.title || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, room]);
  const onMute = (m: boolean) => { setMuted(m); if (m) rec.current?.pause(); else rec.current?.resume(); };

  // أزرار التسجيل (من السيرفر)
  const recOp = async (op: RecOp) => {
    if (!room) return;
    setRecBusy(op);
    try {
      const r = await api<{ rec_state: RecState }>("liveRec", { live_id: room.live_id, op });
      setRecState(r.rec_state); setAskStopRec(false);
      toast.success({ start: "التسجيل هيبدأ خلال ثواني 🎙️", pause: "التسجيل اتوقف مؤقتًا", resume: "التسجيل رجع يشتغل", stop: "التسجيل خلص، وهيوصل كمسودة خلال دقايق" }[op]);
    } catch (e) { toast.error((e as Error).message); } finally { setRecBusy(""); }
  };

  // الإنهاء: أولًا ننهي المحاضرة للكل (الحضور يُقفل فورًا)، وبعدها نحفظ التسجيل ونربطه
  const end = async () => {
    const r = room ?? (data?.live ? ({ live_id: data.live.live_id } as LiveRoom) : null);
    if (!r || ending.current) return;
    // النافذة بتفضل مفتوحة وزرها بيلف لحد ما الإنهاء يتأكد، وبعدها تتقفل
    ending.current = true; setBusy(true);
    try {
      try { jitsi.current?.executeCommand("endConference"); } catch { /* */ }
      await api("liveEnd", { live_id: r.live_id });
    } catch (e) { toast.error((e as Error).message); ending.current = false; setBusy(false); return; }
    setAskEnd(false); setInside(false); setSaving(true);
    toast.success("انتهت المحاضرة، والحضور اتسجل ✨");
    let fileId = "", seconds = 0, failed = false;
    try {
      if (rec.current) ({ fileId, seconds } = await rec.current.stop(setProgress));
      else { const old = JSON.parse(localStorage.getItem(RECOVER_KEY) || "null"); if (old?.live_id === r.live_id) ({ fileId, seconds } = old); }
      if (fileId) {
        for (let i = 0; ; i++) {
          try { await api("liveAttach", { live_id: r.live_id, audio_file_id: fileId, duration_sec: seconds }); break; }
          catch (e) { if (i >= 2) throw e; await new Promise((res) => setTimeout(res, 3000)); }
        }
        try { localStorage.removeItem(RECOVER_KEY); } catch { /* */ }
      }
    } catch { failed = true; toast.error("تعذّر حفظ التسجيل — بلّغي المطوّر"); }
    rec.current = null; liveSession.set(null);
    setDone({ live_id: r.live_id, lecture: !!fileId && !failed, failed, server: serverRec, noRec: serverRec && recState === "none" });
    setRoom(null); setRecOn(null); setSrvOn(false); setSaving(false); setBusy(false); setProgress(0); ending.current = false;
    invalidate("liveState"); invalidate("lectures"); invalidate("dashboard"); reload();
  };

  if (!scope.ready || (loading && !data)) return <Skeleton className="h-64 rounded-[24px]" />;
  const live = data?.live;

  // شارة حالة التسجيل
  const recBadge = serverRec ? (
    recState === "none" ? <span data-testid="srv-rec" className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold"><Circle className="size-4" /> التسجيل مش شغال</span>
    : recState === "paused" ? <span data-testid="srv-rec" className="flex items-center gap-2 rounded-xl bg-amber-400/25 px-3 py-2 text-sm font-bold"><Pause className="size-4" /> التسجيل متوقف مؤقتًا</span>
    : recState === "done" ? <span data-testid="srv-rec" className="flex items-center gap-2 rounded-xl bg-emerald-400/25 px-3 py-2 text-sm font-bold"><CheckCircle2 className="size-4" /> التسجيل خلص وهيوصل كمسودة</span>
    : srvOn ? <span data-testid="srv-rec" className="flex items-center gap-2 rounded-xl bg-red-500/90 px-3 py-2 text-sm font-bold"><span className="size-2.5 animate-pulse rounded-full bg-white" /> التسجيل شغال</span>
    : <span data-testid="srv-rec" className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold"><Loader2 className="size-4 animate-spin" /> التسجيل هيبدأ خلال ثواني…</span>
  ) : recOn ? <span className="flex items-center gap-2 rounded-xl bg-red-500/90 px-3 py-2 text-sm font-bold"><span className={cn("size-2.5 rounded-full bg-white", !muted && "animate-pulse")} /> {muted ? "التسجيل متوقف (المايك مكتوم)" : `التسجيل شغال ${clock(secs)}`}</span>
    : <span className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold"><MicOff className="size-4" /> {room?.mine ? "بدون تسجيل" : "التسجيل عند المعلمة التي بدأت"}</span>;
  const rb = "flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold transition active:scale-95 disabled:opacity-60";
  const recButtons = serverRec && recState !== "done" ? (
    <>
      {recState === "none" && <button type="button" className={cn(rb, "bg-white text-red-600")} onClick={() => recOp("start")} disabled={!!recBusy}>{recBusy === "start" ? <Loader2 className="size-4 animate-spin" /> : <Circle className="size-4 fill-current" />} ابدئي التسجيل</button>}
      {recState === "on" && <button type="button" className={cn(rb, "bg-white/15 hover:bg-white/25")} onClick={() => recOp("pause")} disabled={!!recBusy}>{recBusy === "pause" ? <Loader2 className="size-4 animate-spin" /> : <Pause className="size-4" />} إيقاف مؤقت</button>}
      {recState === "paused" && <button type="button" className={cn(rb, "bg-white text-primary")} onClick={() => recOp("resume")} disabled={!!recBusy}>{recBusy === "resume" ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} استكمال التسجيل</button>}
      {recState !== "none" && <button type="button" className={cn(rb, "bg-white/15 hover:bg-white/25")} onClick={() => setAskStopRec(true)} disabled={!!recBusy}>{recBusy === "stop" ? <Loader2 className="size-4 animate-spin" /> : <Square className="size-4" />} إنهاء التسجيل</button>}
    </>
  ) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3"><Icon3D name="mic" size={48} float /><div><h1 className="font-heading text-2xl font-extrabold">المحاضرة المباشرة</h1><p className="text-sm text-muted-foreground">ضغطة واحدة تبدأ المحاضرة، وتوصل إشعار للأطفال</p></div></div>

      {data && !data.ready && (
        <div className="rounded-[24px] border border-dashed bg-card p-5 text-center leading-8">
          <p className="font-heading text-lg font-extrabold">سيرفر المحاضرات لسه بيتجهز</p>
          <p className="text-muted-foreground">أول ما يجهز هيظهر هنا زر «ابدئي المحاضرة» إن شاء الله.</p>
          {session.user()?.role === "superadmin" && <p className="mt-2 text-xs text-muted-foreground">للمطوّر: أضف JITSI_DOMAIN و JITSI_SECRET في Script Properties.</p>}
        </div>
      )}

      {/* أثناء المحاضرة */}
      {room && (
        <section className="flex flex-col gap-3">
          {/* اسم المحاضرة والفصل واضحين فوق، عشان المعلمة تتأكد إن كل حاجة مظبوطة */}
          <div className="rounded-[24px] bg-hero p-4 text-white shadow-soft" aria-live="polite">
            <p className="flex items-center gap-2 text-sm font-bold text-white/85"><Radio className="size-4 animate-pulse" /> محاضرة شغالة الآن{className ? <> · <School className="size-4" /> <span data-testid="live-class">{className}</span></> : null}</p>
            <h2 className="mt-1 font-heading text-2xl font-extrabold leading-tight" data-testid="live-title">{room.title}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {recBadge}
              {recButtons}
              <span className="flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold"><Users className="size-4" /> {here.toLocaleString("ar-EG")} طفل موجود</span>
              {!inside && !saving && <Button variant="secondary" size="lg2" onClick={() => setInside(true)}>العودة للمحاضرة</Button>}
              {!inside && !saving && <Button variant="destructive" size="lg2" onClick={() => setAskEnd(true)} disabled={busy}>إنهاء المحاضرة</Button>}
            </div>
          </div>
          {silent && recOn && <p role="alert" className="flex gap-2 rounded-2xl bg-amber-500/15 p-3 text-sm font-bold leading-7 text-amber-800 dark:text-amber-200"><AlertTriangle className="size-5 shrink-0" /> الجهاز وقف المايك عن التسجيل. التسجيل ممكن يكون صامت — الأفضل لاب توب أو موبايل أندرويد.</p>}
          {saving ? <p className="flex items-center justify-center gap-2 rounded-[20px] bg-secondary p-4 text-center font-bold leading-8" aria-live="polite"><Loader2 className="size-5 animate-spin" /> جارٍ حفظ التسجيل{progress ? ` ${progress}%` : ""}… لا تقفلي الصفحة</p>
            : inside ? (
              <LiveStage title={room.title} onLeave={() => setInside(false)}
                actions={(exit) => <>
                  {/* في الشاشة المكبرة: زرار تسجيل صغير (إيقاف/استكمال/ابدئي) */}
                  {serverRec && recState !== "done" && (
                    <button type="button" onClick={() => recOp(recState === "on" ? "pause" : recState === "paused" ? "resume" : "start")} disabled={!!recBusy}
                      aria-label={recState === "on" ? "إيقاف التسجيل مؤقتًا" : recState === "paused" ? "استكمال التسجيل" : "ابدئي التسجيل"}
                      className="hidden h-11 shrink-0 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-60 group-data-[full]/stage:flex">
                      {recBusy ? <Loader2 className="size-5 animate-spin" /> : recState === "on" ? <Pause className="size-5" /> : recState === "paused" ? <Play className="size-5" /> : <Circle className="size-5 fill-red-500 text-red-500" />}
                    </button>
                  )}
                  <button type="button" onClick={() => { exit(); setAskEnd(true); }} disabled={busy} aria-label="إنهاء المحاضرة"
                    className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-destructive px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-60">
                    {busy ? <Loader2 className="size-5 animate-spin" /> : <Square className="size-4 fill-current" />} إنهاء<span className="hidden sm:inline"> المحاضرة</span></button>
                </>}>
                {(full) => <JitsiRoom room={room} teacher className={full ? "h-auto min-h-0 flex-1 rounded-none shadow-none" : undefined}
                  onLeft={() => { if (!ending.current) setInside(false); }} onMute={onMute} onApi={(a) => { jitsi.current = a; }} />}
              </LiveStage>)
            : <p className="rounded-[20px] bg-secondary/60 p-4 text-center leading-8">المحاضرة لسه شغالة. اضغطي «العودة للمحاضرة» أو «إنهاء المحاضرة» لما تخلصي.</p>}
          {!saving && <KidsNow liveId={room.live_id} onCount={setHere} />}
        </section>
      )}

      {/* قبل البدء */}
      {!room && data?.ready && (
        live ? (
          <section className="rounded-[28px] bg-hero p-6 text-white shadow-soft">
            <p className="flex items-center gap-2 font-bold"><Radio className="size-5 animate-pulse" /> المحاضرة شغالة الآن{className ? ` · ${className}` : ""}</p>
            <h2 className="mt-1 font-heading text-2xl font-extrabold">{live.title}</h2>
            <p className="text-white/85">بدأتها {live.teacher}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="lg2" className="bg-white text-primary hover:bg-white/90" onClick={rejoin} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Mic />} ادخلي المحاضرة</Button>
              <Button size="lg2" variant="destructive" onClick={() => setAskEnd(true)} disabled={busy}>إنهاء المحاضرة</Button>
            </div>
          </section>
        ) : (
          <section className="rounded-[28px] bg-hero p-6 text-white shadow-soft">
            {scope.manager && scope.classes.length > 1 ? (
              <div className="mb-3 rounded-2xl bg-white/10 p-3 text-white [&_select]:text-foreground"><ClassSelect scope={scope} /><p className="mt-1 text-xs text-white/80">المحاضرة والإشعار هيوصلوا لأطفال الفصل ده بس.</p></div>
            ) : className ? <p className="mb-2 flex items-center gap-2 text-sm font-bold text-white/90"><School className="size-4" /> الفصل: {className}</p> : null}
            <p className="text-white/85">{next ? (next.running ? `ميعاد المحاضرة الآن: ${next.slot.title}` : `المحاضرة الجاية: ${fmtSlot(next.slot)}`) : "مفيش مواعيد ثابتة — تقدري تبدئي في أي وقت"}</p>
            <Label htmlFor="live-title" className="mt-3 block text-white/90">عنوان المحاضرة</Label>
            <Input id="live-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={next?.slot.title || "مثال: قصة سيدنا يوسف"} className="mt-1 h-12 rounded-2xl bg-white text-foreground" maxLength={120} />
            {serverRec && (
              <label className="mt-3 flex items-center gap-2 font-bold">
                <input type="checkbox" checked={recAtStart} onChange={(e) => setRecAtStart(e.target.checked)} className="size-5 accent-white" />
                ابدئي التسجيل مع بداية المحاضرة
              </label>
            )}
            <Button size="lg2" onClick={() => start()} disabled={busy} className="mt-4 h-16 w-full rounded-2xl bg-white text-xl font-extrabold text-primary hover:bg-white/90">
              {busy ? <Loader2 className="animate-spin" /> : <Mic className="size-6" />} ابدئي المحاضرة الآن
            </Button>
            {apple && !serverRec && <p role="alert" className="mt-3 rounded-2xl bg-white/15 p-3 text-sm font-bold leading-7">⚠️ على الآيفون والآيباد التسجيل ممكن يطلع صامت (الجهاز بيدي المايك للمحاضرة بس). لو هتسجلي، استخدمي لاب توب أو موبايل أندرويد.</p>}
            <p className="mt-3 text-sm leading-7 text-white/85">{serverRec ? "🎙️ التسجيل بيتعمل تلقائيًا من السيرفر، فشغّال من أي جهاز (آيفون، أندرويد، كمبيوتر). تقدري توقفيه مؤقتًا أو تنهيه من أزرار التسجيل." : "💡 الأفضل من لاب توب أو تابلت على الشاحن. لو من الموبايل خلّي الشاشة مفتوحة طول المحاضرة عشان التسجيل."}</p>
          </section>
        )
      )}

      {done && (
        <section className="rounded-[24px] border border-emerald-500/40 bg-emerald-500/5 p-4">
          <p className="flex items-center gap-2 font-heading text-lg font-extrabold"><CheckCircle2 className="size-6 text-emerald-600" /> تمت المحاضرة بحمد الله</p>
          <p className="mt-1 leading-8 text-muted-foreground">{done.noRec ? "المحاضرة انتهت بدون تسجيل." : done.server ? "التسجيل بيتجهز، وهيوصل كمسودة في صفحة «المحاضرات» خلال دقايق (هتلاقي هناك خانة بتقول إنه بيتجهز لحد ما يوصل)." : done.lecture ? "التسجيل وصل للمعلمة الأدمن للمراجعة والنشر." : done.failed ? "التسجيل ما اتحفظش للأسف." : "المحاضرة انتهت بدون تسجيل."} وكشف الحضور جاهز تحت.</p>
          {((done.lecture || done.server) && !done.noRec) && <Link href="/teacher/lectures/" className="mt-2 inline-block font-bold text-primary underline-offset-4 hover:underline">المسودات والمراجعة ←</Link>}
        </section>
      )}

      <Slots state={data} admin={isAdmin} cp={cp} onChange={reload} />
      <Recent state={data} openId={done?.live_id} />

      <Dialog open={askEnd} onOpenChange={(o) => { if (!busy) setAskEnd(o); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>إنهاء المحاضرة؟</DialogTitle><DialogDescription>المحاضرة هتقفل للكل، ويتسجل الحضور، ويترفع التسجيل للمراجعة. (لو عايزة تخرجي من الغرفة بس، اضغطي «رجوع» وبعدين «خروج».)</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="destructive" size="lg2" onClick={end} disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> جارٍ الإنهاء…</> : "نعم، إنهاء"}</Button><Button variant="secondary" size="lg2" onClick={() => setAskEnd(false)} disabled={busy}>رجوع</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={askStopRec} onOpenChange={(o) => { if (!recBusy) setAskStopRec(o); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>إنهاء التسجيل؟</DialogTitle><DialogDescription>التسجيل هيتقفل ويوصل كمسودة، والمحاضرة نفسها هتكمل عادي. مش هينفع تبدئي تسجيل تاني في نفس المحاضرة. (لو عايزة توقفيه شوية بس، اختاري «إيقاف مؤقت».)</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="destructive" size="lg2" onClick={() => recOp("stop")} disabled={!!recBusy}>{recBusy === "stop" ? <><Loader2 className="animate-spin" /> جارٍ الإنهاء…</> : "نعم، إنهاء التسجيل"}</Button><Button variant="secondary" size="lg2" onClick={() => setAskStopRec(false)} disabled={!!recBusy}>رجوع</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// أطفال الفصل أثناء المحاضرة: مين موجود ومين لسه، وزرار «نبّهيه» يبعت إشعار للطفل المتأخر
function KidsNow({ liveId, onCount }: { liveId: string; onCount: (n: number) => void }) {
  const [rows, setRows] = useState<LiveAttendRow[] | null>(null);
  const [open, setOpen] = useState(true);
  const [sending, setSending] = useState("");
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const cbRef = useRef(onCount);
  useEffect(() => { cbRef.current = onCount; });
  useEffect(() => {
    let dead = false;
    const load = () => api<LiveAttendRow[]>("liveAttendance", { live_id: liveId }).then((r) => { if (dead) return; setRows(r); cbRef.current(r.filter((x) => x.status === "here").length); }).catch(() => {});
    load(); const t = setInterval(load, 30000);
    return () => { dead = true; clearInterval(t); };
  }, [liveId]);
  const nudge = async (r: LiveAttendRow) => {
    setSending(r.user_id);
    try {
      const res = await api<{ sent: boolean }>("liveNudge", { live_id: liveId, user_id: r.user_id });
      if (res.sent) { toast.success(`اتبعت تنبيه لـ ${r.name} 🔔`); setSent((s) => ({ ...s, [r.user_id]: true })); }
      else toast.error(`${r.name} ما فعّلش الإشعارات على جهازه — كلّمي ولي أمره`);
    } catch (e) { toast.error((e as Error).message); } finally { setSending(""); }
  };
  const list = rows ?? [];
  const late = list.filter((r) => r.status !== "here"), inRoom = list.filter((r) => r.status === "here");
  return (
    <section className="rounded-[24px] border bg-card p-4 shadow-soft">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 text-start">
        <Users className="size-5" /><span className="flex-1 font-heading text-lg font-extrabold">أطفال الفصل</span>
        <span className="text-sm text-muted-foreground">موجود {inRoom.length.toLocaleString("ar-EG")} · لسه {late.length.toLocaleString("ar-EG")}</span>
        <ChevronDown className={cn("size-5 transition", open && "rotate-180")} />
      </button>
      {open && (rows === null ? <Skeleton className="mt-3 h-16 rounded-xl" /> : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="أطفال الفصل في المحاضرة">
          {[...late, ...inRoom].map((r) => (
            <li key={r.user_id} className="flex items-center gap-2 rounded-xl bg-secondary/50 p-2">
              <KidAvatar value={r.avatar} size={28} />
              <span className="min-w-0 flex-1 truncate font-bold">{r.name}</span>
              {r.status === "here" ? <span className={cn("rounded-lg px-2 py-1 text-xs font-bold", ST.here.tone)}>موجود</span> : (
                <button type="button" onClick={() => nudge(r)} disabled={!!sending} aria-label={`نبّهي ${r.name} يدخل المحاضرة`}
                  className="flex h-9 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground transition active:scale-95 disabled:opacity-60">
                  {sending === r.user_id ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" />} {sent[r.user_id] ? "اتبعت" : "نبّهيه"}
                </button>
              )}
            </li>
          ))}
          {!list.length && <li className="text-sm text-muted-foreground">مفيش أطفال في الفصل ده.</li>}
        </ul>
      ))}
    </section>
  );
}

// المواعيد الأسبوعية: الأدمن تضيف وتحذف (بتأكيد)، والكل يرى
function Slots({ state, admin, cp, onChange }: { state?: LiveState; admin: boolean; cp: { class_id?: string }; onChange: () => void }) {
  const [day, setDay] = useState(2), [time, setTime] = useState("17:00"), [minutes, setMinutes] = useState(60), [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [askDel, setAskDel] = useState<{ slot_id: string; title: string } | null>(null);
  const slots = state?.slots ?? [];
  if (!admin && !slots.length) return null;
  const add = async () => {
    setBusy(true);
    try { await api("liveSlotSave", { ...cp, title: title.trim(), week_min: toWeekMin(day, time), minutes, tz: myTz() }); toast.success("اتضاف الموعد"); setTitle(""); invalidate("liveState"); onChange(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const del = async () => {
    if (!askDel) return;
    setDeleting(true);
    try { await api("liveSlotDelete", { ...cp, slot_id: askDel.slot_id }); toast.success("اتحذف الموعد"); setAskDel(null); invalidate("liveState"); onChange(); } catch (e) { toast.error((e as Error).message); } finally { setDeleting(false); }
  };
  return (
    <section className="rounded-[24px] border bg-card p-4 shadow-soft">
      <h2 className="mb-3 flex items-center gap-2 font-heading text-lg font-extrabold"><CalendarPlus className="size-5" /> مواعيد المحاضرات كل أسبوع{state?.class_name ? <span className="text-sm font-bold text-muted-foreground">· {state.class_name}</span> : null}</h2>
      {slots.length ? (
        <ul className="grid gap-2" aria-label="مواعيد المحاضرات">
          {slots.map((s) => (
            <li key={s.slot_id} className="flex items-center gap-2 rounded-2xl bg-secondary/50 p-3">
              <span className="min-w-0 flex-1"><span className="block font-bold">{s.title}</span><span className="block text-sm text-muted-foreground">{fmtSlot(s)} · {s.minutes.toLocaleString("ar-EG")} دقيقة</span></span>
              {admin && <button type="button" onClick={() => setAskDel(s)} aria-label={`حذف موعد ${s.title}`} className="grid size-10 place-items-center rounded-xl text-destructive hover:bg-destructive/10"><Trash2 className="size-5" /></button>}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">مفيش مواعيد لسه.</p>}
      {admin && (
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-end">
          <div><Label htmlFor="slot-title">العنوان</Label><Input id="slot-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="قصص الأنبياء" className="mt-1 h-11 rounded-xl" maxLength={80} /></div>
          <div><Label htmlFor="slot-day">اليوم</Label>
            <select id="slot-day" value={day} onChange={(e) => setDay(Number(e.target.value))} className="mt-1 h-11 w-full rounded-xl border bg-background px-3">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></div>
          <div><Label htmlFor="slot-time">الساعة</Label><Input id="slot-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 h-11 rounded-xl" /></div>
          <div><Label htmlFor="slot-min">المدة (دقيقة)</Label><Input id="slot-min" type="number" min={15} max={240} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="mt-1 h-11 w-28 rounded-xl" /></div>
          <Button size="lg2" onClick={add} disabled={busy || !title.trim()}>{busy && <Loader2 className="animate-spin" />} إضافة موعد</Button>
        </div>
      )}
      <Dialog open={!!askDel} onOpenChange={(o) => { if (!o && !deleting) setAskDel(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>حذف موعد «{askDel?.title}»؟</DialogTitle><DialogDescription>الموعد هيتشال من جدول المحاضرات الأسبوعي، ومش هيظهر للأطفال تاني.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="destructive" size="lg2" onClick={del} disabled={deleting}>{deleting ? <><Loader2 className="animate-spin" /> جارٍ الحذف…</> : "نعم، احذفي"}</Button><Button variant="secondary" size="lg2" onClick={() => setAskDel(null)} disabled={deleting}>رجوع</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

// آخر المحاضرات وكشف حضور كل واحدة (تعديل يدوي بعد الإنهاء)
function Recent({ state, openId }: { state?: LiveState; openId?: string }) {
  const recent = state?.recent ?? [];
  if (!recent.length) return null;
  return (
    <section className="rounded-[24px] border bg-card p-4 shadow-soft">
      <h2 className="mb-3 font-heading text-lg font-extrabold">آخر المحاضرات والحضور</h2>
      <ul className="grid gap-2">{recent.map((l) => <RecentItem key={l.live_id} l={l} open={l.live_id === openId} />)}</ul>
    </section>
  );
}
function RecentItem({ l, open: initial }: { l: NonNullable<LiveState["recent"]>[number]; open: boolean }) {
  const [open, setOpen] = useState(initial);
  const att = useApi<LiveAttendRow[]>("liveAttendance", { live_id: l.live_id }, { enabled: open });
  const [saving, setSaving] = useState("");
  const set = async (r: LiveAttendRow, status: AttendStatus) => {
    setSaving(r.user_id);
    try { await api("liveSetAttend", { live_id: l.live_id, user_id: r.user_id, status }); att.reload(); invalidate("liveState"); } catch (e) { toast.error((e as Error).message); } finally { setSaving(""); }
  };
  return (
    <li className="rounded-2xl bg-secondary/40">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 p-3 text-start">
        <span className="min-w-0 flex-1"><span className="block font-bold">{l.title}</span>
          <span className="block text-sm text-muted-foreground">{new Date(l.started_at).toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" })} · حاضر {(l.present ?? 0).toLocaleString("ar-EG")}{l.partial ? ` · جزئي ${l.partial.toLocaleString("ar-EG")}` : ""}{l.lecture_id ? " · فيه تسجيل" : ""}</span></span>
        <ChevronDown className={cn("size-5 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-3 pb-3">
          {att.loading && !att.data ? <Skeleton className="h-20 rounded-xl" /> : (
            <ul className="grid gap-1" aria-label={`حضور ${l.title}`}>
              {(att.data ?? []).map((r) => (
                <li key={r.user_id} className="flex flex-wrap items-center gap-2 rounded-xl bg-card p-2">
                  <KidAvatar value={r.avatar} size={28} />
                  <span className="min-w-0 flex-1 font-bold">{r.name}<span className="ms-2 text-xs font-normal text-muted-foreground">{r.seconds ? fmtMinutes(r.seconds) : ""}</span></span>
                  {saving === r.user_id && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="جارٍ الحفظ" />}
                  <select aria-label={`حالة ${r.name}`} value={r.status === "here" ? "present" : r.status} disabled={saving === r.user_id} onChange={(e) => set(r, e.target.value as AttendStatus)}
                    className={cn("h-9 rounded-lg border-0 px-2 text-sm font-bold", ST[r.status].tone)}>
                    {(["present", "partial", "absent"] as const).map((s) => <option key={s} value={s}>{ST[s].label}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
