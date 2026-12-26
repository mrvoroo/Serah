"use client";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Camera, ChevronLeft, ChevronRight, Loader2, Share2, Star } from "lucide-react";
import { api, session } from "@/lib/api";
import { useApi, invalidate } from "@/hooks/use-api";
import { PRAYER_IDS, PRAYER_NAMES, addDays, fmtDay, iso, startOfDay, startOfWeek } from "@/lib/prayer";
import { Icon3D } from "@/components/icon3d";
import { KidAvatar } from "@/components/kid/kid-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClassSelect, useClassScope } from "@/components/teacher/class-picker";
import { cn, teacherTitle } from "@/lib/utils";
import { prayerImage, shareOrSave, type PrayerView } from "@/lib/prayer-image";

// صلاة الأطفال: المعلمة تشوف أطفال فصلها، والأدمن والمطوّر يختاروا الفصل.
// العرض إيجابي بس: اللي صلّاه الطفل بيتلوّن، ومفيش علامة على اللي فاته (عذر البنات، ومحدش يتكسف).
// نجمة التحفيز (للأدمن والمطوّر): مرة في اليوم لكل طفل، ومعاها رسالة تشجيع باسمك.
type KidRow = { user_id: string; name: string; avatar: string; gender: "m" | "f"; days: Record<string, string[]>; starred: boolean };
const ar = (n: number) => n.toLocaleString("ar-EG");

export default function KidsPrayer() {
  const role = session.user()?.role;
  const canStar = role === "admin" || role === "superadmin";
  const scope = useClassScope();
  const cp = scope.class_id ? { class_id: scope.class_id } : {};
  const [view, setView] = useState<PrayerView>("day");
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const mStart = new Date(day.getFullYear(), day.getMonth(), 1), mEnd = new Date(day.getFullYear(), day.getMonth() + 1, 0);
  const from = view === "day" ? day : view === "week" ? startOfWeek(day) : mStart, to = view === "day" ? day : view === "week" ? addDays(startOfWeek(day), 6) : mEnd;
  const q = useApi<{ kids: KidRow[]; today: string; class_name?: string }>("kidsPrayers", { ...cp, from: iso(from), to: iso(to) }, { enabled: scope.ready });
  const kids = useMemo(() => q.data?.kids ?? [], [q.data]);
  const todayIso = iso(new Date());
  const [busy, setBusy] = useState("");
  const [bulk, setBulk] = useState(false);
  const isToday = iso(day) === todayIso;
  const full = kids.filter((k) => (k.days[todayIso] ?? []).length === 5 && !k.starred);
  const star = async (ids: string[]) => {
    setBusy(ids.length > 1 ? "bulk" : ids[0]);
    try {
      const r = await api<{ starred: number; already: number }>("prayerStar", { ...cp, user_ids: ids });
      toast.success(r.starred ? `اتبعتت نجمة تحفيز لـ ${ar(r.starred)} ومعاها رسالة 🌟` : "اتحفّزوا النهارده قبل كده");
      invalidate("kidsPrayers"); q.reload();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(""); setBulk(false); }
  };
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(day), i)), [day]);
  const mDays = useMemo(() => { const n = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => new Date(day.getFullYear(), day.getMonth(), i + 1)); }, [day]);
  // الترتيب أبجدي (مفيش مسابقة على الصلاة)
  const weekRows = useMemo(() => kids.map((k) => ({ k, n: days.reduce((s, d) => s + (k.days[iso(d)] ?? []).length, 0) })), [kids, days]);
  const step = (dir: 1 | -1) => setDay(view === "month" ? new Date(day.getFullYear(), day.getMonth() + dir, 1) : addDays(day, (view === "day" ? 1 : 7) * dir));
  const nextOff = view === "month" ? new Date(day.getFullYear(), day.getMonth() + 1, 1) > new Date() : addDays(day, view === "day" ? 1 : 7) > new Date();
  const period = view === "day" ? fmtDay(day, { weekday: "long", day: "numeric", month: "long" })
    : view === "week" ? `الأسبوع من ${fmtDay(days[0], { weekday: "long", day: "numeric" })} لـ ${fmtDay(days[6], { weekday: "long", day: "numeric", month: "long" })}`
    : `شهر ${fmtDay(mStart, { month: "long", year: "numeric" })}`;
  // صورة الجدول: بتترسم على الجهاز، وبعدين زرار «حفظ أو مشاركة» (آيفون محتاج لمسة جديدة عشان يفتح شاشة المشاركة)
  const [img, setImg] = useState<{ blob: Blob; url: string; name: string } | null>(null);
  const [making, setMaking] = useState(false);
  const makeImage = async () => {
    setMaking(true);
    try {
      const cls = q.data?.class_name || scope.current?.name || "";
      const blob = await prayerImage({ view, kids, dates: view === "day" ? [day] : view === "week" ? days : mDays, className: cls, teacher: teacherTitle(session.user()?.name, session.user()?.role), period });
      const name = `صلاة-${(cls || "الفصل").replace(/[\\/:*?"<>|\s]+/g, "-")}-${view === "day" ? iso(day) : view === "week" ? iso(days[0]) : iso(mStart).slice(0, 7)}.png`;
      setImg({ blob, url: URL.createObjectURL(blob), name });
    } catch (e) { toast.error((e as Error).message || "تعذّر عمل الصورة"); } finally { setMaking(false); }
  };
  const closeImg = () => { if (img) URL.revokeObjectURL(img.url); setImg(null); };
  const share = async () => { if (!img) return; const r = await shareOrSave(img.blob, img.name); if (r === "saved") toast.success("الصورة نزلت على جهازك"); };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Icon3D name="mosque" size={52} float /><div><h1 className="font-heading text-2xl font-extrabold">صلاة الأطفال</h1><p className="text-sm text-muted-foreground">اللي علّموه في جدول صلواتهم</p></div></div>
        <ClassSelect scope={scope} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="العرض" className="flex gap-1 rounded-2xl bg-secondary p-1">
          {([["day", "اليوم"], ["week", "الأسبوع"], ["month", "الشهر"]] as const).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} className={cn("h-10 rounded-xl px-4 font-bold", view === v && "bg-card shadow-soft")}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="icon-lg" aria-label="قبل" onClick={() => step(-1)}><ChevronRight /></Button>
          <span className="min-w-40 text-center font-bold">{view === "day" ? (isToday ? "النهارده" : fmtDay(day)) : view === "week" ? `${fmtDay(days[0], { day: "numeric", month: "short" })} – ${fmtDay(days[6], { day: "numeric", month: "short" })}` : fmtDay(mStart, { month: "long", year: "numeric" })}</span>
          <Button variant="secondary" size="icon-lg" aria-label="بعد" disabled={nextOff} onClick={() => step(1)}><ChevronLeft /></Button>
        </div>
        {canStar && full.length > 0 && view === "day" && <Button variant="hero" size="lg" className="ms-auto" onClick={() => setBulk(true)}><Star /> نجمة لكل اللي صلّوا الخمس النهارده ({ar(full.length)})</Button>}
      </div>

      {kids.length > 0 && (
        <Button variant="gold" size="xl" className="w-full sm:w-fit" disabled={making || q.loading} onClick={() => void makeImage()}>
          {making ? <Loader2 className="animate-spin" /> : <Camera />} صورة الجدول
        </Button>
      )}

      {q.loading && !q.data ? <Skeleton className="h-64 rounded-[24px]" /> : !kids.length ? (
        <p className="rounded-[24px] border bg-card p-8 text-center text-muted-foreground">مفيش أطفال في الفصل ده.</p>
      ) : view === "day" ? (
        <ul className="grid gap-2 lg:grid-cols-2" aria-label="صلاة الأطفال">
          {kids.map((k) => {
            const done = k.days[iso(day)] ?? [];
            return (
              <li key={k.user_id} className="flex flex-wrap items-center gap-2 rounded-[20px] border bg-card p-3 shadow-soft">
                <KidAvatar value={k.avatar} size={36} />
                <div className="min-w-0 flex-1"><p className="truncate font-bold">{k.name}</p><p className="text-xs text-muted-foreground">{ar(done.length)} من ٥</p></div>
                <div className="flex gap-1" aria-label={`صلوات ${k.name}`}>
                  {PRAYER_IDS.map((p) => (
                    <span key={p} title={PRAYER_NAMES[p]} aria-label={`${PRAYER_NAMES[p]}${done.includes(p) ? " ✓" : ""}`}
                      className={cn("grid h-9 w-11 place-items-center rounded-xl text-[11px] font-bold", done.includes(p) ? "bg-emerald-500 text-white" : "bg-secondary/60 text-muted-foreground")}>
                      {PRAYER_NAMES[p].replace("ال", "")}
                    </span>
                  ))}
                </div>
                {canStar && (k.starred
                  ? <span className="text-xs font-bold text-amber-600">⭐ اتحفّز النهارده</span>
                  : <Button size="lg" variant="secondary" aria-label={`نجمة تحفيز لـ ${k.name}`} disabled={!!busy} onClick={() => star([k.user_id])}>{busy === k.user_id ? <Loader2 className="animate-spin" /> : <Star className="text-amber-500" />} نجمة تحفيز</Button>)}
              </li>
            );
          })}
        </ul>
      ) : view === "month" ? (
        <ul className="flex flex-col gap-2" aria-label="صلاة الأطفال في الشهر">
          {kids.map((k) => {
            const counts = mDays.map((d) => (k.days[iso(d)] ?? []).length);
            return (
              <li key={k.user_id} className="flex flex-col gap-2 rounded-[20px] border bg-card p-3 shadow-soft sm:flex-row sm:items-center">
                <span className="flex min-w-40 items-center gap-2 font-bold"><KidAvatar value={k.avatar} size={28} />{k.name}</span>
                <span className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: `repeat(${mDays.length}, minmax(0, 1fr))` }} aria-label={`أيام ${k.name}`}>
                  {counts.map((c, i) => <span key={i} title={`${ar(i + 1)}: ${ar(c)} من ٥`} className={cn("aspect-square rounded-[4px]", c === 5 ? "bg-amber-400" : c >= 3 ? "bg-violet-500" : c ? "bg-violet-500/40" : "border border-border")} />)}
                </span>
                <span className="text-sm font-bold text-amber-600 dark:text-amber-300">{ar(counts.filter((c) => c === 5).length)} يوم الخمسة</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-[24px] border bg-card shadow-soft">
          <table className="w-full min-w-[560px] text-sm" aria-label="صلاة الأطفال في الأسبوع">
            <thead><tr className="border-b text-muted-foreground"><th className="p-3 text-start">الطفل</th>{days.map((d) => <th key={iso(d)} className="p-2">{fmtDay(d, { weekday: "short" })}</th>)}<th className="p-2">الأسبوع</th></tr></thead>
            <tbody>
              {weekRows.map(({ k, n }) => (
                <tr key={k.user_id} className="border-b last:border-0">
                  <td className="p-2"><span className="flex items-center gap-2 font-bold"><KidAvatar value={k.avatar} size={28} />{k.name}</span></td>
                  {days.map((d) => { const c = (k.days[iso(d)] ?? []).length; return <td key={iso(d)} className="p-1 text-center"><span className={cn("inline-grid h-8 w-9 place-items-center rounded-lg font-bold", c === 5 ? "bg-emerald-500 text-white" : c ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200" : "text-muted-foreground")}>{c ? ar(c) : "·"}</span></td>; })}
                  <td className="p-2 text-center font-bold">{ar(Math.round((n / 35) * 100))}٪</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs leading-6 text-muted-foreground">البنات في أيام العذر مأجورات بإذن الله، فما تحرمهمش من نجمة. الجدول بيعرض اللي الطفل علّمه بنفسه بس. نجمة التحفيز مرة في اليوم لكل طفل (+٢ نجمة)، وبتوصله معاها رسالة تشجيع باسمك.</p>

      <Dialog open={!!img} onOpenChange={(o) => { if (!o) closeImg(); }}>
        <DialogContent className="max-h-[92svh] overflow-y-auto rounded-[28px] sm:max-w-md">
          <DialogHeader><DialogTitle>صورة الجدول جاهزة 📸</DialogTitle><DialogDescription>{period}. ابعتيها للجروب أو احفظيها على الموبايل.</DialogDescription></DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element -- صورة اتعملت على الجهاز */}
          {img && <img src={img.url} alt={`جدول صلاة الأطفال: ${period}`} data-testid="prayer-image" className="w-full rounded-2xl border" />}
          <DialogFooter className="gap-2 sm:flex-col">
            <Button variant="gold" size="xl" className="w-full" onClick={() => void share()}><Share2 /> حفظ أو مشاركة</Button>
            <Button variant="secondary" size="lg2" className="w-full" onClick={closeImg}>رجوع</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulk} onOpenChange={setBulk}>
        <DialogContent className="rounded-[28px] sm:max-w-sm">
          <DialogHeader><DialogTitle>نجمة تحفيز لـ {ar(full.length)} طفل؟</DialogTitle><DialogDescription>{full.map((k) => k.name).join("، ")}</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2"><Button variant="secondary" onClick={() => setBulk(false)}>لا</Button><Button onClick={() => star(full.map((k) => k.user_id))} disabled={busy === "bulk"}>{busy === "bulk" ? <Loader2 className="animate-spin" /> : <Star />} ابعت</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
