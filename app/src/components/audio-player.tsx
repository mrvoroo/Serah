"use client";
import { useEffect, useRef } from "react";
import { Loader2, Play, RotateCw } from "lucide-react";
import { useAudioSource } from "@/hooks/use-media-key";
import { readyElement } from "@/lib/audio-load";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

// مشغّل التسجيلات في القوايم (المحاضرات، التلاوات، الرسائل الصوتية، الأذكار، صفحة النبي):
// ما بيحمّلش حاجة قبل الضغط، وبعد الضغط بيحمّل التسجيل كامل ويتأكد منه، وبعدها بس يبدأ يشتغل
export function AudioPlayer({ id, className }: { id: string; className?: string }) {
  const a = useAudioSource(id);
  const el = useRef<HTMLAudioElement>(null);
  const asked = useRef(false);
  const start = async () => { asked.current = true; await a.load(); };
  // اتحمّل بعد ما ضغط تشغيل: نجهّز المشغّل ونبدأ
  useEffect(() => {
    const x = el.current;
    if (a.phase !== "ready" || !x || !asked.current) return;
    asked.current = false;
    void readyElement(x).then(() => x.play().catch(() => { /* آيفون: محتاج لمسة تانية على زرار التشغيل */ }));
  }, [a.phase, a.url]);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {a.phase === "ready" ? (
        <audio ref={el} data-testid="audio" controls preload="auto" src={a.url} className="w-full" />
      ) : a.phase === "loading" ? (
        <div role="status" data-testid="audio-loading" className="flex flex-col gap-2 rounded-2xl bg-secondary/60 p-3 text-sm font-bold">
          <span className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> جاري تحميل التسجيل… {a.pct.toLocaleString("ar-EG")}٪</span>
          <Progress value={a.pct} />
        </div>
      ) : (
        <button type="button" data-testid="audio-start" onClick={() => void start()}
          className="flex h-12 items-center gap-3 rounded-2xl bg-secondary/60 px-3 font-bold transition active:scale-[0.98]">
          <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">{a.phase === "error" ? <RotateCw className="size-4" /> : <Play className="size-4 translate-x-px fill-current" />}</span>
          {a.phase === "error" ? "حاول تاني" : "تشغيل التسجيل"}
        </button>
      )}
      {a.phase === "error" && <p role="alert" className="text-sm font-bold text-destructive">{a.error}</p>}
    </div>
  );
}
