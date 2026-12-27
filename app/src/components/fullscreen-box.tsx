"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize, X } from "lucide-react";
import { cn } from "@/lib/utils";

// «شاشة كاملة» لأي فيديو (يوتيوب أو درايف جوّه iframe، أو video).
// ليه زرار بتاعنا: زرار ملء الشاشة بتاع يوتيوب جوّه الإطار بيعتمد على المتصفح لوحده،
// والآيفون ما فيهوش Fullscreen API للعناصر خالص (لا في سفاري ولا في التطبيق من الشاشة الرئيسية)، فالطفل كان بيدوس ومفيش حاجة.
// - لو المتصفح يقدر (أندرويد، كمبيوتر، آيباد): ملء شاشة حقيقي للغلاف، ونلف الشاشة بالعرض لو ينفع.
// - لو ما يقدرش (آيفون): الغلاف نفسه يغطي الشاشة كلها، ولو الموبايل واقف بنلف الفيديو بالعرض عشان ياخد الشاشة كلها.
// نفس العنصر بيفضل في مكانه في الصفحة (بنغيّر الشكل بس)، عشان الفيديو ما يتحمّلش من الأول ولا يقف.
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };
type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void; webkitFullscreenEnabled?: boolean };
type Orient = ScreenOrientation & { lock?: (o: string) => Promise<void> };

const fsElement = () => document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement ?? null;

export function FullscreenBox({ children, className, show = true, label = "شاشة كاملة" }: { children: ReactNode; className?: string; show?: boolean; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const real = useRef(false); // دخلنا ملء شاشة حقيقي من المتصفح؟

  const exit = useCallback(() => {
    setFull(false);
    if (real.current) {
      real.current = false;
      try { screen.orientation?.unlock?.(); } catch { /* مش مدعوم */ }
      if (fsElement()) {
        const d = document as FsDoc;
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {}); else d.webkitExitFullscreen?.();
      }
    }
  }, []);

  const enter = () => {
    const el = ref.current as FsEl | null;
    const d = document as FsDoc;
    // لازم الطلب يتعمل على طول جوّه الضغطة نفسها
    if (el && document.fullscreenEnabled && el.requestFullscreen) {
      real.current = true;
      el.requestFullscreen({ navigationUI: "hide" })
        .then(() => (screen.orientation as Orient | undefined)?.lock?.("landscape"))
        .catch(() => { /* لو اترفض أو اللف مش مدعوم: الغطاء لوحده كفاية */ });
    } else if (el?.webkitRequestFullscreen && d.webkitFullscreenEnabled) {
      real.current = true;
      try { el.webkitRequestFullscreen(); } catch { real.current = false; }
    }
    setFull(true);
  };

  useEffect(() => {
    if (!full) return;
    // زرار الرجوع في أندرويد أو Esc بيخرّجوا من ملء الشاشة الحقيقي: نقفل الغطاء معاه
    const onFs = () => { if (real.current && !fsElement()) exit(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") exit(); };
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("webkitfullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    const html = document.documentElement, prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("webkitfullscreenchange", onFs);
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prev;
    };
  }, [full, exit]);

  // الصفحة اتقفلت وهو في ملء الشاشة
  useEffect(() => () => { if (real.current && fsElement()) { if (document.exitFullscreen) document.exitFullscreen().catch(() => {}); else (document as FsDoc).webkitExitFullscreen?.(); } }, []);

  return (
    <>
      <div ref={ref} data-testid="fs-box" data-full={full ? "1" : undefined} className={cn(full && "fixed inset-0 z-[300] bg-black")}>
        <div className={cn(full
          // بالعرض: الشاشة كلها. واقف: الفيديو بيلف ٩٠° وياخد طول الشاشة
          ? "absolute left-1/2 top-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-black portrait:h-[100vw] portrait:w-[100vh] portrait:h-[100dvw] portrait:w-[100dvh] portrait:rotate-90"
          : className)}>
          {children}
          {full && (
            <button type="button" onClick={exit} aria-label="خروج من الشاشة الكاملة" data-testid="fs-exit"
              className="absolute left-3 top-3 z-10 grid size-12 place-items-center rounded-full bg-black/60 text-white ring-1 ring-white/30 backdrop-blur-sm">
              <X className="size-6" />
            </button>
          )}
        </div>
      </div>
      {show && !full && (
        <button type="button" onClick={enter} data-testid="fs-enter"
          className="flex h-12 w-fit items-center gap-2 rounded-2xl bg-secondary px-4 font-bold text-secondary-foreground">
          <Maximize className="size-5" /> {label}
        </button>
      )}
    </>
  );
}
