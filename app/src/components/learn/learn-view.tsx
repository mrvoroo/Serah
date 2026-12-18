"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Loader2, Lock, MessageCircle, Play, Search, Send } from "lucide-react";
import { api, session } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { g } from "@/lib/kid-text";
import { fmtAt, type LearnComment, type LearnData, type LearnVideo } from "@/lib/learn";
import { LearnPlayer, Thumb } from "@/components/learn/learn-player";
import { Icon3D } from "@/components/icon3d";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const n = (x: number) => x.toLocaleString("ar-EG");

// شاشة «تعلّم المنصة» لكل المستخدمين: الأقسام، والبحث، والفيديو في نفس الصفحة (?v= الفيديو، ?s= القسم)
export function LearnView() { return <Suspense fallback={<Skeleton className="h-60 rounded-[28px]" />}><Inner /></Suspense>; }

function Card({ v, href, on }: { v: LearnVideo; href: string; on?: boolean }) {
  return (
    <Link href={href} aria-current={on ? "true" : undefined} className={cn("group flex h-full flex-col overflow-hidden rounded-[24px] border bg-card shadow-soft transition active:scale-[0.98]", on && "border-2 border-primary")}>
      <span className="relative block aspect-video w-full overflow-hidden">
        <Thumb v={v} />
        <span className="absolute inset-0 grid place-items-center bg-black/15 transition group-hover:bg-black/0"><span className="grid size-12 place-items-center rounded-full bg-white/90 text-[#3A2A8F] transition-transform group-hover:scale-110"><Play className="size-5 fill-current" /></span></span>
        {!!v.unread && <span className="absolute end-2 top-2 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">رد جديد</span>}
      </span>
      <span className="line-clamp-2 p-3 font-heading font-extrabold leading-7">{v.title}</span>
    </Link>
  );
}

function Inner() {
  const q = useSearchParams(), path = usePathname();
  const vid = q.get("v") ?? "", sid = q.get("s") ?? "";
  const { data, loading, error, reload } = useApi<LearnData>("learn");
  const [find, setFind] = useState("");
  useEffect(() => { if (vid) window.scrollTo({ top: 0 }); }, [vid]);

  const byId = new Map((data?.videos ?? []).map((v) => [v.video_id, v]));
  const sections = data?.sections ?? [];
  const link = (v?: string, s?: string) => { const p = new URLSearchParams(); if (v) p.set("v", v); if (s) p.set("s", s); const t = p.toString(); return t ? `${path}?${t}` : path; };
  const cur = byId.get(vid);

  if (loading && !data) return <div className="flex flex-col gap-4"><Skeleton className="h-28 rounded-[28px]" /><div className="grid grid-cols-2 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-video rounded-[24px]" />)}</div></div>;
  if (error && !data) return <div role="alert" className="rounded-[24px] border bg-card p-6 text-center">{error} <button type="button" onClick={reload} className="h-11 px-2 font-bold text-primary">إعادة المحاولة</button></div>;

  if (cur) {
    // باقي فيديوهات القسم اللي جاي منه (أو أول قسم فيه الفيديو)
    const sec = sections.find((s) => s.section_id === sid && s.videos.includes(vid)) ?? sections.find((s) => s.videos.includes(vid));
    const list = (sec?.videos ?? []).map((i) => byId.get(i)).filter((v): v is LearnVideo => !!v);
    const at = list.findIndex((v) => v.video_id === vid), next = list[at + 1], prev = list[at - 1];
    return (
      <div className="flex flex-col gap-4">
        <Link href={link("", "")} className="flex h-11 w-fit items-center gap-2 rounded-2xl bg-secondary px-4 font-bold"><ArrowRight className="size-5" /> كل الفيديوهات</Link>
        <LearnPlayer key={cur.video_id} v={cur} />
        <div>
          {sec && <p className="text-sm font-bold text-primary">{sec.title} · {n(at + 1)} من {n(list.length)}</p>}
          <h1 className="font-heading text-2xl font-extrabold leading-10">{cur.title}</h1>
          {cur.description && <p className="mt-1 whitespace-pre-wrap break-words leading-8 text-muted-foreground">{cur.description}</p>}
        </div>
        {(prev || next) && (
          <nav aria-label="فيديوهات القسم" className="grid grid-cols-2 gap-2">
            {prev ? <Link href={link(prev.video_id, sec?.section_id)} className={cn(buttonVariants({ variant: "secondary", size: "lg2" }))}><ArrowRight /> السابق</Link> : <span />}
            {next && <Link href={link(next.video_id, sec?.section_id)} className={cn(buttonVariants({ variant: "hero", size: "lg2" }))}>التالي <ArrowLeft /></Link>}
          </nav>
        )}
        <Comments key={`c-${cur.video_id}`} id={cur.video_id} onSeen={cur.unread ? reload : undefined} />
        {list.length > 1 && (
          <section aria-labelledby="more-h">
            <h2 id="more-h" className="mb-2 font-heading text-xl font-extrabold">باقي فيديوهات القسم</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{list.filter((v) => v.video_id !== vid).map((v) => <Card key={v.video_id} v={v} href={link(v.video_id, sec?.section_id)} />)}</div>
          </section>
        )}
      </div>
    );
  }

  const term = find.trim();
  const hits = term ? (data?.videos ?? []).filter((v) => `${v.title} ${v.description}`.includes(term)) : [];
  const shown = sections.filter((s) => !sid || s.section_id === sid);
  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-4 rounded-[28px] bg-hero p-5 text-white shadow-soft">
        <Icon3D name="cap" size={72} float />
        <div><h1 className="font-heading text-2xl font-extrabold sm:text-3xl">تعلّم المنصة</h1><p className="mt-1 leading-7 text-white/90">فيديوهات قصيرة تشرح كل حاجة خطوة بخطوة</p></div>
      </header>
      {vid && data && <p role="status" className="rounded-2xl bg-secondary p-3 font-bold">الفيديو ده مش متاح دلوقتي.</p>}
      {!sections.length ? (
        <p className="rounded-[24px] border bg-card p-8 text-center text-muted-foreground">الفيديوهات جاية قريب إن شاء الله 🎬</p>
      ) : (
        <>
          <label className="relative block"><Search aria-hidden className="absolute start-4 top-3.5 size-5 text-muted-foreground" />
            <Input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="بحث في الفيديوهات" placeholder="بحث عن فيديو" className="h-12 rounded-2xl ps-12 text-base" />
          </label>
          {!term && sections.length > 1 && (
            <nav aria-label="الأقسام" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {[{ section_id: "", title: "الكل" }, ...sections].map((s) => (
                <Link key={s.section_id} href={link("", s.section_id)} scroll={false} aria-current={sid === s.section_id ? "page" : undefined}
                  className={cn("flex h-11 shrink-0 items-center rounded-full border px-4 font-bold", sid === s.section_id ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{s.title}</Link>
              ))}
            </nav>
          )}
          {term ? (
            hits.length ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{hits.map((v) => <Card key={v.video_id} v={v} href={link(v.video_id)} />)}</div>
              : <p role="status" className="rounded-[24px] border bg-card p-8 text-center text-muted-foreground">مفيش فيديو بالاسم ده</p>
          ) : shown.map((s) => (
            <section key={s.section_id} aria-label={s.title}>
              <h2 className="font-heading text-xl font-extrabold">{s.title} <span className="text-sm font-bold text-muted-foreground">({n(s.videos.length)})</span></h2>
              {s.hint && <p className="text-sm leading-7 text-muted-foreground">{s.hint}</p>}
              <div className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4">{s.videos.map((i) => byId.get(i)).filter((v): v is LearnVideo => !!v).map((v) => <Card key={v.video_id} v={v} href={link(v.video_id, s.section_id)} />)}</div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

// تعليقاتي على الفيديو وردود المنتهى (محدش غيري وغير المطوّر بيشوفها)
function Comments({ id, onSeen }: { id: string; onSeen?: () => void }) {
  const dev = session.user()?.role === "superadmin";
  const t = useApi<LearnComment[]>("learnThread", { video_id: id }, { enabled: !dev });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const loaded = !!t.data;
  // فتح المحادثة علّم الرد كمقروء: نحدّث علامة «رد جديد» مرة
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (loaded) onSeen?.(); }, [loaded]);
  if (dev) return <Link href="/teacher/learn-manage/?tab=comments" className="flex h-14 items-center gap-3 rounded-2xl border bg-card px-4 font-bold"><MessageCircle className="size-5 text-primary" /> تعليقات المستخدمين والرد عليها</Link>;
  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try { await api("learnComment", { video_id: id, body: text.trim() }); setText(""); toast.success("تعليقك وصل، وهنرد عليك قريب إن شاء الله"); await t.reload(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <section aria-labelledby="c-h" className="rounded-[28px] border bg-card p-4 shadow-soft">
      <h2 id="c-h" className="flex items-center gap-2 font-heading text-lg font-extrabold"><MessageCircle className="size-5 text-primary" /> سؤال أو تعليق</h2>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Lock className="size-3.5 shrink-0" /> خاص: بيوصل لـ م. احمد بس، ومحدش تاني بيشوفه</p>
      {t.loading && !t.data ? <Skeleton className="mt-3 h-16 rounded-2xl" /> : <Thread list={t.data ?? []} className="mt-3" />}
      {t.error && <p role="alert" className="mt-2 text-sm font-bold text-destructive">{t.error}</p>}
      <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2} aria-label="تعليقك" placeholder={g("اكتب تعليقك أو سؤالك", "اكتبي تعليقك أو سؤالك")} className="min-h-12 flex-1 rounded-2xl text-base" />
        <Button type="submit" variant="hero" size="icon-xl" aria-label="إرسال التعليق" disabled={!text.trim() || busy}>{busy ? <Loader2 className="animate-spin" /> : <Send className="rtl:-scale-x-100" />}</Button>
      </form>
    </section>
  );
}

// رسايل المحادثة: صاحب التعليق في ناحية والرد في الناحية التانية
export function Thread({ list, className, action }: { list: LearnComment[]; className?: string; action?: (c: LearnComment) => React.ReactNode }) {
  if (!list.length) return null;
  return (
    <ul aria-label="التعليقات" className={cn("flex flex-col gap-2", className)}>
      {list.map((c) => (
        <li key={c.comment_id} className={cn("w-fit max-w-[88%] rounded-[20px] px-4 py-2", c.mine ? "rounded-ss-md bg-secondary" : "ms-auto rounded-se-md bg-primary/15")}>
          <p className="flex items-center gap-2 text-xs font-bold text-primary">{c.by}<span className="font-normal text-muted-foreground">{fmtAt(c.at)}</span>{action?.(c)}</p>
          <p className="whitespace-pre-wrap break-words leading-8">{c.body}</p>
        </li>
      ))}
    </ul>
  );
}
