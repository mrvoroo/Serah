"use client";
import { Check, ChevronLeft, Lock, RotateCcw, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon3D } from "@/components/icon3d";
import { arNum } from "@/lib/quran";
import { cn } from "@/lib/utils";
import { useTour } from "./tour-provider";

// خريطة المراحل: مقفولة 🔒 / متاحة / خلصت ✓ — اليوزر هو اللي بيختار المرحلة (مفيش انتقال لوحده)
export function TourMap() {
  const tour = useTour();
  if (!tour?.role) return null;
  const { stages, statusOf, start, openMap, setOpenMap, txt } = tour;
  const doneCount = stages.filter((s) => statusOf(s.id) === "done" || statusOf(s.id) === "skipped").length;
  const nextId = stages.find((s) => statusOf(s.id) === "open")?.id;

  return (
    <Dialog open={openMap} onOpenChange={setOpenMap}>
      <DialogContent data-testid="tour-map" className="max-h-[85svh] overflow-y-auto rounded-[28px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl font-extrabold">رحلة التعلّم</DialogTitle>
          <DialogDescription>{arNum(doneCount)} من {arNum(stages.length)} مراحل · {txt({ m: "اختار المرحلة اللي عايزها", f: "اختاري المرحلة اللي عايزاها" })}</DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-2">
          {stages.map((s, i) => {
            const st = statusOf(s.id), locked = st === "locked", isNext = s.id === nextId;
            return (
              <li key={s.id}>
                <button type="button" disabled={locked} onClick={() => start(s.id)} data-testid={`tour-stage-${s.id}`}
                  className={cn("flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition-colors", locked ? "opacity-50" : "hover:border-gold/60 hover:bg-secondary/60", isNext && "tour-glow border-gold/60 bg-gold/10")}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary"><Icon3D name={s.icon} size={28} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted-foreground">المرحلة {arNum(i + 1)}{s.practice ? " · تجربة" : ""}{isNext ? " · الجاية" : ""}</span>
                    <span className="block truncate font-heading font-extrabold">{txt(s.title)}</span>
                  </span>
                  {st === "done" ? <Check className="size-5 text-emerald-500" /> : st === "skipped" ? <SkipForward className="size-5 text-muted-foreground" /> : locked ? <Lock className="size-5" /> : <ChevronLeft className="size-5 text-gold" />}
                </button>
              </li>
            );
          })}
        </ol>
        <Button variant="ghost" size="lg2" onClick={tour.restart}><RotateCcw /> {txt({ m: "ابدأ الرحلة من الأول", f: "ابدئي الرحلة من الأول" })}</Button>
      </DialogContent>
    </Dialog>
  );
}
