"use client";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KidBuddy } from "@/components/kid-buddy";
import { arNum } from "@/lib/quran";
import { useTour } from "./tour-provider";
import { useSandbox } from "@/lib/tour/sandbox";

// بطاقة «رحلة التعلّم» في الصفحة الرئيسية لكل دور: الشخصية + التقدم + كمّل
export function TourCard() {
  const tour = useTour();
  const sb = useSandbox();
  // أثناء التجربة ما نبدأش مرحلة تانية جواها
  if (sb || !tour?.role || !tour.loaded || !tour.stages.length) return null;
  const { stages, statusOf, progress, setOpenMap, start, txt } = tour;
  const finished = stages.filter((s) => statusOf(s.id) === "done" || statusOf(s.id) === "skipped").length;
  if (progress?.hidden || finished >= stages.length) return null;
  const nextStage = stages.find((s) => statusOf(s.id) === "open");
  const pct = Math.round((finished / stages.length) * 100);
  return (
    <section data-testid="tour-card" className="relative overflow-hidden rounded-[28px] border border-gold/40 bg-card p-4 shadow-soft">
      <button type="button" onClick={tour.hide} aria-label="إخفاء رحلة التعلّم" className="absolute end-2 top-2 grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-secondary"><X className="size-4" /></button>
      <div className="flex items-center gap-3">
        <KidBuddy mood="helping" size={72} />
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-lg font-extrabold">رحلة التعلّم</h2>
          <p className="text-sm text-muted-foreground">{arNum(finished)} من {arNum(stages.length)} مراحل{nextStage ? ` · الجاية: ${txt(nextStage.title)}` : ""}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {nextStage && <Button variant="hero" size="lg2" className="flex-1" onClick={() => start(nextStage.id)} data-testid="tour-card-continue"><Sparkles /> {finished ? txt({ m: "كمّل", f: "كمّلي" }) : "يلا نبدأ"}</Button>}
        <Button variant="secondary" size="lg2" onClick={() => setOpenMap(true)} data-testid="tour-card-map">كل المراحل</Button>
      </div>
    </section>
  );
}
