"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { readyElement } from "@/lib/audio-load";
import { toast } from "sonner";
import { Mic, Square, Trash2 } from "lucide-react";
import { loadPlace, timesFor, addDays, PRAYER_IDS, PRAYER_NAMES, fmtTime } from "@/lib/prayer";
import { cn } from "@/lib/utils";

/* أدوات كتابة الرسالة للمطوّر والأدمن: أزرار البيانات، والرسالة الصوتية، ومواعيد الإرسال الجاهزة */

// الأزرار: كل واحد بيتحط مكان الكتابة، وبيتبدل بقيمة كل طفل وقت ما يفتح الرسالة
export const VARS: { key: string; label: string; hint: string }[] = [
  { key: "{الاسم}", label: "الاسم", hint: "اسمه الأول" },
  { key: "{النجوم}", label: "النجوم", hint: "مجموع نجومه" },
  { key: "{نجوم_الأسبوع}", label: "نجوم الأسبوع", hint: "نجومه في آخر ٧ أيام" },
  { key: "{الترتيب}", label: "الترتيب", hint: "ترتيبه في فصله" },
  { key: "{الفصل}", label: "الفصل", hint: "اسم فصله" },
  { key: "{المعلمة}", label: "المعلمة", hint: "معلمة فصله" },
  { key: "{صلوات_اليوم}", label: "صلوات اليوم", hint: "صلواته اللي علّمها النهارده" },
  { key: "{أيام_المواظبة}", label: "أيام المواظبة", hint: "أيام متتالية صلّى فيها الخمس" },
];

type Field = HTMLTextAreaElement | HTMLInputElement;
// بيحط الزرار مكان المؤشر (أو في الآخر) ويرجّع المؤشر بعده
export function insertAt(el: Field | null, value: string, token: string, set: (v: string) => void) {
  const start = el?.selectionStart ?? value.length, end = el?.selectionEnd ?? value.length;
  const pad = start > 0 && !/\s$/.test(value.slice(0, start)) ? " " : "";
  const next = value.slice(0, start) + pad + token + value.slice(end);
  set(next);
  const pos = start + pad.length + token.length;
  requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(pos, pos); } });
}

export function VarChips({ target, value, onChange, only, className }: { target: RefObject<Field | null>; value: string; onChange: (v: string) => void; only?: string[]; className?: string }) {
  const list = only ? VARS.filter((v) => only.includes(v.key)) : VARS;
  return (
    <div role="group" aria-label="أزرار البيانات" className={cn("flex flex-wrap gap-1.5", className)}>
      {list.map((v) => (
        <button key={v.key} type="button" title={v.hint} aria-label={`إضافة ${v.label}`} onClick={() => insertAt(target.current, value, v.key, onChange)}
          className="h-8 rounded-full border border-primary/30 bg-primary/10 px-3 text-xs font-bold text-primary transition hover:bg-primary/20 active:scale-95">
          + {v.label}
        </button>
      ))}
    </div>
  );
}

// رسالة صوتية: تسجيل لحد دقيقتين، وسماعها قبل الإرسال، ومسحها
export type Voice = { mime: string; data: string; duration: number };
const MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
const MAX_SEC = 120;
const toBase64 = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
export function VoiceRecorder({ onChange }: { onChange: (v: Voice | null) => void }) {
  const [state, setState] = useState<"idle" | "rec" | "done">("idle");
  const [sec, setSec] = useState(0);
  const [url, setUrl] = useState("");
  const mr = useRef<MediaRecorder | null>(null), t0 = useRef(0), tick = useRef(0);
  useEffect(() => () => { window.clearInterval(tick.current); mr.current?.stream.getTracks().forEach((t) => t.stop()); if (url) URL.revokeObjectURL(url); }, [url]);
  const stop = () => { window.clearInterval(tick.current); if (mr.current?.state === "recording") mr.current.stop(); };
  const start = async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) { toast.error("الجهاز ده ما بيدعمش التسجيل"); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast.error("محتاجين إذن الميكروفون"); return; }
    const mime = MIMES.find((m) => MediaRecorder.isTypeSupported?.(m)) ?? "";
    const m = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 48000 }) : new MediaRecorder(stream);
    const parts: Blob[] = [];
    m.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    m.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const type = (m.mimeType || mime || "audio/webm").split(";")[0];
      const blob = new Blob(parts, { type });
      const dur = Math.max(1, Math.min(MAX_SEC, Math.round((Date.now() - t0.current) / 1000)));
      if (blob.size < 800) { toast.error("التسجيل قصير جدًا"); setState("idle"); return; }
      setUrl(URL.createObjectURL(blob)); setSec(dur); setState("done");
      onChange({ mime: type, data: await toBase64(blob), duration: dur });
    };
    mr.current = m; t0.current = Date.now(); m.start(); setSec(0); setState("rec");
    tick.current = window.setInterval(() => { const s = Math.round((Date.now() - t0.current) / 1000); setSec(s); if (s >= MAX_SEC) stop(); }, 500);
  };
  const clear = () => { if (url) URL.revokeObjectURL(url); setUrl(""); setState("idle"); setSec(0); onChange(null); };
  const mmss = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {state === "idle" && <button type="button" onClick={start} className="flex h-11 items-center gap-2 rounded-2xl bg-secondary px-4 font-bold"><Mic className="size-5 text-primary" /> سجّل رسالة صوتية</button>}
      {state === "rec" && <button type="button" onClick={stop} className="flex h-11 items-center gap-2 rounded-2xl bg-red-500 px-4 font-bold text-white"><Square className="size-4" /> وقّف التسجيل ({mmss})</button>}
      {state === "done" && (
        <>
          <audio controls onLoadedMetadata={(e) => void readyElement(e.currentTarget)} src={url} className="h-11 max-w-full flex-1" aria-label="الرسالة الصوتية" />
          <button type="button" onClick={clear} aria-label="امسح الرسالة الصوتية" className="grid size-11 place-items-center rounded-2xl bg-secondary text-destructive"><Trash2 className="size-5" /></button>
        </>
      )}
      <span className="text-xs text-muted-foreground">دقيقتين على الأكثر</span>
    </div>
  );
}

// مواعيد جاهزة: بعد كل صلاة بكرة (بمواقيت مكانك) — بيرجع datetime-local
export function localValue(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function PrayerSlots({ onPick }: { onPick: (v: string) => void }) {
  const now = new Date();
  const place = loadPlace();
  const slots = [0, 1].flatMap((n) => {
    const day = addDays(now, n), t = timesFor(day, place);
    return PRAYER_IDS.map((id) => ({ id, n, at: new Date(t[id].getTime() + 15 * 60e3) })).filter((s) => s.at.getTime() > now.getTime() + 5 * 60e3);
  }).slice(0, 5);
  return (
    <div role="group" aria-label="مواعيد جاهزة" className="flex flex-wrap gap-1.5">
      {slots.map((s) => (
        <button key={`${s.n}${s.id}`} type="button" onClick={() => onPick(localValue(s.at))} className="h-8 rounded-full bg-secondary px-3 text-xs font-bold">
          بعد {PRAYER_NAMES[s.id]} {s.n ? "بكرة" : "النهارده"} ({fmtTime(s.at)})
        </button>
      ))}
    </div>
  );
}
