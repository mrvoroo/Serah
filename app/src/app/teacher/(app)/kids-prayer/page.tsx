"use client";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2, Star } from "lucide-react";
import { api, session } from "@/lib/api";
import { useApi, invalidate } from "@/hooks/use-api";
import { PRAYER_IDS, PRAYER_NAMES, addDays, fmtDay, iso, startOfDay, startOfWeek } from "@/lib/prayer";
import { Icon3D } from "@/components/icon3d";
import { KidAvatar } from "@/components/kid/kid-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClassSelect, useClassScope } from "@/components/teacher/class-picker";
import { cn } from "@/lib/utils";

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
  const [view, setView] = useState<"day" | "week">("day");
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const from = view === "day" ? day : startOfWeek(day), to = view === "day" ? day : addDays(startOfWeek(day), 6);
  const q = useApi<{ kids: KidRow[]; today: string }>("kidsPrayers", { ...cp, from: iso(from), to: iso(to) }, { enabled: scope.ready });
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
  // الأسبوع: الأكتر مواظبة فوق
  const weekRows = useMemo(() => kids.map((k) => ({ k, n: days.reduce((s, d) => s + (k.days[iso(d)] ?? []).length, 0) })).sort((a, b) => b.n - a.n), [kids, days]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Icon3D name="mosque" size={52} float /><div><h1 className="font-heading text-2xl font-extrabold">صلاة الأطفال</h1><p className="text-sm text-muted-foreground">اللي علّموه في جدول صلواتهم</p></div></div>
        <ClassSelect scope={scope} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="العرض" className="flex gap-1 rounded-2xl bg-secondary p-1">
          {([["day", "اليوم"], ["week", "الأسبوع"]] as const).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} className={cn("h-10 rounded-xl px-4 font-bold", view === v && "bg-card shadow-soft")}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="icon-lg" aria-label="قبل" onClick={() => setDay(addDays(day, view === "day" ? -1 : -7))}><ChevronRight /></Button>
          <span className="min-w-40 text-center font-bold">{view === "day" ? (isToday ? "النهارده" : fmtDay(day)) : `${fmtDay(days[0], { day: "numeric", month: "short" })} – ${fmtDay(days[6], { day: "numeric", month: "short" })}`}</span>
          <Button variant="secondary" size="icon-lg" aria-label="بعد" disabled={addDays(day, view === "day" ? 1 : 7) > new Date()} onClick={() => setDay(addDays(day, view === "day" ? 1 : 7))}><ChevronLeft /></Button>
        </div>
        {canStar && full.length > 0 && <Button variant="hero" size="lg" className="ms-auto" onClick={() => setBulk(true)}><Star /> نجمة لكل اللي صلّوا الخمس النهارده ({ar(full.length)})</Button>}
      </div>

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

      <Dialog open={bulk} onOpenChange={setBulk}>
        <DialogContent className="rounded-[28px] sm:max-w-sm">
          <DialogHeader><DialogTitle>نجمة تحفيز لـ {ar(full.length)} طفل؟</DialogTitle><DialogDescription>{full.map((k) => k.name).join("، ")}</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2"><Button variant="secondary" onClick={() => setBulk(false)}>لا</Button><Button onClick={() => star(full.map((k) => k.user_id))} disabled={busy === "bulk"}>{busy === "bulk" ? <Loader2 className="animate-spin" /> : <Star />} ابعت</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
