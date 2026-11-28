"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, HelpCircle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KidBuddy } from "@/components/kid-buddy";
import { arNum } from "@/lib/quran";
import { cn } from "@/lib/utils";
import { useTour } from "./tour-provider";
import { InstallSteps } from "./install-steps";

// فقاعة الشخصية + تظليل حول الزرار الحقيقي. التظليل لا يمنع الضغط على الصفحة (الرحلة عمرها ما تقفل على حد)
type Box = { top: number; left: number; width: number; height: number };
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
export function findTarget(name: string): Element | null {
  const all = Array.from(document.querySelectorAll(`[data-tour="${CSS.escape(name)}"]`));
  return all.find(visible) ?? null;
}

export function TourOverlay() {
  const tour = useTour();
  const [box, setBox] = useState<Box | null>(null);
  const [missing, setMissing] = useState(false);
  const [help, setHelp] = useState(false);
  // مكان الفقاعة يتحدد مرة لكل خطوة (بعد ما العنصر يثبت) حتى ما تتنططش مع السكرول
  const [dock, setDock] = useState<"top" | "bottom" | null>(null);
  const [mounted, setMounted] = useState(false);
  // لو فيه نافذة مفتوحة على شاشة صغيرة، الفقاعة تصغر فوق علشان ما تغطيش الخانات
  const [dialogOpen, setDialogOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const f = () => setDialogOpen(!!document.querySelector('[data-slot="dialog-content"]') && window.innerWidth < 640);
    f();
    const id = window.setInterval(f, 250);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => setMounted(true), []);
  const active = tour?.active;
  const step = active?.steps[active.index];
  const want = step?.kind === "go" && step.href ? `nav:${step.href}` : step?.target;

  // البحث عن العنصر ومتابعة مكانه
  useLayoutEffect(() => {
    setHelp(false); setMissing(false); setBox(null); setDock(null); setExpanded(false);
    if (!want) return;
    let raf = 0, el: Element | null = null, menu = false, scrolled = false, docked = false, found = 0;
    const t0 = performance.now();
    const loop = () => {
      el = findTarget(want);
      menu = false;
      // على الموبايل عنصر القائمة جوه قائمة مقفولة: نشاور على زرار القائمة الأول
      if (!el && step?.kind === "go") { el = findTarget("menu"); menu = !!el; }
      if (el) {
        if (!scrolled && !menu) { scrolled = true; el.scrollIntoView({ block: "center", behavior: "smooth" }); }
        const r = el.getBoundingClientRect();
        setBox((b) => (b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height ? b : { top: r.top, left: r.left, width: r.width, height: r.height }));
        if (!found) found = performance.now();
        if (!docked && performance.now() - found > 700) { docked = true; setDock(r.top + r.height > window.innerHeight - 300 ? "top" : "bottom"); }
        setMissing(false);
      } else {
        setBox(null);
        if (performance.now() - t0 > 2000) setMissing(true);
      }
      // أول ثانية كل فريم (السكرول والحركة)، وبعدها كل ١٢٠ مللي علشان ما نتقلش على الموبايلات الضعيفة
      const settled = performance.now() - (found || t0) > 1000;
      raf = settled ? -window.setTimeout(loop, 120) : requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { if (raf < 0) window.clearTimeout(-raf); else cancelAnimationFrame(raf); };
  }, [want, step?.kind]);

  // خطوة point تتقدم لما اليوزر يضغط العنصر نفسه
  useEffect(() => {
    if (!step || step.kind !== "point" || !step.target) return;
    const target = step.target;
    const onClick = (e: MouseEvent) => {
      const hit = (e.target as Element | null)?.closest?.(`[data-tour="${CSS.escape(target)}"]`);
      if (hit) setTimeout(() => tour?.next(), 60);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [step, tour]);

  if (!tour || !active || !step || !mounted) return null;
  const text = tour.txt(step.text);
  const total = active.steps.length;
  const bottomNav = tour.role === "kid" || tour.role === "parent";
  // لو العنصر تحت مكان الفقاعة، الفقاعة تطلع فوق
  const dockTop = dock === "top";
  const waiting = step.kind === "point" || step.kind === "go" || step.kind === "wait";
  const pad = 8;
  const mini = dialogOpen && !expanded;

  return createPortal(
    <>
      {box && (
        <div data-testid="tour-hole" aria-hidden className="pointer-events-none fixed z-[80] rounded-2xl"
          style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2, boxShadow: `0 0 0 3px var(--gold), 0 0 26px 6px rgba(255,194,77,0.55), 0 0 0 9999px rgba(6,3,20,${dialogOpen || step.kind === "wait" ? 0.3 : 0.62})` }}>
          <span className="absolute -inset-1.5 rounded-[20px] border-2 border-gold motion-safe:animate-pulse" />
        </div>
      )}
      <div role="dialog" aria-label={`رحلة التعلّم: ${tour.txt(active.stage.title)}`} data-testid="tour-bubble"
        className={cn("pointer-events-auto fixed inset-x-3 z-[85] mx-auto max-w-md sm:end-6 sm:mx-0 sm:start-auto sm:w-[26rem]",
          mini ? "top-11" : dockTop ? "top-20" : bottomNav ? "bottom-24" : "bottom-4")}>
        {mini ? (
          <button type="button" onClick={() => setExpanded(true)} data-testid="tour-mini" className="flex w-full items-center gap-2 rounded-[22px] border border-gold/50 bg-card p-2 text-start shadow-soft">
            <span className="shrink-0"><KidBuddy mood="helping" size={44} float={false} /></span>
            <span data-testid="tour-text" className="line-clamp-2 flex-1 text-sm leading-6">{text}</span>
            <span className="shrink-0 rounded-full bg-gold/15 px-2 py-1 text-xs font-bold text-gold">المزيد</span>
          </button>
        ) : (
        <div className="relative overflow-hidden rounded-[28px] border border-gold/40 bg-card p-4 shadow-soft">
          <div className="flex items-start gap-3">
            <div className="shrink-0"><KidBuddy mood={step.mood ?? (step.kind === "done" ? "cheer" : waiting ? "helping" : "happy")} size={76} /></div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="truncate text-xs font-bold text-gold">{tour.txt(active.stage.title)} · {arNum(active.index + 1)}/{arNum(total)}</p>
                <button type="button" onClick={tour.stop} aria-label="إيقاف الرحلة" className="grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary"><X className="size-4" /></button>
              </div>
              <p data-testid="tour-text" className="whitespace-pre-line text-base leading-8">{text}</p>
              {help && step.help && <p className="mt-2 rounded-2xl bg-secondary p-3 text-sm leading-7">{tour.txt(step.help)}</p>}
              {missing && waiting && step.kind !== "wait" && <p className="mt-1 text-xs text-muted-foreground">{tour.txt({ m: "مش لاقي الزرار في الشاشة دي؟ اضغط «التالي».", f: "مش لاقية الزرار في الشاشة دي؟ اضغطي «التالي»." })}</p>}
            </div>
          </div>
          {step.widget === "install" && <div className="mt-3"><InstallSteps onDone={tour.next} /></div>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {active.index > 0 && <Button variant="ghost" size="lg2" onClick={tour.back} aria-label="رجوع"><ChevronRight /></Button>}
            {step.kind === "done" ? (
              <Button variant="hero" size="lg2" className="flex-1" onClick={tour.finishStage} data-testid="tour-finish"><Sparkles /> خلصت المرحلة</Button>
            ) : step.kind === "say" || missing ? (
              <Button variant="hero" size="lg2" className="flex-1" onClick={tour.next} data-testid="tour-next">التالي</Button>
            ) : (
              <p className="flex flex-1 items-center gap-1 text-sm font-bold text-gold"><Sparkles className="size-4" /> {step.kind === "wait" ? tour.txt({ m: "مستنيك…", f: "مستنياكِ…" }) : tour.role === "kid" ? tour.txt({ m: "دوس على المكان المنوّر ✨", f: "دوسي على المكان المنوّر ✨" }) : tour.txt({ m: "اضغط على المكان المنوّر", f: "اضغطي على المكان المنوّر" })}</p>
            )}
            {step.help && !help && <Button variant="ghost" size="lg2" onClick={() => setHelp(true)}><HelpCircle /> مش شغال؟</Button>}
            {step.kind !== "done" && step.kind !== "say" && !missing && <Button variant="ghost" size="lg2" onClick={tour.next} data-testid="tour-skip-step">تخطّي</Button>}
          </div>
          <button type="button" onClick={tour.skipStage} className="mt-2 text-xs text-muted-foreground underline-offset-4 hover:underline" data-testid="tour-skip-stage">تخطّي المرحلة كلها</button>
        </div>
        )}
      </div>
    </>,
    document.body,
  );
}
