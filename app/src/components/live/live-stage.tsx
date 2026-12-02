"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LogOut, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";

// إطار غرفة المحاضرة: شريط فوقها فيه «تكبير الشاشة» و«خروج» (وأزرار إضافية زي «إنهاء» للمعلمة).
// التكبير: الغرفة تملا الشاشة كلها بالطول والعرض. على أندرويد والكمبيوتر بنطلب ملء الشاشة الحقيقي (يخفي شريط المتصفح)،
// وعلى الآيفون (ما بيسمحش بده إلا للفيديو) الغرفة بتغطي الصفحة كلها. الغرفة نفسها ما بتتقفلش ولا بتعيد الاتصال وقت التكبير.
type Props = {
  title: string;
  onLeave: () => void;
  leaveLabel?: string;
  /** أزرار إضافية في الشريط؛ exit يرجّع الشاشة لحجمها قبل فتح أي نافذة (النوافذ ما بتظهرش فوق ملء الشاشة الحقيقي) */
  actions?: (exit: () => void) => ReactNode;
  children: (full: boolean) => ReactNode;
};
export function LiveStage({ title, onLeave, leaveLabel = "خروج", actions, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);

  const exit = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    setFull(false);
  }, []);
  const enter = () => {
    setFull(true);
    const el = ref.current;
    if (el?.requestFullscreen && document.fullscreenEnabled) {
      el.requestFullscreen({ navigationUI: "hide" }).catch(() => { /* الغطاء العادي كفاية */ });
    }
  };

  // زر الرجوع في أندرويد أو Esc في الكمبيوتر بيخرج من ملء الشاشة الحقيقي: نرجّع الشكل العادي
  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener("fullscreenchange", onFs);
    return () => { document.removeEventListener("fullscreenchange", onFs); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
  }, []);
  // وقت التكبير: الصفحة اللي ورا ما تتحركش، وEsc يصغّر
  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") exit(); };
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", esc); };
  }, [full, exit]);

  const btn = cn("flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-bold transition active:scale-95",
    full ? "bg-white/10 text-white hover:bg-white/20" : "bg-secondary hover:bg-secondary/70");
  return (
    <div ref={ref} data-testid="live-stage" data-full={full ? "1" : undefined}
      className={cn("group/stage flex flex-col gap-2", full &&"fixed inset-0 z-[60] h-[100dvh] w-screen gap-0 bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ps-[env(safe-area-inset-left)] pe-[env(safe-area-inset-right)]")}>
      <div className={cn("flex items-center gap-2 rounded-[20px] bg-card p-2 shadow-soft", full && "rounded-none bg-black px-2 py-1.5 text-white shadow-none")}>
        <span className="flex shrink-0 items-center gap-1.5 ps-1 text-sm font-bold text-red-500"><span className="size-2.5 animate-pulse rounded-full bg-red-600" /><span className="hidden sm:inline">مباشر</span></span>
        <span className="min-w-0 flex-1 truncate font-heading font-extrabold">{title}</span>
        <button type="button" onClick={full ? exit : enter} className={btn} aria-pressed={full} aria-label={full ? "تصغير الشاشة" : "تكبير الشاشة"}>
          {full ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}<span className="hidden min-[360px]:inline">{full ? "تصغير" : "تكبير"}</span>
        </button>
        <button type="button" onClick={() => { exit(); onLeave(); }} className={cn(btn, "text-destructive", full && "text-red-300")} aria-label="خروج من المحاضرة">
          <LogOut className="size-5" /><span className="hidden min-[360px]:inline">{leaveLabel}</span>
        </button>
        {actions?.(exit)}
      </div>
      {children(full)}
    </div>
  );
}
