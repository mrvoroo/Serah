"use client";
import { useState } from "react";
import { ChevronLeft, Star } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { fmtDate } from "@/lib/api";
import { Icon3D } from "@/components/icon3d";
import { KidAvatar } from "@/components/kid/kid-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClassSelect, useClassScope } from "@/components/teacher/class-picker";
import { GAMES } from "@/lib/games";

// مصادر النجوم: كل طفل خد نجومه منين بالظبط (الألعاب، المحاضرات، الأذكار…)، ومجموع الفصل، وسجل كل طفل بالتفصيل
type Cat = { id: string; label: string };
type Report = { class_id: string; class_name: string; cats: Cat[]; totals: Record<string, number>; kids: { user_id: string; name: string; avatar: string; total: number; by: Record<string, number> }[]; recent: { name: string; avatar: string; points: number; reason: string; cat: string; at: string }[] };
type KidLog = { kid: { user_id: string; name: string; avatar: string }; cats: Cat[]; log: { points: number; reason: string; cat: string; at: string }[] };
const ar = (n: number) => n.toLocaleString("ar-EG");
// «لعبة: match — المستوى 1» ← «لعبة: طابِق النبي برمزه — المستوى ١»
const pretty = (reason: string) => reason.replace(/^لعبة: (\w+)/, (_m, id: string) => `لعبة: ${GAMES.find((g) => g.id === id)?.title ?? id}`).replace(/\d+/g, (d) => ar(Number(d)));
// لون ثابت لكل مصدر (نفس اللون في الشريط وفي كروت الأطفال)
const TONE: Record<string, string> = { prayer: "#059669", games: "#7B5CFF", live: "#E5484D", lectures: "#F59E0B", quizzes: "#0EA5E9", homework: "#14B8A6", azkar: "#FACC15", duas: "#A78BFA", hadith: "#22C55E", quran: "#10B981", challenges: "#F97316", deeds: "#EC4899", other: "#94A3B8" };

export default function StarsPage() {
  const scope = useClassScope();
  const cp = scope.class_id ? { class_id: scope.class_id } : {};
  const { data, loading } = useApi<Report>("starsReport", cp, { enabled: scope.ready });
  const [kid, setKid] = useState<{ user_id: string; name: string } | null>(null);
  const label = (id: string) => data?.cats.find((c) => c.id === id)?.label ?? id;
  const used = (data?.cats ?? []).filter((c) => (data?.totals[c.id] ?? 0) !== 0);
  const sum = used.reduce((a, c) => a + Math.max(0, data!.totals[c.id]), 0) || 1;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Icon3D name="glowing-star" size={56} float />
        <div>
          <h1 className="font-heading text-2xl font-extrabold">مصادر النجوم</h1>
          <p className="text-sm leading-6 text-muted-foreground">كل طفل خد نجومه منين بالظبط{data?.class_name ? ` · ${data.class_name}` : ""}</p>
        </div>
      </div>
      <ClassSelect scope={scope} />
      {(!scope.ready || (loading && !data)) ? <Skeleton className="h-64 rounded-[24px]" /> : !data ? null : (
        <>
          {/* نجوم الفصل كله من كل مصدر */}
          <section aria-label="نجوم الفصل حسب المصدر" className="rounded-[24px] border bg-card p-4 shadow-soft">
            <h2 className="mb-3 font-heading text-lg font-extrabold">نجوم الفصل كله</h2>
            {used.length ? (
              <>
                <div className="flex h-4 overflow-hidden rounded-full bg-secondary" aria-hidden>
                  {used.map((c) => <span key={c.id} style={{ width: `${(Math.max(0, data.totals[c.id]) / sum) * 100}%`, background: TONE[c.id] }} />)}
                </div>
                <ul className="mt-3 grid grid-cols-1 gap-2 min-[440px]:grid-cols-2 lg:grid-cols-3">
                  {used.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 rounded-xl bg-secondary/50 px-3 py-2 text-sm">
                      <span className="size-3 shrink-0 rounded-full" style={{ background: TONE[c.id] }} />
                      <span className="min-w-0 flex-1 truncate font-bold">{c.label}</span>
                      <span className="font-heading font-extrabold">{ar(data.totals[c.id])}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="text-muted-foreground">لسه مفيش نجوم في الفصل ده.</p>}
          </section>

          {/* لكل طفل: مجموعه ومصادره، والضغط يفتح سجله كامل */}
          <section aria-label="نجوم كل طفل">
            <h2 className="mb-2 font-heading text-lg font-extrabold">كل طفل</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.kids.map((k) => (
                <li key={k.user_id}>
                  <button type="button" onClick={() => setKid(k)} aria-label={`سجل نجوم ${k.name}`} className="flex w-full flex-col gap-2 rounded-[20px] border bg-card p-3 text-start shadow-soft transition active:scale-[0.98]">
                    <span className="flex items-center gap-2">
                      <KidAvatar value={k.avatar} size={36} />
                      <span className="min-w-0 flex-1 truncate font-bold">{k.name}</span>
                      <span className="flex items-center gap-1 font-heading text-lg font-extrabold"><Star className="size-4 fill-amber-400 text-amber-400" /> {ar(k.total)}</span>
                      <ChevronLeft className="size-5 text-muted-foreground" />
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {Object.entries(k.by).filter(([, n]) => n !== 0).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
                        <span key={c} className="flex items-center gap-1 rounded-lg bg-secondary/60 px-2 py-0.5 text-xs font-bold">
                          <span className="size-2 rounded-full" style={{ background: TONE[c] }} /> {label(c)} {ar(n)}
                        </span>
                      ))}
                      {!k.total && <span className="text-xs text-muted-foreground">لسه مفيش نجوم</span>}
                    </span>
                  </button>
                </li>
              ))}
              {!data.kids.length && <li className="text-muted-foreground">مفيش أطفال في الفصل ده.</li>}
            </ul>
          </section>

          <section aria-label="آخر النجوم" className="rounded-[24px] border bg-card p-4 shadow-soft">
            <h2 className="mb-2 font-heading text-lg font-extrabold">آخر النجوم في الفصل</h2>
            <ul className="divide-y">
              {data.recent.map((r, i) => (
                <li key={i} className="flex items-center gap-2 py-2 text-sm">
                  <KidAvatar value={r.avatar} size={28} />
                  <span className="min-w-0 flex-1"><b>{r.name}</b> <span className="text-muted-foreground">· {pretty(r.reason)}</span></span>
                  <span className={r.points < 0 ? "font-bold text-destructive" : "font-bold"}>{r.points > 0 ? "+" : ""}{ar(r.points)}</span>
                </li>
              ))}
              {!data.recent.length && <li className="py-2 text-muted-foreground">لسه مفيش.</li>}
            </ul>
          </section>
        </>
      )}
      <KidStars kid={kid} cp={cp} onClose={() => setKid(null)} />
    </div>
  );
}

function KidStars({ kid, cp, onClose }: { kid: { user_id: string; name: string } | null; cp: { class_id?: string }; onClose: () => void }) {
  const { data, loading } = useApi<KidLog>("starsReport", { ...cp, user_id: kid?.user_id ?? "" }, { enabled: !!kid });
  const label = (id: string) => data?.cats.find((c) => c.id === id)?.label ?? id;
  return (
    <Dialog open={!!kid} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[85svh] overflow-y-auto rounded-[28px] sm:max-w-lg">
        <DialogHeader><DialogTitle>نجوم {kid?.name}</DialogTitle></DialogHeader>
        {loading && !data ? <Skeleton className="h-40 rounded-xl" /> : (
          <ul className="divide-y text-sm" aria-label={`سجل نجوم ${kid?.name ?? ""}`}>
            {(data?.log ?? []).map((r, i) => (
              <li key={i} className="flex items-center gap-2 py-2">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: TONE[r.cat] }} />
                <span className="min-w-0 flex-1"><span className="block font-bold">{pretty(r.reason)}</span><span className="text-xs text-muted-foreground">{label(r.cat)} · {fmtDate(r.at)}</span></span>
                <span className={r.points < 0 ? "font-heading font-extrabold text-destructive" : "font-heading font-extrabold"}>{r.points > 0 ? "+" : ""}{ar(r.points)}</span>
              </li>
            ))}
            {data && !data.log.length && <li className="py-2 text-muted-foreground">لسه مفيش نجوم.</li>}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
