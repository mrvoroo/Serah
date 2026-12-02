"use client";
import { sectionOfHref } from "@/lib/teacher-sections";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, HelpCircle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KidBuddy } from "@/components/kid-buddy";
import { arNum } from "@/lib/quran";
import { cn } from "@/lib/utils";
import { useTour } from "./tour-provider";
import { InstallSteps } from "./install-steps";

// فقاعة الشخصية + إطار ذهبي حول الزرار الحقيقي.
// - الفقاعة تحت دايمًا وصغيرة، والصفحة بتتحرك علشان العنصر المنوّر يبقى فوقها (مش تحتها).
// - لو فيه نافذة أو قائمة مفتوحة على الموبايل، أو اليوزر صغّرها، تبقى شريط صغير ما يغطيش الخانات.
// - الإطار بيتحسب كل فريم من العنصر نفسه، فيفضل لازق فيه مع السكرول.
// - التظليل ما يمنعش الضغط على الصفحة (الرحلة عمرها ما تقفل على حد).
type Box = { top: number; left: number; width: number; height: number };
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
export function findTarget(name: string): Element | null {
  const all = Array.from(document.querySelectorAll(`[data-tour="${CSS.escape(name)}"]`));
  return all.find(visible) ?? null;
}
const overlayOpen = () => !!document.querySelector('[data-slot="dialog-content"], [data-slot="sheet-content"]');
const SAFE_TOP = 56; // تحت الهيدر / شريط التجربة

export function TourOverlay() {
  const tour = useTour();
  const [box, setBox] = useState<Box | null>(null);
  const [missing, setMissing] = useState(false);
  const [help, setHelp] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [layerOpen, setLayerOpen] = useState(false); // نافذة أو قائمة جانبية مفتوحة
  const [minimized, setMinimized] = useState(false);
  const [covered, setCovered] = useState(false); // العنصر تحت الفقاعة ومش ممكن نحركه
  const [expanded, setExpanded] = useState(false); // اليوزر ضغط «المزيد»: الفقاعة كاملة لحد الخطوة الجاية
  const bubble = useRef<HTMLDivElement>(null);
  const narrow = typeof window !== "undefined" && window.innerWidth < 640;
  useEffect(() => setMounted(true), []);
  const active = tour?.active;
  const step = active?.steps[active.index];
  const want = step?.kind === "go" && step.href ? `nav:${step.href}` : step?.target;

  // مساحة تحت الصفحة بطول الفقاعة، علشان آخر زرار في الصفحة يقدر يطلع فوقها
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--tour-pad", `${(bubble.current?.offsetHeight ?? 0) + 24}px`);
    set();
    root.classList.add("tour-on");
    const ro = window.ResizeObserver ? new ResizeObserver(set) : null;
    if (bubble.current) ro?.observe(bubble.current);
    return () => { ro?.disconnect(); root.classList.remove("tour-on"); root.style.removeProperty("--tour-pad"); };
  }, [active, mounted]);

  // هل فيه نافذة/قائمة مفتوحة؟ بيتفحص طول الرحلة (حتى في خطوات الكلام اللي مالهاش عنصر)
  useEffect(() => {
    if (!active) return;
    const check = () => setLayerOpen(overlayOpen() && window.innerWidth < 640);
    check();
    const id = window.setInterval(check, 250);
    return () => { window.clearInterval(id); setLayerOpen(false); };
  }, [active]);

  // البحث عن العنصر ومتابعة مكانه كل فريم (قراءة مكان عنصر واحد بس)
  useLayoutEffect(() => {
    setHelp(false); setMissing(false); setBox(null); setMinimized(false); setCovered(false); setExpanded(false);
    if (!want) return;
    let raf = 0, el: Element | null = null, lastQuery = 0, scrolledFor: Element | null = null, menu = false;
    const t0 = performance.now();
    const loop = (now: number) => {
      if (!el || !el.isConnected || now - lastQuery > 500) {
        lastQuery = now;
        el = findTarget(want); menu = false;
        // الصفحة جوه قسم من أقسام المعلمة: نشاور على زرار القسم الأول (وبعدين على مربعها جوه القسم)، وإلا على زرار القائمة
        if (!el && step?.kind === "go") {
          const sid = step.href ? sectionOfHref(step.href) : undefined;
          el = (sid && findTarget(`nav-section:${sid}`)) || findTarget("menu"); menu = !!el;
        }
      }
      if (el) {
        if (scrolledFor !== el) {
          scrolledFor = el;
          // العنصر يتحط في نص المساحة اللي فوق الفقاعة
          el.scrollIntoView({ block: "center", inline: "nearest" });
          const r0 = el.getBoundingClientRect(), bh = bubble.current?.offsetHeight ?? 0;
          const room = window.innerHeight - bh - 16;
          if (!menu && r0.bottom > room) window.scrollBy({ top: r0.bottom - room + 12 });
          if (!menu && r0.top < SAFE_TOP) window.scrollBy({ top: r0.top - SAFE_TOP - 12 });
        }
        const r = el.getBoundingClientRect();
        setBox((b) => (b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height ? b : { top: r.top, left: r.left, width: r.width, height: r.height }));
        // لو العنصر لسه تحت الفقاعة (جوه قائمة أو نافذة ثابتة) الفقاعة تصغر
        const bh = bubble.current?.offsetHeight ?? 0;
        setCovered(r.bottom > window.innerHeight - bh - 8 && r.top > SAFE_TOP);
        setMissing(false);
      } else {
        setBox(null); setCovered(false);
        if (now - t0 > 2000) setMissing(true);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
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
  const waiting = step.kind === "point" || step.kind === "go" || step.kind === "wait";
  const pad = 6;
  // شريط صغير: نافذة/قائمة مفتوحة على الموبايل، أو اليوزر صغّرها، أو العنصر تحت الفقاعة
  // خطوات الكلام («التالي») ما تتصغرش لوحدها: لازم تتقري ويتضغط «التالي»
  const auto = (layerOpen || covered) && waiting && !expanded;
  const mini = (auto || minimized) && step.kind !== "done";
  // مكان الشريط الصغير: فوق لو فيه نافذة/قائمة أو العنصر تحت، وإلا تحت
  const miniTop = auto;
  const hint = step.kind === "wait" ? tour.txt({ m: "مستنيك…", f: "مستنياكِ…" })
    : tour.role === "kid" ? tour.txt({ m: "دوس على المكان المنوّر ✨", f: "دوسي على المكان المنوّر ✨" })
    : tour.txt({ m: "اضغط على المكان المنوّر", f: "اضغطي على المكان المنوّر" });

  return createPortal(
    <>
      {box && (
        <div data-testid="tour-hole" aria-hidden className="pointer-events-none fixed z-[80] rounded-2xl"
          style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2,
            boxShadow: `0 0 0 3px var(--gold), 0 0 22px 4px rgba(255,194,77,0.5), 0 0 0 9999px rgba(6,3,20,${layerOpen || step.kind === "wait" ? 0.28 : 0.55})` }} />
      )}
      <div ref={bubble} role="dialog" aria-label={`رحلة التعلّم: ${tour.txt(active.stage.title)}`} data-testid="tour-bubble"
        className={cn("pointer-events-auto fixed z-[85] sm:end-6 sm:start-auto sm:w-[25rem]",
          // جوه نافذة على الموبايل: الشريط ناحية اليمين بس علشان ما يغطيش زرار ✕ بتاع النافذة
          mini && miniTop && layerOpen ? "start-3 end-16 max-w-sm" : "inset-x-3 mx-auto max-w-md sm:mx-0",
          mini && miniTop ? "top-[calc(2.75rem+env(safe-area-inset-top))]" : bottomNav ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]")}>
        {mini ? (
          <button type="button" onClick={() => { setMinimized(false); setExpanded(true); }} data-testid="tour-mini"
            className="flex w-full items-center gap-2 rounded-[20px] border border-gold/50 bg-card/95 p-2 text-start shadow-soft backdrop-blur">
            <span className="shrink-0"><KidBuddy mood="helping" size={38} float={false} /></span>
            <span data-testid="tour-text" className="line-clamp-2 flex-1 text-sm leading-6">{text}</span>
            <span className="shrink-0 rounded-full bg-gold/15 px-2 py-1 text-xs font-bold text-gold">المزيد</span>
          </button>
        ) : (
        <div className="relative overflow-hidden rounded-[24px] border border-gold/40 bg-card p-3 shadow-soft">
          <div className="flex items-start gap-2.5">
            <div className="shrink-0"><KidBuddy mood={step.mood ?? (step.kind === "done" ? "cheer" : waiting ? "helping" : "happy")} size={narrow ? 52 : 64} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="truncate text-xs font-bold text-gold">{tour.txt(active.stage.title)} · {arNum(active.index + 1)}/{arNum(total)}</p>
                <div className="flex shrink-0">
                  {step.kind !== "done" && <button type="button" onClick={() => setMinimized(true)} aria-label="تصغير" data-testid="tour-minimize" className="grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-secondary"><ChevronDown className="size-4" /></button>}
                  <button type="button" onClick={tour.stop} aria-label="إيقاف الرحلة" className="grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-secondary"><X className="size-4" /></button>
                </div>
              </div>
              <p data-testid="tour-text" className="whitespace-pre-line text-[0.95rem] leading-7">{text}</p>
              {help && step.help && <p className="mt-2 rounded-2xl bg-secondary p-2.5 text-sm leading-7">{tour.txt(step.help)}</p>}
              {missing && waiting && step.kind !== "wait" && <p className="mt-1 text-xs text-muted-foreground">{tour.txt({ m: "مش لاقي الزرار في الشاشة دي؟ اضغط «التالي».", f: "مش لاقية الزرار في الشاشة دي؟ اضغطي «التالي»." })}</p>}
            </div>
          </div>
          {step.widget === "install" && <div className="mt-2"><InstallSteps onDone={tour.next} /></div>}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {active.index > 0 && <Button variant="ghost" size="icon-xl" onClick={tour.back} aria-label="رجوع"><ChevronRight /></Button>}
            {step.kind === "done" ? (
              <Button variant="hero" size="lg2" className="flex-1" onClick={tour.finishStage} data-testid="tour-finish"><Sparkles /> خلصت المرحلة</Button>
            ) : step.kind === "say" || missing ? (
              <Button variant="hero" size="lg2" className="flex-1" onClick={tour.next} data-testid="tour-next">التالي</Button>
            ) : (
              <p className="flex flex-1 items-center gap-1 text-sm font-bold text-gold"><Sparkles className="size-4 shrink-0" /> {hint}</p>
            )}
            {step.help && !help && <Button variant="ghost" size="lg" onClick={() => setHelp(true)}><HelpCircle /> مش شغال؟</Button>}
            {step.kind !== "done" && step.kind !== "say" && !missing && <Button variant="ghost" size="lg" onClick={tour.next} data-testid="tour-skip-step">تخطّي</Button>}
          </div>
          {step.kind !== "done" && <button type="button" onClick={tour.skipStage} className="mt-1 text-xs text-muted-foreground underline-offset-4 hover:underline" data-testid="tour-skip-stage">تخطّي المرحلة كلها</button>}
        </div>
        )}
      </div>
    </>,
    document.body,
  );
}
