"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2, Mail, MessagesSquare, Send } from "lucide-react";
import { api, session } from "@/lib/api";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BrandMark } from "@/components/brand-logo";
import { cn } from "@/lib/utils";

// رسائل المنتهى: نافذة لأول رسالة جديدة أول ما المستخدم يفتح المنصة (ونبص كل ٥ دقايق لو المنصة مفتوحة)،
// وصفحة «رسائلي» فيها كل اللي اتبعت له بالترتيب زي الشات (رسايل المنتهى وردود اقتراحاته)
export type Msg = { msg_id: string; kind: "msg" | "reply" | "user"; body: string; popup: boolean; at: string; ref: string; read: boolean; mine?: boolean };
export type Inbox = { unread: number; messages: Msg[] };
const fmt = (d: string) => { try { return new Date(d).toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };

/* مخزن واحد للرسايل في الصفحة كلها (النافذة والزرار والشات بيقروا منه): بيتحدّث لوحده كل دقيقة،
 * وكل ١٥ ثانية وصفحة «رسائلي» مفتوحة، وفورًا لما المستخدم يرجع للتاب — فالرسالة الجديدة تظهر من غير ريفريش */
let store: { data: Inbox | null; loading: boolean } = { data: null, loading: true };
const subs = new Set<() => void>();
let timer = 0, fast = 0, inflight = false;
const emit = () => subs.forEach((f) => f());
export async function refreshInbox() {
  if (inflight || (typeof document !== "undefined" && document.hidden)) return;
  inflight = true;
  try { const d = await api<Inbox>("inbox"); store = { data: d && Array.isArray(d.messages) ? d : { unread: 0, messages: [] }, loading: false }; }
  catch { store = { ...store, loading: false }; }
  finally { inflight = false; emit(); }
}
const onVisible = () => { if (!document.hidden) refreshInbox(); };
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
  return { data: st.data ?? undefined, loading: st.loading, reload: refreshInbox };
}
// صفحة «رسائلي» مفتوحة: تحديث أسرع
function useFastInbox() {
  useEffect(() => { fast++; schedule(); return () => { fast--; schedule(); }; }, []);
}
export const markRead = (ids: string[]) => (ids.length ? api("msgRead", { ids }).then(refreshInbox).catch(() => {}) : Promise.resolve());

export function InboxPopup() {
  const { data } = useInbox();
  const [closed, setClosed] = useState<string[]>([]);
  const next = data?.messages?.find?.((m) => !m.read && m.popup && !closed.includes(m.msg_id));
  const close = () => { if (!next) return; setClosed((c) => [...c, next.msg_id]); markRead([next.msg_id]); };
  return (
    <Dialog open={!!next} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="rounded-[32px] sm:max-w-md" data-testid="inbox-popup">
        <DialogHeader className="items-center text-center">
          <BrandMark />
          <DialogTitle className="mt-2 font-heading text-xl">{next?.kind === "reply" ? "المنتهى رد على اقتراحك 💌" : "رسالة من المنتهى 💌"}</DialogTitle>
        </DialogHeader>
        {next?.ref && <p className="rounded-2xl bg-secondary/60 p-3 text-sm leading-7 text-muted-foreground">اقتراحك: «{next.ref}»</p>}
        <p className="whitespace-pre-wrap text-center font-heading text-lg leading-9">{next?.body}</p>
        <Button size="lg2" onClick={close} className="w-full">تمام 🌟</Button>
      </DialogContent>
    </Dialog>
  );
}

// زرار «رسائلي» بنقطة حمرا لو فيه جديد
export function InboxButton({ href, className }: { href: string; className?: string }) {
  const { data } = useInbox();
  const n = typeof data?.unread === "number" ? data.unread : 0;
  return (
    <Link href={href} aria-label={n ? `رسائلي (${n} جديدة)` : "رسائلي"} className={cn("relative grid size-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground", className)}>
      <Mail className="size-5" />
      {n > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{n.toLocaleString("ar-EG")}</span>}
    </Link>
  );
}

export function InboxThread() {
  const { data, loading } = useInbox();
  useFastInbox();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try { await api("msgSend", { body: text.trim() }); setText(""); await refreshInbox(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const kid = session.user()?.role === "student";
  // فتح الصفحة = قراءة كل الرسايل
  useEffect(() => { const ids = (Array.isArray(data?.messages) ? data.messages : []).filter((m) => !m.read).map((m) => m.msg_id); if (ids.length) markRead(ids); }, [data]);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold"><Mail className="size-7 text-primary" /> رسائلي</h1>
      <p className="text-sm leading-7 text-muted-foreground">رسائل المنتهى ليك وردود اقتراحاتك، وتقدر ترد أو تبعت رسالة من تحت.</p>
      {loading && !data ? <Skeleton className="h-40 rounded-[24px]" /> : !Array.isArray(data?.messages) || !data.messages.length ? (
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
                <p className="mb-1 text-xs font-bold text-primary">{m.kind === "reply" ? "رد المنتهى على اقتراحك" : "المنتهى"}</p>
                <p className="whitespace-pre-wrap leading-8">{m.body}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{fmt(m.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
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
    const load = () => { if (!document.hidden) api<{ unread: number }>("convos").then((r) => { if (!dead) setN(Number(r?.unread) || 0); }).catch(() => {}); };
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
