"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Mail, MessagesSquare, Send } from "lucide-react";
import { api, session } from "@/lib/api";

import { Button } from "@/components/ui/button";
import { LoadFailed } from "@/components/messages/load-failed";
import { LinkEmbed, QuickReplies, RichText, VoiceNote, type Poll } from "@/components/messages/rich";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// رسائل المنتهى: نافذة لأول رسالة جديدة أول ما المستخدم يفتح المنصة (ونبص كل ٥ دقايق لو المنصة مفتوحة)،
// وصفحة «رسائلي» فيها كل اللي اتبعت له بالترتيب زي الشات (رسايل المنتهى وردود اقتراحاته)
export type Msg = { msg_id: string; kind: "msg" | "reply" | "user"; body: string; popup: boolean; at: string; ref: string; read: boolean; mine?: boolean; from?: string; link?: string; audio?: string; react?: string };
export type Ann = Omit<Msg, "kind"> & { kind: "ann"; title: string; skip: number; pinned: boolean; cta: string; ends_at: number; starts_at: number; poll?: Poll; own?: boolean };
export type Inbox = { unread: number; messages: Msg[]; anns?: Ann[]; annUnread?: number };
const fmt = (d: string) => { try { return new Date(d).toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };

/* مخزن واحد للرسايل في الصفحة كلها (النافذة والزرار والشات بيقروا منه): بيتحدّث لوحده كل دقيقة،
 * وكل ١٥ ثانية وصفحة «رسائلي» مفتوحة، وفورًا لما المستخدم يرجع للتاب — فالرسالة الجديدة تظهر من غير ريفريش */
let store: { data: Inbox | null; loading: boolean; failed?: boolean } = { data: null, loading: true };
const subs = new Set<() => void>();
let timer = 0, fast = 0, inflight = false, ver = "";
const emit = () => subs.forEach((f) => f());
// force: بعد ما المستخدم يقرا أو يبعت (لازم نجيب الجديد حتى لو الرقم ما اتغيرش)
export async function refreshInbox(force = false) {
  if (inflight || (typeof document !== "undefined" && document.hidden)) return;
  inflight = true;
  try {
    const d = await api<Inbox & { same?: boolean; ver?: string }>("inbox", !force && ver && store.data ? { since: ver } : {});
    if (d?.ver) ver = d.ver;
    if (!d?.same) store = { data: d && Array.isArray(d.messages) ? d : { unread: 0, messages: [] }, loading: false };
    else store = { ...store, loading: false, failed: false };
    edgeTimer();
  }
  catch { store = { ...store, loading: false, failed: true }; }
  finally { inflight = false; emit(); }
}
const onVisible = () => { if (!document.hidden) refreshInbox(); };
// إعلان «قريبًا» بيخلص في ميعاد نزول الحلقة: نسأل السيرفر بعد الميعاد بثانيتين علشان إعلان «الحلقة نزلت» يظهر على طول
let edge = 0;
function edgeTimer() {
  if (typeof window === "undefined") return;
  window.clearTimeout(edge);
  const now = Date.now(), next = Math.min(...(store.data?.anns ?? []).map((a) => Number(a.ends_at) || 0).filter((t) => t > now && t - now < 864e5));
  if (Number.isFinite(next)) edge = window.setTimeout(() => { void refreshInbox(true); window.setTimeout(() => void refreshInbox(true), 8_000); }, next - now + 2_000);
}
function schedule() {
  window.clearInterval(timer);
  timer = window.setInterval(refreshInbox, fast > 0 ? 15_000 : 60_000);
}
function subscribe(f: () => void) {
  subs.add(f);
  if (subs.size === 1) { refreshInbox(); schedule(); document.addEventListener("visibilitychange", onVisible); window.addEventListener("focus", onVisible); }
  return () => { subs.delete(f); if (!subs.size) { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); } };
}
const snap = () => store, serverSnap = () => store;
export function useInbox() {
  const st = useSyncExternalStore(subscribe, snap, serverSnap);
  return { data: st.data ?? undefined, loading: st.loading, failed: !!st.failed, reload: () => refreshInbox(true) };
}
// صفحة «رسائلي» مفتوحة: تحديث أسرع
function useFastInbox() {
  useEffect(() => { fast++; schedule(); return () => { fast--; schedule(); }; }, []);
}
// كل رسالة بتتعلّم مقروءة مرة واحدة بس (حتى لو الشات اتحدث قبل ما الرد يرجع)
const marked = new Set<string>();
export const markRead = (all: string[]) => {
  const ids = all.filter((i) => !marked.has(i));
  ids.forEach((i) => marked.add(i));
  return ids.length ? api("msgRead", { ids }).then(() => refreshInbox(true)).catch(() => { ids.forEach((i) => marked.delete(i)); }) : Promise.resolve();
};

// زرار «رسائلي» بنقطة حمرا لو فيه جديد
// رسالة جديدة = سحابة صغيرة مشعّة تنزل تحت أيقونة الرسائل فيها أول الرسالة (~٥٠ حرف)، وتختفي بعد ٦ ثواني.
// ما بتوقفش المستخدم عن اللي بيعمله (محاضرة، لعبة…)، والضغط عليها يفتح «رسائلي». وما بتظهرش وهو جوه «رسائلي».
const SEEN_KEY = "serah_msg_toasted";
const preview = (t: string) => { const one = t.replace(/\s+/g, " ").trim(); return one.length > 50 ? one.slice(0, 50).trimEnd() + "…" : one; };
function toasted(): string[] { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); } catch { return []; } }

export function InboxButton({ href, className }: { href: string; className?: string }) {
  const { data } = useInbox();
  const path = usePathname() || "";
  const n = typeof data?.unread === "number" ? data.unread : 0;
  const [cloud, setCloud] = useState<{ id: string; text: string; more: number; reply: boolean; from: string } | null>(null);
  useEffect(() => {
    if (!Array.isArray(data?.messages)) return;
    const fresh = data.messages.filter((m) => !m.read && !m.mine);
    const seen = toasted(), news = fresh.filter((m) => !seen.includes(m.msg_id));
    if (!news.length) return;
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, ...news.map((m) => m.msg_id)].slice(-200))); } catch { /* لا شيء */ }
    if (path.includes("/messages")) return; // هو جوه الشات وشايفها
    const m = news[0];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- رسالة جديدة وصلت من التحديث
    setCloud({ id: m.msg_id, text: preview(m.body || (m.audio ? "🎙️ رسالة صوتية" : m.link ? "🔗 لينك" : "")), more: news.length - 1, reply: m.kind === "reply", from: m.from || "المنتهى" });
    const t = window.setTimeout(() => setCloud(null), 6000);
    return () => window.clearTimeout(t);
  }, [data, path]);
  return (
    <div className="relative">
      <Link href={href} aria-label={n ? `رسائلي (${n} جديدة)` : "رسائلي"} className={cn("relative grid size-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground", cloud && "ring-2 ring-amber-400 ring-offset-2 ring-offset-background", className)}>
        <Mail className="size-5" />
        {n > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{n.toLocaleString("ar-EG")}</span>}
      </Link>
      {cloud && (
        <Link href={href} onClick={() => setCloud(null)} role="status" aria-live="polite" data-testid="msg-cloud"
          className="msg-cloud fixed inset-x-4 top-20 z-50 block rounded-[22px] border border-amber-300/70 bg-card p-3 text-start shadow-soft sm:absolute sm:inset-x-auto sm:end-0 sm:top-[calc(100%+12px)] sm:w-72">
          {/* سن السحابة ناحية الأيقونة (على الشاشات الكبيرة) */}
          <span aria-hidden className="absolute -top-2 end-4 hidden size-4 rotate-45 border-s border-t border-amber-300/70 bg-card sm:block" />
          <span className="relative block text-xs font-bold text-amber-600 dark:text-amber-300">💌 {cloud.reply ? `رد ${cloud.from} على اقتراحك` : `رسالة من ${cloud.from}`}</span>
          <span className="relative mt-1 block font-bold leading-7">{cloud.text}</span>
          {cloud.more > 0 && <span className="relative mt-0.5 block text-xs text-muted-foreground">و{cloud.more.toLocaleString("ar-EG")} {cloud.more === 1 ? "رسالة تانية" : "رسائل تانية"}</span>}
        </Link>
      )}
    </div>
  );
}

export function InboxThread() {
  const { data, loading, failed, reload } = useInbox();
  useFastInbox();
  const [retrying, setRetrying] = useState(false);
  const retry = async () => { setRetrying(true); try { await reload(); } finally { setRetrying(false); } };
  const end = useRef<HTMLDivElement>(null);
  const count = Array.isArray(data?.messages) ? data.messages.length : 0;
  useEffect(() => { if (count) end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [count]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try { await api("msgSend", { body: text.trim() }); setText(""); await refreshInbox(true); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const kid = session.user()?.role === "student";
  // فتح الصفحة = قراءة كل الرسايل
  useEffect(() => { const ids = (Array.isArray(data?.messages) ? data.messages : []).filter((m) => !m.read).map((m) => m.msg_id); if (ids.length) markRead(ids); }, [data]);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold"><Mail className="size-7 text-primary" /> رسائلي</h1>
      <p className="text-sm leading-7 text-muted-foreground">رسائل المنتهى ليك وردود اقتراحاتك، وتقدر ترد أو تبعت رسالة من تحت.</p>
      {loading && !data ? <Skeleton className="h-40 rounded-[24px]" /> : failed && !data ? <LoadFailed text="مقدرناش نحمّل الرسايل" busy={retrying} onRetry={retry} /> : !Array.isArray(data?.messages) || !data.messages.length ? (
        <p className="rounded-[24px] border bg-card p-6 text-center text-muted-foreground">لسه مفيش رسائل.</p>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="رسائلي">
          {[...data.messages].reverse().map((m) => m.mine ? (
            <li key={m.msg_id} className="flex flex-col items-end">
              <div className="max-w-[85%] rounded-[22px] rounded-ee-md bg-primary px-4 py-3 text-primary-foreground shadow-soft">
                <p className="whitespace-pre-wrap leading-8">{m.body}</p>
                <p className="mt-1 text-[11px] opacity-80">{fmt(m.at)}</p>
              </div>
            </li>
          ) : (
            <li key={m.msg_id} className="flex flex-col items-start gap-1">
              {m.ref && <p className="ms-auto max-w-[85%] rounded-[20px] rounded-ee-md bg-primary/15 px-4 py-2 text-sm leading-7">«{m.ref}»</p>}
              <div className={cn("max-w-[90%] rounded-[22px] rounded-es-md border bg-card px-4 py-3 shadow-soft", !m.read && "border-primary/60")}>
                <p className="mb-1 text-xs font-bold text-primary">{m.kind === "reply" ? `رد ${m.from || "المنتهى"} على اقتراحك` : m.from || "المنتهى"}</p>
                {m.body && <RichText text={m.body} className="leading-8" />}
                {m.link && <LinkEmbed href={m.link} className="mt-2" />}
                {m.audio && <VoiceNote id={m.audio} className="mt-2" />}
                <p className="mt-1 text-[11px] text-muted-foreground">{fmt(m.at)}</p>
              </div>
              {m.kind === "msg" && <QuickReplies msgId={m.msg_id} value={m.react ?? ""} className="mt-1" />}
            </li>
          ))}
        </ul>
      )}
      {/* آخر رسالة تقف فوق خانة الكتابة والشريط اللي تحت مش مستخبية وراهم */}
      <div ref={end} aria-hidden className="scroll-mb-48 lg:scroll-mb-28" />
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) void send(); }} className="sticky bottom-24 flex items-end gap-2 rounded-[24px] border bg-card p-2 shadow-soft lg:bottom-4">
        <Textarea aria-label="اكتب رسالتك" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={1} placeholder={kid ? "اكتب رسالتك للمنتهى…" : "اكتب رسالتك…"} className="min-h-12 flex-1 resize-none rounded-2xl border-0 text-base shadow-none focus-visible:ring-0" />
        <Button type="submit" size="lg2" disabled={!text.trim() || busy} aria-label="إرسال">{busy ? <Loader2 className="animate-spin" /> : <Send />}</Button>
      </form>
    </div>
  );
}

// للمطوّر والأدمن: زرار «المحادثات» بعدد الرسايل الجديدة من المستخدمين (بيتحدث كل دقيقة)
export function ChatsButton() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let dead = false;
    let v = "";
    const load = () => { if (!document.hidden) api<{ unread: number; same?: boolean; ver?: string }>("convos", v ? { since: v } : {}).then((r) => { if (dead) return; if (r?.ver) v = r.ver; if (!r?.same) setN(Number(r?.unread) || 0); }).catch(() => {}); };
    load(); const t = window.setInterval(load, 60_000);
    return () => { dead = true; window.clearInterval(t); };
  }, []);
  return (
    <Link href="/teacher/chats/" aria-label={n ? `المحادثات (${n} جديدة)` : "المحادثات"} className="relative grid size-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
      <MessagesSquare className="size-5" />
      {n > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{n.toLocaleString("ar-EG")}</span>}
    </Link>
  );
}
