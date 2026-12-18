"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Hand, Loader2, Mic, MicOff, RotateCcw, Unlock, Lock, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { loadJitsi, type JitsiApi, type LiveRoom } from "@/lib/live";

// غرفة المحاضرة داخل المنصة (سيرفر Jitsi الخاص): بدون صفحة انتظار ولا طلب تنزيل تطبيق.
// الأطفال يدخلون والمايك والكاميرا مقفولين. «إذن الكلام» (av_moderation) شغال افتراضيًا: الطفل يرفع إيده والمعلمة تسمح له.
// تحت الغرفة شريط تحكم من المنصة نفسها ظاهر طول الوقت (مايك + رفع اليد، وللمعلمة: الأيادي المرفوعة وزر «اسمحي»
// و«المايك مفتوح للكل» و«اكتمي الكل») — لأن شريط Jitsi بيختفي، و«اسمح بالكلام» عنده مستخبي جوه قائمة المشاركين.
const KID_TOOLS = ["microphone", "raisehand", "hangup"];
const TEACHER_TOOLS = ["microphone", "camera", "desktop", "raisehand", "participants-pane", "mute-everyone", "tileview"];
// إشعارات Jitsi اللي الطفل محتاجها بس (الباقي مقفول عشان الشاشة ما تتزحمش)
const KID_NOTIFICATIONS = [
  "notify.moderationInEffectTitle", "notify.moderationInEffectCSTitle", "notify.hostAskedUnmute",
  "notify.moderationRequestFromModerator", "notify.moderationStartedTitle", "notify.moderationStoppedTitle",
];

type Hand = { id: string; name: string };
type Props = { room: LiveRoom; teacher: boolean; className?: string; onJoined?: () => void; onLeft?: () => void; onMute?: (muted: boolean) => void; onApi?: (api: JitsiApi | null) => void };
export function JitsiRoom({ room, teacher, className, onJoined, onLeft, onMute, onApi }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<JitsiApi | null>(null);
  const cb = useRef({ onJoined, onLeft, onMute, onApi });
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // حالة شريط التحكم
  const [muted, setMuted] = useState(true);
  const [hand, setHand] = useState(false);          // إيد الشخص نفسه
  const [allowed, setAllowed] = useState(false);    // الطفل: المعلمة سمحت له
  const [modOn, setModOn] = useState(true);         // «الكلام بإذن» شغال؟
  const [hands, setHands] = useState<Hand[]>([]);   // المعلمة: الأيادي المرفوعة
  const me = useRef("");
  const names = useRef(new Map<string, string>());
  const waitUnmute = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { cb.current = { onJoined, onLeft, onMute, onApi }; });

  useEffect(() => {
    let jitsi: JitsiApi | null = null, dead = false;
    names.current.clear();
    const slow = setTimeout(() => { if (!dead) setErr("المحاضرة بتاخد وقت تفتح… اتأكد من النت وجرب تاني"); }, 25000);
    const nameOf = (id: string) => names.current.get(id) || "طفل";
    loadJitsi(room.domain).then((Api) => {
      if (dead || !box.current) return;
      box.current.textContent = "";
      jitsi = new Api(room.domain, {
        roomName: room.room, jwt: room.jwt, parentNode: box.current, width: "100%", height: "100%", lang: "ar",
        configOverwrite: {
          prejoinConfig: { enabled: false }, prejoinPageEnabled: false, disableDeepLinking: true,
          startWithAudioMuted: !teacher, startWithVideoMuted: true, startAudioOnly: !teacher,
          toolbarButtons: teacher ? TEACHER_TOOLS : KID_TOOLS, disableInviteFunctions: true, hideConferenceSubject: false,
          // شريط Jitsi ما يختفيش أبدًا
          toolbarConfig: { alwaysVisible: true, autoHideWhileChatIsOpen: false },
          subject: room.title, disableReactions: !teacher, disableSelfViewSettings: true, enableWelcomePage: false, enableClosePage: false,
          remoteVideoMenu: { disableKick: !teacher, disablePrivateChat: true }, disablePolls: true,
          // كان [] (كل الإشعارات مقفولة) فالطفل يضغط المايك وما يظهرلوش أي حاجة. دلوقتي إشعارات «إذن الكلام» بس
          ...(teacher ? {} : { notifications: KID_NOTIFICATIONS }),
        },
        interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false, SHOW_WATERMARK_FOR_GUESTS: false, MOBILE_APP_PROMO: false, SHOW_CHROME_EXTENSION_BANNER: false, TOOLBAR_ALWAYS_VISIBLE: true, TOOLBAR_TIMEOUT: 2147483647 },
      });
      api.current = jitsi;
      cb.current.onApi?.(jitsi);
      jitsi.addListener("videoConferenceJoined", (e) => {
        clearTimeout(slow); setErr(""); setReady(true);
        me.current = String((e as { id?: string })?.id || "");
        if (teacher) {
          try { jitsi?.executeCommand("toggleModeration", true, "audio"); } catch { /* نسخة قديمة */ }
          // الموجودين قبل دخول المعلمة
          try { for (const p of jitsi?.getParticipantsInfo?.() || []) if (p.participantId) names.current.set(p.participantId, p.displayName || p.formattedDisplayName || ""); } catch { /* */ }
        }
        cb.current.onJoined?.();
      });
      jitsi.addListener("audioMuteStatusChanged", (e) => {
        const m = !!(e as { muted?: boolean })?.muted;
        setMuted(m);
        if (!m && waitUnmute.current) { clearTimeout(waitUnmute.current); waitUnmute.current = null; }
        cb.current.onMute?.(m);
      });
      jitsi.addListener("participantJoined", (e) => { const p = e as { id?: string; displayName?: string }; if (p?.id) names.current.set(p.id, p.displayName || ""); });
      jitsi.addListener("displayNameChange", (e) => { const p = e as { id?: string; displayname?: string }; if (p?.id) names.current.set(p.id, p.displayname || ""); });
      jitsi.addListener("participantLeft", (e) => { const id = (e as { id?: string })?.id; if (id) { names.current.delete(id); setHands((h) => h.filter((x) => x.id !== id)); } });
      jitsi.addListener("raiseHandUpdated", (e) => {
        const { id, handRaised } = (e as { id?: string; handRaised?: number | boolean }) || {};
        if (!id) return;
        const up = !!handRaised;
        if (id === me.current) { setHand(up); return; }
        if (teacher) setHands((h) => {
          const rest = h.filter((x) => x.id !== id);
          if (up && !h.some((x) => x.id === id)) toast(`✋ ${nameOf(id)} رافع إيده`);
          return up ? [...rest, { id, name: nameOf(id) }] : rest;
        });
      });
      jitsi.addListener("moderationStatusChanged", (e) => {
        const { mediaType, enabled } = (e as { mediaType?: string; enabled?: boolean }) || {};
        if (mediaType && mediaType !== "audio") return;
        setModOn(!!enabled);
        if (!teacher) toast(enabled ? "المايك بقى بإذن المعلمة ✋" : "المعلمة فتحت المايك للكل 🎤");
      });
      jitsi.addListener("moderationParticipantApproved", (e) => {
        const { id, mediaType } = (e as { id?: string; mediaType?: string }) || {};
        if (mediaType && mediaType !== "audio") return;
        if (teacher) { if (id) setHands((h) => h.filter((x) => x.id !== id)); return; }
        if (!id || id === me.current) { setAllowed(true); toast.success("المعلمة سمحتلك تتكلم 🎤 اضغط «افتح المايك»", { duration: 8000 }); }
      });
      jitsi.addListener("moderationParticipantRejected", (e) => {
        const { id, mediaType } = (e as { id?: string; mediaType?: string }) || {};
        if (mediaType && mediaType !== "audio") return;
        if (!teacher && (!id || id === me.current)) setAllowed(false);
      });
      jitsi.addListener("readyToClose", () => cb.current.onLeft?.());
    }).catch((e: Error) => { clearTimeout(slow); setErr(e.message); });
    return () => {
      dead = true; clearTimeout(slow); if (waitUnmute.current) clearTimeout(waitUnmute.current);
      api.current = null; cb.current.onApi?.(null); jitsi?.dispose();
    };
  }, [room.domain, room.room, room.jwt, room.title, teacher, attempt]);

  const cmd = (c: string, ...a: unknown[]) => { try { api.current?.executeCommand(c, ...a); } catch { /* */ } };
  const raise = () => { cmd("toggleRaiseHand"); };
  const toggleMic = () => {
    if (!muted) { cmd("toggleAudio"); return; }
    cmd("toggleAudio");
    if (teacher) return;
    // لو المايك ما اتفتحش خلال ثانيتين يبقى محتاج إذن: نرفع الإيد تلقائيًا ونقول للطفل يستنى
    if (waitUnmute.current) clearTimeout(waitUnmute.current);
    waitUnmute.current = setTimeout(() => {
      waitUnmute.current = null;
      setAllowed(false);
      if (!hand) cmd("toggleRaiseHand");
      toast("✋ رفعنا إيدك. استنى المعلمة تسمحلك وبعدين اضغط المايك تاني", { duration: 7000 });
    }, 2000);
  };
  const approve = (h: Hand) => { cmd("askToUnmute", h.id); setHands((x) => x.filter((y) => y.id !== h.id)); toast.success(`سمحتي لـ${h.name} يتكلم`); };
  const toggleMod = () => { const next = !modOn; cmd("toggleModeration", next, "audio"); setModOn(next); toast(next ? "المايك بقى بإذنك ✋" : "المايك مفتوح للكل 🎤"); };

  const bar = "flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold transition active:scale-95 disabled:opacity-50";
  return (
    <div className={cn("relative flex h-[70dvh] min-h-[420px] w-full flex-col overflow-hidden rounded-[24px] bg-[#111] shadow-soft", className)}>
      <div className="relative min-h-0 flex-1">
        <div ref={box} className="absolute inset-0" data-testid="jitsi-box" />
        {!ready && !err && <div className="pointer-events-none absolute inset-0 grid place-items-center text-white/80"><span className="flex items-center gap-2"><Loader2 className="size-5 animate-spin" /> جارٍ فتح المحاضرة…</span></div>}
        {err && !ready && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
            <div className="flex flex-col items-center gap-3"><p className="leading-8">{err}</p>
              <button type="button" onClick={() => { setErr(""); setReady(false); setMuted(true); setHand(false); setAllowed(false); setModOn(true); setHands([]); setAttempt((a) => a + 1); }} className="flex h-12 items-center gap-2 rounded-2xl bg-white px-5 font-bold text-primary"><RotateCcw className="size-5" /> حاول تاني</button>
            </div>
          </div>
        )}
      </div>

      {/* شريط التحكم: ظاهر طول الوقت، برّه إطار Jitsi */}
      {ready && teacher && hands.length > 0 && (
        <div className="flex max-h-32 shrink-0 flex-col gap-1.5 overflow-y-auto border-t border-white/10 bg-amber-500/15 p-2" data-testid="live-hands">
          {hands.map((h) => (
            <div key={h.id} className="flex items-center gap-2 text-white">
              <Hand className="size-5 shrink-0 text-amber-300" />
              <span className="min-w-0 flex-1 truncate font-bold">{h.name}</span>
              <button type="button" onClick={() => approve(h)} className="flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-sm font-extrabold text-white active:scale-95"><Check className="size-4" /> اسمحي بالكلام</button>
            </div>
          ))}
        </div>
      )}
      {ready && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-white/10 bg-[#1b1b1b] p-2" data-testid="live-controls">
          <button type="button" onClick={toggleMic} aria-pressed={!muted} data-testid="live-mic"
            className={cn(bar, muted ? "bg-white text-[#111]" : "bg-emerald-600 text-white")}>
            {muted ? <MicOff className="size-5" /> : <Mic className="size-5" />} {muted ? "افتح المايك" : "اقفل المايك"}
          </button>
          <button type="button" onClick={raise} aria-pressed={hand} data-testid="live-hand"
            className={cn(bar, hand ? "bg-amber-400 text-[#111]" : "bg-white/10 text-white")}>
            <Hand className="size-5" /> {hand ? "نزّل إيدك" : "ارفع إيدك"}
          </button>
          {teacher && <>
            <button type="button" onClick={toggleMod} aria-pressed={!modOn} data-testid="live-mod"
              className={cn(bar, "bg-white/10 text-white text-sm")}>
              {modOn ? <Lock className="size-5" /> : <Unlock className="size-5" />} {modOn ? "المايك بإذني" : "المايك مفتوح للكل"}
            </button>
            <button type="button" onClick={() => cmd("muteEveryone", "audio")} className={cn(bar, "bg-white/10 text-white text-sm")}>
              <VolumeX className="size-5" /> اكتمي الكل
            </button>
          </>}
          {!teacher && muted && (
            <span className="w-full text-center text-xs font-bold text-white/70">
              {!modOn || allowed ? "تقدر تفتح المايك دلوقتي 🎤" : hand ? "إيدك مرفوعة… استنى المعلمة تسمحلك" : "عايز تتكلم؟ ارفع إيدك ✋"}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
