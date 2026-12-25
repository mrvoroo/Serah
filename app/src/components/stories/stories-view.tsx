"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Play } from "lucide-react";
import { api } from "@/lib/api";
import { invalidate, useApi } from "@/hooks/use-api";
import { g } from "@/lib/kid-text";
import { coverSrc, countdown, fmtWhen, type StoriesData, type StoryEp, type StorySeries } from "@/lib/stories";
import { LearnPlayer, Thumb } from "@/components/learn/learn-player";
import { Icon3D } from "@/components/icon3d";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const n = (x: number) => x.toLocaleString("ar-EG");
// صورة الحلقة: الغلاف لو اتحدد، وإلا صورة الفيديو نفسه
function EpThumb({ e }: { e: StoryEp }) {
  const c = coverSrc(e.cover) ?? (e.kind && e.ref ? { kind: e.kind, ref: e.ref, rkey: e.rkey ?? "" } : null);
  return c ? <Thumb v={c} /> : <span className="block size-full bg-gradient-to-br from-[#F59E0B] to-[#7C2D12]" />;
}

// الساعة بتعدّ لوحدها، ولما الميعاد ييجي بنجيب الحلقة على طول
// skew = ساعة السيرفر ناقص ساعة الجهاز (علشان الجهاز اللي ساعته غلط)، ولو السيرفر لسه ما نزّلهاش نسأل تاني كل ١٥ ثانية
function useNow(onReach?: number, cb?: () => void, skew = 0) {
  const [now, setNow] = useState(() => Date.now() + skew);
  const last = useRef(0);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now() + skew), 1000); return () => window.clearInterval(t); }, [skew]);
  useEffect(() => { if (onReach && now >= onReach && now - last.current > 15_000) { last.current = now; cb?.(); } }, [now, onReach, cb]);
  return now;
}

function NextCard({ e, onReach, skew = 0 }: { e: StoryEp; onReach: () => void; skew?: number }) {
  const now = useNow(e.publish_at, onReach, skew);
  return (
    <div data-testid="story-next" className="relative flex h-full flex-col overflow-hidden rounded-[24px] border-2 border-dashed border-amber-400/70 bg-card shadow-soft">
      <span className="relative block aspect-video w-full overflow-hidden">
        <span className="absolute inset-0 blur-md"><EpThumb e={e} /></span>
        <span className="absolute inset-0 grid place-items-center bg-black/45 text-white">
          <span className="flex flex-col items-center gap-1 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-white/90 text-[#7C2D12]"><Lock className="size-5" /></span>
            <span className="text-xs font-bold">الحلقة الجاية بعد</span>
            <span className="font-heading text-lg font-extrabold" role="timer" aria-live="off">{countdown(e.publish_at - now)}</span>
          </span>
        </span>
      </span>
      <span className="p-3">
        <span className="block font-heading font-extrabold leading-7">قريبًا: {e.title}</span>
        <span className="block text-xs text-muted-foreground">{fmtWhen(e.publish_at)}</span>
      </span>
    </div>
  );
}

function EpCard({ e, href, i }: { e: StoryEp; href: string; i: number }) {
  return (
    <Link href={href} data-testid="story-ep" className="group flex h-full flex-col overflow-hidden rounded-[24px] border bg-card shadow-soft transition active:scale-[0.98]">
      <span className="relative block aspect-video w-full overflow-hidden">
        <EpThumb e={e} />
        <span className="absolute inset-0 grid place-items-center bg-black/15 transition group-hover:bg-black/0"><span className="grid size-12 place-items-center rounded-full bg-white/90 text-[#7C2D12] transition-transform group-hover:scale-110"><Play className="size-5 fill-current" /></span></span>
        <span className="absolute start-2 top-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">الحلقة {n(i + 1)}</span>
        {e.watched && <span className="absolute end-2 top-2 flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white"><CheckCircle2 className="size-3.5" /> شفتها</span>}
      </span>
      <span className="line-clamp-2 p-3 font-heading font-extrabold leading-7">{e.title}</span>
    </Link>
  );
}

// «القصص» لكل الأدوار: المسلسلات بالترتيب، وفي كل مسلسل الحلقات اللي نزلت + كارت «الحلقة الجاية» بعدّ تنازلي
export function StoriesView() { return <Suspense fallback={<Skeleton className="h-60 rounded-[28px]" />}><Inner /></Suspense>; }

function Inner() {
  const q = useSearchParams(), path = usePathname();
  const ep = q.get("e") ?? "";
  const { data, loading, error, reload } = useApi<StoriesData>("stories");
  const [seen, setSeen] = useState<Record<string, true>>({});
  const [skew, setSkew] = useState(0);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- فرق الساعة بيتحسب لما البيانات توصل
  useEffect(() => { if (data?.now) setSkew(data.now - Date.now()); }, [data]);
  useEffect(() => { if (ep) window.scrollTo({ top: 0 }); }, [ep]);
  const series = data?.series ?? [];
  const link = (id?: string) => (id ? `${path}?e=${encodeURIComponent(id)}` : path);
  const refresh = () => { invalidate("stories"); void reload(); };
  // القايمة بتتجدد لما يضغط زرار حلقة في إعلان، ولما يرجع للصفحة، وكل دقيقة وهي مفتوحة
  useEffect(() => {
    const go = () => { if (!document.hidden) { invalidate("stories"); void reload(); } };
    window.addEventListener("serah-stories", go); window.addEventListener("focus", go); document.addEventListener("visibilitychange", go);
    const t = window.setInterval(go, 60_000);
    return () => { window.removeEventListener("serah-stories", go); window.removeEventListener("focus", go); document.removeEventListener("visibilitychange", go); window.clearInterval(t); };
  }, [reload]);

  if (loading && !data) return <div className="flex flex-col gap-4"><Skeleton className="h-28 rounded-[28px]" /><div className="grid grid-cols-2 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-video rounded-[24px]" />)}</div></div>;
  if (error && !data) return <div role="alert" className="rounded-[24px] border bg-card p-6 text-center">{error} <button type="button" onClick={reload} className="h-11 px-2 font-bold text-primary">إعادة المحاولة</button></div>;

  const ser: StorySeries | undefined = series.find((s) => s.episodes.some((e) => e.ep_id === ep));
  const cur = ser?.episodes.find((e) => e.ep_id === ep);
  if (cur && ser) {
    const at = ser.episodes.indexOf(cur), next = ser.episodes[at + 1], prev = ser.episodes[at - 1];
    const watched = cur.watched || seen[cur.ep_id];
    const mark = () => { if (watched) return; setSeen((x) => ({ ...x, [cur.ep_id]: true })); void api("storyWatched", { ep_id: cur.ep_id }).then(() => invalidate("stories")).catch(() => {}); };
    return (
      <div className="flex flex-col gap-4">
        <Link href={link()} className="flex h-11 w-fit items-center gap-2 rounded-2xl bg-secondary px-4 font-bold"><ArrowRight className="size-5" /> كل القصص</Link>
        {cur.kind && cur.ref && <LearnPlayer key={cur.ep_id} v={{ kind: cur.kind, ref: cur.ref, rkey: cur.rkey ?? "", title: cur.title }} onPlay={mark} />}
        <div>
          <p className="text-sm font-bold text-amber-700 dark:text-amber-300">{ser.title} · الحلقة {n(at + 1)} من {n(ser.episodes.length)}</p>
          <h1 className="font-heading text-2xl font-extrabold leading-10">{cur.title}</h1>
          {watched && <p className="mt-1 flex items-center gap-1 text-sm font-bold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-4" /> {g("شفتها", "شفتيها")} ✓</p>}
          {cur.description && <p className="mt-1 whitespace-pre-wrap break-words leading-8 text-muted-foreground">{cur.description}</p>}
        </div>
        {(prev || next) && (
          <nav aria-label="حلقات المسلسل" className="grid grid-cols-2 gap-2">
            {prev ? <Link href={link(prev.ep_id)} className={cn(buttonVariants({ variant: "secondary", size: "lg2" }))}><ArrowRight /> الحلقة اللي قبلها</Link> : <span />}
            {next && <Link href={link(next.ep_id)} className={cn(buttonVariants({ variant: "hero", size: "lg2" }))}>الحلقة اللي بعدها <ArrowLeft /></Link>}
          </nav>
        )}
        {!next && ser.next && <div className="max-w-sm"><NextCard e={ser.next} onReach={refresh} skew={skew} /></div>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <Icon3D name="books" size={56} float />
        <div>
          <h1 className="font-heading text-2xl font-extrabold">القصص</h1>
          <p className="text-sm text-muted-foreground">حكايات وأفلام المنتهى، حلقة ورا حلقة 🎬</p>
        </div>
      </header>
      {!series.length ? (
        <div className="flex flex-col items-center gap-2 rounded-[28px] border bg-card p-6 text-center">
          <Icon3D name="gift" size={64} float />
          <p className="font-heading text-lg font-extrabold">القصص جاية قريب 🤍</p>
          <p className="text-sm leading-7 text-muted-foreground">أول ما تنزل حلقة جديدة هتلاقيها هنا.</p>
        </div>
      ) : series.map((s) => {
        const done = s.episodes.filter((e) => e.watched).length;
        return (
          <section key={s.series_id} aria-labelledby={`ser-${s.series_id}`} data-testid="story-series" className="flex flex-col gap-3">
            <div>
              <h2 id={`ser-${s.series_id}`} className="font-heading text-xl font-extrabold">{s.title}</h2>
              {s.hint && <p className="text-sm leading-7 text-muted-foreground">{s.hint}</p>}
              {s.episodes.length > 0 && <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">{g("شفت", "شفتِ")} {n(done)} من {n(s.episodes.length)}</p>}
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {s.episodes.map((e, i) => <EpCard key={e.ep_id} e={e} i={i} href={link(e.ep_id)} />)}
              {s.next && <NextCard e={s.next} onReach={refresh} skew={skew} />}
            </div>
          </section>
        );
      })}
    </div>
  );
}
