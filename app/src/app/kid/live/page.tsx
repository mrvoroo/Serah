"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Headphones, Loader2, Radio } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { Icon3D } from "@/components/icon3d";
import { KidBuddy } from "@/components/kid-buddy";
import { JitsiRoom } from "@/components/live/jitsi-room";
import { LiveStage } from "@/components/live/live-stage";
import { Skeleton } from "@/components/ui/skeleton";
import { checkMic, chromeIntent, fmtSlot, isAndroid, nextSlot, type LiveRoom, type LiveState, type MicIssue } from "@/lib/live";
import { g } from "@/lib/kid-text";

// المحاضرة المباشرة للطفل: ضغطة واحدة للدخول (باسمه من حسابه)، والحضور يتسجل وحده بنبضة كل دقيقة
export default function KidLive() {
  const { data, loading, reload } = useApi<LiveState>("liveState");
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const [mic, setMic] = useState<MicIssue>("");
  const beat = useRef<ReturnType<typeof setInterval> | null>(null);

  // نتابع بدء المحاضرة كل ٣٠ ثانية لو الطفل فاتح الصفحة قبل الميعاد
  useEffect(() => { if (room) return; const t = setInterval(reload, 30000); return () => clearInterval(t); }, [room, reload]);
  useEffect(() => () => { if (beat.current) clearInterval(beat.current); }, []);

  const stopBeat = () => { if (beat.current) clearInterval(beat.current); beat.current = null; };
  const onJoined = () => {
    if (!room || beat.current) return;
    const send = () => api<{ ended?: boolean }>("liveBeat", { live_id: room.live_id }).then((r) => { if (r.ended) { stopBeat(); setRoom(null); setEnded(true); reload(); } }).catch(() => {});
    send(); beat.current = setInterval(send, 60000 + Math.floor(Math.random() * 15000)); // تفاوت بسيط حتى لا تصل نبضات الفصل كله في نفس الثانية
  };
  const join = async () => {
    if (!data?.live) return;
    setBusy(true); setEnded(false);
    // نطلب إذن المايك من صفحة المنصة الأول (من نفس الضغطة) عشان المتصفح يسمح لغرفة Jitsi تستخدمه
    setMic(await checkMic());
    try { setRoom(await api<LiveRoom>("liveJoin", { live_id: data.live.live_id })); } catch (e) { toast.error((e as Error).message); reload(); } finally { setBusy(false); }
  };
  const leave = () => { stopBeat(); setRoom(null); reload(); };

  if (loading && !data) return <Skeleton className="h-64 rounded-[28px]" />;
  const next = data ? nextSlot(data.slots) : null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold"><Icon3D name="mic" size={44} float /> المحاضرة المباشرة</h1>

      {room ? (
        <section className="flex flex-col gap-3">
          <p className="rounded-2xl bg-secondary/60 p-3 text-sm leading-7">🤫 المايك مقفول. لو عندك سؤال {g("اضغط", "اضغطي")} ✋ «رفع اليد»، ولما المعلمة تسمح لك تقدر تفتح المايك وتتكلم.</p>
          {mic && <MicHelp issue={mic} onRetry={async () => setMic(await checkMic())} />}
          <LiveStage title={room.title} onLeave={leave}>
            {(full) => <JitsiRoom room={room} teacher={false} className={full ? "h-auto min-h-0 flex-1 rounded-none shadow-none" : "h-[calc(100svh-25rem)] min-h-[340px] sm:h-[70dvh] sm:min-h-[420px]"}
              onJoined={onJoined} onLeft={() => { leave(); setEnded(true); }} />}
          </LiveStage>
        </section>
      ) : data?.live ? (
        <section className="relative overflow-hidden rounded-[32px] bg-hero p-6 text-center text-white shadow-soft">
          <p className="flex items-center justify-center gap-2 font-bold"><Radio className="size-5 animate-pulse" /> المحاضرة شغالة الآن!</p>
          <h2 className="mt-2 font-heading text-3xl font-extrabold">{data.live.title}</h2>
          {data.live.teacher && <p className="text-white/85">مع {data.live.teacher}</p>}
          <button type="button" onClick={join} disabled={busy}
            className="mx-auto mt-5 flex h-16 w-full max-w-sm items-center justify-center gap-2 rounded-2xl bg-white text-xl font-extrabold text-primary shadow-soft transition active:scale-95 disabled:opacity-60">
            {busy ? <Loader2 className="size-6 animate-spin" /> : <Headphones className="size-6" />} {g("ادخل", "ادخلي")} المحاضرة
          </button>
        </section>
      ) : (
        <section className="flex flex-col items-center gap-2 rounded-[32px] bg-card p-6 text-center shadow-soft">
          <KidBuddy mood={ended ? "happy" : "thinking"} size={110} />
          {ended && <p className="font-heading text-xl font-extrabold">انتهت المحاضرة، جزاك الله خيرًا 🌟</p>}
          <p className="font-heading text-lg font-extrabold">{next ? `المحاضرة الجاية: ${fmtSlot(next.slot)}` : "مفيش محاضرة دلوقتي"}</p>
          {next && <p className="text-muted-foreground">{next.slot.title}</p>}
          <p className="text-sm text-muted-foreground">أول ما المعلمة تبدأ هيوصلك إشعار، {g("وادخل", "وادخلي")} من هنا.</p>
        </section>
      )}

      <Link href="/kid/lectures/" className="flex items-center gap-3 rounded-[24px] border bg-card p-4 font-bold shadow-soft">
        <Icon3D name="headphone" size={40} /> المحاضرات المسجلة <span className="ms-auto text-sm font-normal text-muted-foreground">{g("اسمع", "اسمعي")} اللي فاتك</span>
      </Link>
    </div>
  );
}

// رسالة لما المايك ما يشتغلش في المتصفح (التطبيق المتنزّل ما بيحتاجهاش)
function MicHelp({ issue, onRetry }: { issue: MicIssue; onRetry: () => void }) {
  const copy = () => { navigator.clipboard?.writeText(location.href).then(() => toast.success("اتنسخ الرابط")).catch(() => {}); };
  const btn = "flex h-11 items-center justify-center rounded-xl px-4 text-sm font-extrabold transition active:scale-95";
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-2xl bg-amber-500/15 p-3 text-center text-sm leading-7 text-amber-900 dark:text-amber-100" data-testid="mic-help">
      <p className="font-extrabold">🎤 المايك مش هيشتغل هنا</p>
      {issue === "inapp" ? (
        <p>انت فاتح المنصة من جوه تطبيق (زي جوجل أو تيليجرام أو واتساب)، والتطبيقات دي ما بتسمحش بالمايك. افتح المنصة من <b>{isAndroid() ? "Chrome" : "Safari"}</b> أو من تطبيق المنصة المتنزّل على الموبايل.</p>
      ) : issue === "denied" ? (
        <p>المتصفح مانع المايك. اضغط على علامة القفل 🔒 جنب الرابط فوق ← الأذونات ← المايك ← «سماح»، وبعدين اضغط «جرّب تاني».</p>
      ) : (
        <p>المتصفح ده ما بيدعمش المايك. افتح المنصة من {isAndroid() ? "Chrome" : "Safari"} أو من تطبيق المنصة المتنزّل.</p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {issue !== "denied" && isAndroid() && <a href={chromeIntent()} className={btn + " bg-amber-500 text-white"}>افتح في Chrome</a>}
        {issue !== "denied" && <button type="button" onClick={copy} className={btn + " bg-white text-amber-900"}>انسخ الرابط</button>}
        <button type="button" onClick={onRetry} className={btn + " bg-white text-amber-900"}>جرّب تاني</button>
      </div>
      <p className="text-xs opacity-80">تقدر تسمع المحاضرة عادي دلوقتي، المايك بس اللي محتاج ده.</p>
    </div>
  );
}
