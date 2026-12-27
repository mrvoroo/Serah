"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, Loader2, Send } from "lucide-react";
import { api } from "@/lib/api";
import { useApi, invalidate } from "@/hooks/use-api";
import { Icon3D } from "@/components/icon3d";
import { KidAvatar } from "@/components/kid/kid-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { LinkEmbed, REACTS, RichText, VoiceNote } from "@/components/messages/rich";
import { VarChips } from "@/components/messages/composer-tools";

// محادثات المستخدمين (المطوّر الكل، والأدمن فصلها): مين بعت للمنتهى، والشات معاه، والرد. بتتحدث لوحدها
type Convo = { user_id: string; name: string; avatar: string; role: string; last: string; at: string; unread: number };
type Thread = { user: { user_id: string; name: string; avatar: string; role: string }; messages: { msg_id: string; kind: string; body: string; at: string; ref: string; from_user: boolean; by: string; link?: string; audio?: string; react?: string }[] };
const ROLE: Record<string, string> = { student: "طفل", teacher: "معلمة", admin: "أدمن", parent: "ولي أمر" };
const fmt = (d: string) => { try { return new Date(d).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };

export default function Chats() {
  const list = useApi<{ unread: number; convos: Convo[] }>("convos");
  const [open, setOpen] = useState<string>("");
  // القايمة بتتحدث كل ٢٠ ثانية
  useEffect(() => { const t = setInterval(() => { invalidate("convos"); list.reload(); }, 20_000); return () => clearInterval(t); }, [list]);
  const convos = Array.isArray(list.data?.convos) ? list.data!.convos : [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3"><Icon3D name="speech" size={52} float /><div><h1 className="font-heading text-2xl font-extrabold">المحادثات</h1><p className="text-sm text-muted-foreground">رسايل الأطفال والمعلمات وأولياء الأمور للمنتهى</p></div></div>
      {/* minmax(0,…): من غيرها عمود الجريد بيكبر على قد أطول معاينة (truncate = سطر واحد) والكروت تطلع برا الشاشة على الموبايل */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
        <ul aria-label="المحادثات" className={cn("flex min-w-0 flex-col gap-2", open && "hidden lg:flex")}>
          {list.loading && !list.data ? <Skeleton className="h-40 rounded-[20px]" /> : convos.map((c) => (
            <li key={c.user_id}>
              <button type="button" onClick={() => setOpen(c.user_id)} aria-label={`محادثة ${c.name}`} className={cn("flex w-full items-center gap-2 rounded-[20px] border bg-card p-3 text-start shadow-soft", open === c.user_id && "border-primary")}>
                <KidAvatar value={c.avatar} size={36} />
                <span className="min-w-0 flex-1"><span className="flex items-center gap-1 font-bold">{c.name} <span className="text-xs font-normal text-muted-foreground">· {ROLE[c.role] ?? c.role}</span></span><span className="block truncate text-sm text-muted-foreground">{c.last}</span></span>
                {c.unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">{c.unread.toLocaleString("ar-EG")}</span>}
              </button>
            </li>
          ))}
          {list.data && !convos.length && <li className="rounded-[20px] border bg-card p-6 text-center text-muted-foreground">لسه محدش بعت رسايل.</li>}
          <li><Link href="/teacher/send-message/" className="block rounded-[20px] bg-secondary p-3 text-center font-bold">رسالة جديدة للكل أو لفصل ←</Link></li>
        </ul>
        {open ? <ChatWith userId={open} onBack={() => { setOpen(""); invalidate("convos"); list.reload(); }} /> : <p className="hidden rounded-[24px] border border-dashed p-10 text-center text-muted-foreground lg:block">اختار محادثة من القايمة</p>}
      </div>
    </div>
  );
}

function ChatWith({ userId, onBack }: { userId: string; onBack: () => void }) {
  const t = useApi<Thread>("convo", { user_id: userId });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const count = t.data?.messages?.length ?? 0;
  useEffect(() => { const b = box.current; if (b) b.scrollTo({ top: b.scrollHeight, behavior: "smooth" }); }, [count]);
  useEffect(() => { const i = setInterval(() => { invalidate("convo"); t.reload(); }, 15_000); return () => clearInterval(i); }, [t]);
  const send = async () => {
    setBusy(true);
    try { await api("sendMessage", { audience: "user", user_id: userId, body: text.trim(), popup: true, push: true }); setText(""); invalidate("convo"); t.reload(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <section aria-label={t.data ? `المحادثة مع ${t.data.user.name}` : "المحادثة"} className="flex min-w-0 flex-col gap-3 rounded-[24px] border bg-card p-3 shadow-soft">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className="grid size-10 place-items-center rounded-xl bg-secondary lg:hidden" aria-label="رجوع للمحادثات"><ArrowRight className="size-5" /></button>
        {t.data && <><KidAvatar value={t.data.user.avatar} size={32} /><b>{t.data.user.name}</b></>}
      </div>
      {t.loading && !t.data ? <Skeleton className="h-40 rounded-xl" /> : (
        <ul ref={box} className="flex max-h-[55svh] flex-col gap-2 overflow-y-auto">
          {(t.data?.messages ?? []).map((m) => (
            <li key={m.msg_id} className={cn("flex flex-col", m.from_user ? "items-start" : "items-end")}>
              {m.ref && <p className="max-w-[85%] text-xs text-muted-foreground">على اقتراح: «{m.ref}»</p>}
              <div className={cn("max-w-[85%] rounded-[20px] px-4 py-2", m.from_user ? "rounded-es-md bg-secondary" : "rounded-ee-md bg-primary text-primary-foreground")}>
                {m.body && <RichText text={m.body} links={!m.from_user} className="leading-7 [&_a]:text-inherit" />}
                {m.link && <LinkEmbed href={m.link} className="mt-2" />}
                {m.audio && <VoiceNote id={m.audio} className="mt-2" />}
                <p className="mt-0.5 text-[11px] opacity-75">{m.from_user ? "" : `${m.by} · `}{fmt(m.at)}</p>
              </div>
              {m.react && <p className="text-xs text-muted-foreground">ردّ: {REACTS.find((r) => r.id === m.react)?.short}</p>}
            </li>
          ))}
        </ul>
      )}
      <VarChips target={input} value={text} onChange={setText} />
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) void send(); }} className="flex items-end gap-2">
        <Textarea ref={input} aria-label="اكتب ردك" value={text} onChange={(e) => setText(e.target.value)} maxLength={1500} rows={1} placeholder="اكتب ردك… (الزراير اللي فوق بتتبدل ببياناته)" className="min-h-12 flex-1 resize-none rounded-2xl text-base" />
        <Button type="submit" size="lg2" disabled={!text.trim() || busy} aria-label="إرسال">{busy ? <Loader2 className="animate-spin" /> : <Send />}</Button>
      </form>
    </section>
  );
}
