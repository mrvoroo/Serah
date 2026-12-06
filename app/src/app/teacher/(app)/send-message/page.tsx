"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { api, session } from "@/lib/api";
import { useApi, invalidate } from "@/hooks/use-api";
import { Icon3D } from "@/components/icon3d";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ClassSelect, useClassScope } from "@/components/teacher/class-picker";
import { cn } from "@/lib/utils";

// إرسال «رسالة من المنتهى»: المطوّر للكل أو لدور أو لفصل أو لطفل، والأدمن لفصلها أو لطفل فيه.
// الرسالة تظهر نافذة أول ما يفتح المنصة، وتفضل في «رسائلي»، ومعاها إشعار على الموبايل
type Aud = "all" | "student" | "teacher" | "parent" | "class" | "user";
type Sent = { msg_id: string; body: string; audience: Aud; target: string; at: string; total: number; seen: number };
const AUD_LABEL: Record<Aud, string> = { all: "الكل", student: "كل الأطفال", teacher: "كل المعلمات", parent: "كل أولياء الأمور", class: "فصل", user: "طفل واحد" };
const ar = (n: number) => n.toLocaleString("ar-EG");

export default function SendMessage() {
  const sa = session.user()?.role === "superadmin";
  const scope = useClassScope();
  const cp = scope.class_id ? { class_id: scope.class_id } : {};
  const [aud, setAud] = useState<Aud>(sa ? "student" : "class");
  const [kid, setKid] = useState("");
  const [body, setBody] = useState("");
  const [popup, setPopup] = useState(true);
  const [push, setPush] = useState(true);
  const [busy, setBusy] = useState(false);
  const kids = useApi<{ user_id: string; name: string }[]>("students", cp, { enabled: aud === "user" && scope.ready });
  const sent = useApi<Sent[]>("sentMessages");
  const auds: Aud[] = sa ? ["all", "student", "teacher", "parent", "class", "user"] : ["class", "user"];
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ sent: number }>("sendMessage", { ...cp, audience: aud, user_id: kid, body: body.trim(), popup, push });
      toast.success(`اتبعتت الرسالة لـ ${ar(r.sent)} 💌`); setBody(""); invalidate("sentMessages"); sent.reload();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const ready = body.trim() && (aud !== "user" || kid);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Icon3D name="speech" size={56} float />
        <div><h1 className="font-heading text-2xl font-extrabold">رسالة من المنتهى</h1><p className="text-sm leading-6 text-muted-foreground">تظهر لهم نافذة أول ما يفتحوا المنصة، وتفضل في «رسائلي»</p></div>
      </div>
      <section className="flex flex-col gap-3 rounded-[24px] border bg-card p-4 shadow-soft">
        <Label>تبعتها لمين؟</Label>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="تبعتها لمين">
          {auds.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={aud === a} onClick={() => setAud(a)}
              className={cn("h-11 rounded-2xl px-4 font-bold transition active:scale-95", aud === a ? "bg-primary text-primary-foreground" : "bg-secondary")}>{AUD_LABEL[a]}</button>
          ))}
        </div>
        {(aud === "class" || aud === "user") && <ClassSelect scope={scope} />}
        {aud === "user" && (kids.loading && !kids.data ? <Skeleton className="h-11 rounded-xl" /> : (
          <select aria-label="اختيار الطفل" value={kid} onChange={(e) => setKid(e.target.value)} className="h-11 rounded-xl border bg-background px-3 text-base">
            <option value="">اختاري الطفل…</option>
            {(kids.data ?? []).map((k) => <option key={k.user_id} value={k.user_id}>{k.name}</option>)}
          </select>
        ))}
        <Label htmlFor="msg-body">الرسالة</Label>
        <Textarea id="msg-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1500} rows={4} className="rounded-2xl text-base leading-8"
          placeholder="ما شاء الله يا {الاسم}، شفت نجومك في الأذكار، كمّل كده 🌟" />
        <p className="text-xs leading-6 text-muted-foreground">اكتب <b>{"{الاسم}"}</b> وهيتكتب مكانه اسم كل واحد لوحده.</p>
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={popup} onChange={(e) => setPopup(e.target.checked)} className="size-5" /> تظهر نافذة أول ما يفتح المنصة</label>
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="size-5" /> إشعار على الموبايل كمان</label>
        <Button size="lg2" onClick={send} disabled={busy || !ready}>{busy ? <Loader2 className="animate-spin" /> : <Send />} ابعت الرسالة</Button>
      </section>
      <section aria-label="الرسائل اللي اتبعتت" className="rounded-[24px] border bg-card p-4 shadow-soft">
        <h2 className="mb-2 font-heading text-lg font-extrabold">الرسائل اللي اتبعتت</h2>
        {sent.loading && !sent.data ? <Skeleton className="h-20 rounded-xl" /> : (
          <ul className="divide-y">
            {(sent.data ?? []).map((m) => (
              <li key={m.msg_id} className="py-3">
                <p className="whitespace-pre-wrap leading-7">{m.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">{AUD_LABEL[m.audience]}{m.target ? `: ${m.target}` : ""} · شافها {ar(m.seen)} من {ar(m.total)}</p>
              </li>
            ))}
            {!sent.data?.length && <li className="py-2 text-muted-foreground">لسه مفيش رسائل.</li>}
          </ul>
        )}
      </section>
    </div>
  );
}
