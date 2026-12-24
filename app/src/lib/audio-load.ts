// تحميل التسجيلات الصوتية (المحاضرات، التلاوات، الرسائل الصوتية، صوت الأذكار والأنبياء) قبل التشغيل:
// الملف كله يتحمّل الأول، ونتأكد إن الجهاز قادر يشغّله وإن فيه صوت فعلًا، وبعدها بس يبدأ التشغيل.
// كان المشغّل بيبدأ وهو بيحمّل من درايف حتة حتة، فأول مرة كان أحيانًا يمشي للآخر من غير صوت، وتاني مرة يشتغل.
import { api, driveAudio, loadMediaConfig, mediaKey } from "@/lib/api";

export type Loaded = { url: string; duration: number };
type Progress = (pct: number) => void;

const done = new Map<string, Loaded>();
const running = new Map<string, { p: Promise<Loaded>; subs: Set<Progress> }>();
export const loadedAudio = (id: string) => done.get(id);

// نوع الملف من أول بايتات فيه (درايف أحيانًا بيرجّع نوع غلط، وسفاري ممكن يسكت لو النوع غلط)
function sniff(b: Uint8Array, fallback: string) {
  const s = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm";
  if (s(0, 4) === "OggS") return "audio/ogg";
  if (s(4, 4) === "ftyp") return "audio/mp4";
  if (s(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return /aac/.test(fallback) ? "audio/aac" : "audio/mpeg";
  if (s(0, 4) === "RIFF") return "audio/wav";
  return /^audio\//.test(fallback) ? fallback : "audio/mpeg";
}

// ١) من درايف مباشرة (أسرع)، بالملف كله ونسبة التحميل
async function fromDrive(id: string, onPct: Progress): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!mediaKey()) await loadMediaConfig();
  const key = mediaKey();
  if (!key) return null;
  let res: Response;
  try { res = await fetch(driveAudio(id, key)); } catch { return null; }
  const type = (res.headers.get("content-type") || "").split(";")[0];
  if (!res.ok || !res.body || /json|html|text/.test(type)) return null;
  const total = Number(res.headers.get("content-length")) || 0, reader = res.body.getReader(), parts: Uint8Array[] = [];
  let got = 0;
  try {
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      parts.push(value); got += value.length;
      if (total) onPct(Math.min(99, Math.round((got / total) * 100)));
    }
  } catch { return null; }
  if (!got || (total && got < total)) return null;
  return { bytes: join(parts, got), type };
}

// ٢) من الخلفية على أجزاء (لو درايف رفض: ملف خاص زي التلاوات، أو مفتاح ممنوع)
async function fromBackend(id: string, onPct: Progress) {
  const parts: Uint8Array[] = [];
  let start = 0, total = 1, type = "";
  while (start < total) {
    const c = await api<{ data: string; total: number; type: string }>("audioChunk", { id, start });
    if (!c.data) break;
    const bin = atob(c.data), part = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) part[i] = bin.charCodeAt(i);
    parts.push(part); start += part.length; total = c.total || start; type = c.type || type;
    onPct(Math.min(99, Math.round((start / total) * 100)));
  }
  if (!start || start < total) throw new Error("التسجيل ما اتحمّلش كامل، حاول تاني");
  return { bytes: join(parts, start), type };
}

function join(parts: Uint8Array[], n: number) { const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; }

// ٣) التأكد: فيه صوت فعلًا؟ (للملفات الصغيرة بس، عشان الذاكرة). لو الجهاز ما قدرش يفك الصيغة هنا نسيب الحكم للمشغّل
async function hasSound(bytes: Uint8Array): Promise<boolean | null> {
  if (bytes.length > 12 * 1024 * 1024) return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  let ctx: AudioContext | null = null;
  try {
    ctx = new AC();
    const buf = await new Promise<AudioBuffer>((ok, bad) => { const p = ctx!.decodeAudioData(bytes.slice().buffer, ok, bad); if (p) p.then(ok, bad); });
    let peak = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i += 64) { const v = Math.abs(d[i]); if (v > peak) peak = v; } }
    return buf.duration > 0.2 ? peak > 0.002 : null;
  } catch { return null; } finally { void ctx?.close().catch(() => {}); }
}

// ٤) المشغّل يقدر يفتح الملف؟ ومدته الحقيقية (تسجيلات المتصفح WebM مالهاش مدة مكتوبة)
function probe(url: string): Promise<number> {
  return new Promise((ok, bad) => {
    const a = new Audio(); let settled = false;
    const end = (v: number | Error) => { if (settled) return; settled = true; a.removeAttribute("src"); a.load(); if (v instanceof Error) bad(v); else ok(v); };
    a.preload = "auto"; a.muted = true;
    a.onerror = () => end(new Error("الجهاز ده مش قادر يشغّل التسجيل ده"));
    a.onloadedmetadata = () => {
      if (isFinite(a.duration) && a.duration > 0) return end(a.duration);
      a.ondurationchange = () => { if (isFinite(a.duration) && a.duration > 0) end(a.duration); };
      a.currentTime = 1e7;
    };
    // آيفون أحيانًا ما بيحمّلش غير بلمسة: الملف متحمّل كامل خلاص، فنكمّل ونسيب المدة للمشغّل
    setTimeout(() => end(0), 8000);
    a.src = url; a.load();
  });
}

export function loadAudio(id: string, onPct: Progress = () => {}): Promise<Loaded> {
  const ok = done.get(id);
  if (ok) return Promise.resolve(ok);
  const cur = running.get(id);
  if (cur) { cur.subs.add(onPct); return cur.p; }
  const subs = new Set<Progress>([onPct]);
  const tell = (n: number) => subs.forEach((f) => f(n));
  const p = (async () => {
    const got = (await fromDrive(id, tell)) ?? (await fromBackend(id, tell));
    const type = sniff(got.bytes, got.type);
    if ((await hasSound(got.bytes)) === false) throw new Error("التسجيل ده متسجّل من غير صوت");
    const url = URL.createObjectURL(new Blob([got.bytes as BlobPart], { type }));
    let duration = 0;
    try { duration = await probe(url); } catch (e) { URL.revokeObjectURL(url); throw e; }
    const out = { url, duration };
    done.set(id, out); tell(100);
    return out;
  })().finally(() => running.delete(id));
  running.set(id, { p, subs });
  return p;
}

// قبل التشغيل على عنصر الصوت نفسه: تسجيلات WebM من غير مدة بتتصلّح هنا كمان، عشان شريط التقدم والتقديم يشتغلوا
export function readyElement(a: HTMLAudioElement): Promise<void> {
  return new Promise((ok) => {
    let left = false;
    const end = () => { if (left) return; left = true; a.removeEventListener("durationchange", fix); ok(); };
    const fix = () => { if (isFinite(a.duration)) { a.currentTime = 0; end(); } };
    const meta = () => {
      if (isFinite(a.duration)) return end();
      a.addEventListener("durationchange", fix);
      a.currentTime = 1e7;
    };
    if (a.readyState >= 1) meta(); else a.addEventListener("loadedmetadata", meta, { once: true });
    setTimeout(end, 5000);
  });
}
