"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// عدّاد الحلقة: مربعات دهبي (أيام · ساعات · دقايق · ثواني) بتعدّ لوحدها، والثواني بتنبض
// skew = ساعة السيرفر ناقص ساعة الجهاز. onDone بيتنادى لما يخلص (وكل ١٥ ثانية بعدها لحد ما الصفحة تتجدد)
export function Countdown({ to, skew = 0, onDone, size = "md", className }: { to: number; skew?: number; onDone?: () => void; size?: "sm" | "md" | "lg"; className?: string }) {
  const [now, setNow] = useState(() => Date.now() + skew);
  const last = useRef(0);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now() + skew), 1000); return () => window.clearInterval(t); }, [skew]);
  useEffect(() => { if (now >= to && now - last.current > 15_000) { last.current = now; onDone?.(); } }, [now, to, onDone]);
  const s = Math.max(0, Math.floor((to - now) / 1000));
  const parts: [number, string][] = [[Math.floor(s / 86400), "يوم"], [Math.floor((s % 86400) / 3600), "ساعة"], [Math.floor((s % 3600) / 60), "دقيقة"], [s % 60, "ثانية"]];
  const shown = parts[0][0] ? parts : parts.slice(1);
  const box = size === "lg" ? "min-w-16 px-2 py-2 text-3xl" : size === "sm" ? "min-w-11 px-1.5 py-1 text-lg" : "min-w-14 px-2 py-1.5 text-2xl";
  if (s <= 0) return <p role="status" className={cn("font-heading text-lg font-extrabold text-amber-300", className)}>الحلقة نازلة دلوقتي… 🎬</p>;
  return (
    <div role="timer" aria-label={`فاضل ${shown.map(([n, l]) => `${n} ${l}`).join(" و")}`} className={cn("flex items-end justify-center gap-1.5", className)} dir="rtl">
      {shown.map(([n, l], i) => (
        <span key={l} className="flex flex-col items-center gap-1">
          <span className={cn("rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-center font-heading font-extrabold tabular-nums leading-none text-[#3A2400] shadow-[0_4px_0_#B45309]",
            box, i === shown.length - 1 && "animate-pulse")}>{n.toLocaleString("ar-EG", { minimumIntegerDigits: 2 })}</span>
          <span className="text-[11px] font-bold opacity-90">{l}</span>
        </span>
      ))}
    </div>
  );
}
