"use client";
import { Sparkles, X } from "lucide-react";
import { KidBuddy } from "@/components/kid-buddy";
import { arNum } from "@/lib/quran";
import { cn } from "@/lib/utils";
import { useTour } from "./tour-provider";
import { useSandbox } from "@/lib/tour/sandbox";

// بطاقة «رحلة التعلّم» في الصفحة الرئيسية: الضغط عليها يفتح المراحل واليوزر يختار.
// بعد ما مرحلة تخلص البطاقة تنوّر، علشان يعرف إن فيه مرحلة جاية لو حابب يكمّل
export function TourCard() {
  const tour = useTour();
  const sb = useSandbox();
  // أثناء التجربة ما نبدأش مرحلة تانية جواها
  if (sb || !tour?.role || !tour.loaded || !tour.stages.length || tour.active) return null;
  const { stages, statusOf, progress, setOpenMap, txt, justFinished } = tour;
  const finished = stages.filter((s) => statusOf(s.id) === "done" || statusOf(s.id) === "skipped").length;
  if (progress?.hidden || finished >= stages.length) return null;
  const nextStage = stages.find((s) => statusOf(s.id) === "open");
  const pct = Math.round((finished / stages.length) * 100);
  const glow = justFinished && !!nextStage;
  return (
    <section data-testid="tour-card" data-glow={glow ? "1" : undefined} className={cn("relative rounded-[28px] border border-gold/40 bg-card shadow-soft", glow && "tour-glow")}>
      <button type="button" onClick={() => setOpenMap(true)} data-testid="tour-card-open" className="flex w-full items-center gap-3 p-4 pe-12 text-start">
        <KidBuddy mood={glow ? "cheer" : "helping"} size={64} />
        <span className="min-w-0 flex-1">
          <span className="block font-heading text-lg font-extrabold">رحلة التعلّم</span>
          <span className="block text-sm text-muted-foreground">{arNum(finished)} من {arNum(stages.length)} مراحل</span>
          {nextStage && <span className="mt-1 flex items-center gap-1 text-sm font-bold text-gold"><Sparkles className="size-4 shrink-0" /> {glow ? txt({ m: "برافو! اضغط واختار المرحلة الجاية", f: "برافو! اضغطي واختاري المرحلة الجاية" }) : `الجاية: ${txt(nextStage.title)}`}</span>}
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <span className="block h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
          </span>
        </span>
      </button>
      <button type="button" onClick={tour.hide} aria-label="إخفاء رحلة التعلّم" className="absolute end-2 top-2 grid size-9 place-items-center rounded-xl text-muted-foreground hover:bg-secondary"><X className="size-4" /></button>
    </section>
  );
}
