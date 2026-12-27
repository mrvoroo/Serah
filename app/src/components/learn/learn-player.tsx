"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Play, RefreshCw } from "lucide-react";
import { driveAudio, loadMediaConfig, mediaKey } from "@/lib/api";
import { frameOf, thumbOf, type LearnVideo } from "@/lib/learn";
import { cn } from "@/lib/utils";
import { FullscreenBox } from "@/components/fullscreen-box";

const subscribe = (fn: () => void) => { window.addEventListener("serah-media", fn); return () => window.removeEventListener("serah-media", fn); };

// صورة الفيديو، ولو مش متاحة (فيديو درايف لسه بيتجهز) تفضل الخلفية الملوّنة
export function Thumb({ v, className }: { v: Pick<LearnVideo, "kind" | "ref" | "rkey">; className?: string }) {
  const src = thumbOf(v);
  const [bad, setBad] = useState("");
  return (
    <span className={cn("block size-full bg-hero", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- صورة الفيديو من يوتيوب أو درايف */}
      {bad !== src && <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(src)} className="size-full object-cover" />}
    </span>
  );
}

// المشغّل: لا يحمّل الفيديو إلا بعد الضغط.
// يوتيوب: بيختار الجودة لوحده حسب النت وحجم المشغّل.
// درايف: الملف الأصلي بجودته الكاملة في مشغّل المتصفح، ولو ما اشتغلش (صيغة أو مفتاح) نرجع لمشغّل درايف لوحدنا.
// ركّبه بـ key={video_id} حتى يبدأ من الأول مع كل فيديو
export function LearnPlayer({ v, className, onPlay }: { v: Pick<LearnVideo, "kind" | "ref" | "rkey" | "title">; className?: string; onPlay?: () => void }) {
  const key = useSyncExternalStore(subscribe, mediaKey, () => "");
  const [go, setGo] = useState(false);
  const [frame, setFrame] = useState(false);
  useEffect(() => { if (v.kind === "drive" && !mediaKey()) void loadMediaConfig(); }, [v.kind]);
  const canNative = v.kind === "drive" && !!key && !v.rkey;
  const native = canNative && !frame;
  return (
    <div className="flex flex-col gap-2">
      <FullscreenBox show={go} className={cn("relative aspect-video w-full overflow-hidden rounded-[24px] border bg-black shadow-soft", className)}>
        {!go ? (
          <button type="button" onClick={() => { setGo(true); onPlay?.(); }} aria-label={`تشغيل ${v.title}`} className="group absolute inset-0">
            <Thumb v={v} />
            <span className="absolute inset-0 grid place-items-center bg-black/25 transition group-hover:bg-black/10">
              <span className="grid size-20 place-items-center rounded-full bg-gold text-[#3A2400] btn-3d transition-transform group-hover:scale-110"><Play className="size-9 fill-current" /></span>
            </span>
          </button>
        ) : native ? (
          <video data-testid="learn-video" src={driveAudio(v.ref, key)} controls autoPlay playsInline controlsList="nodownload" onError={() => setFrame(true)}
            // صيغة صورتها مش مدعومة (صوت من غير صورة): نرجع لمشغّل درايف
            onLoadedMetadata={(e) => { if (!e.currentTarget.videoWidth) setFrame(true); }}
            className="size-full bg-black object-contain" />
        ) : (
          <iframe src={frameOf(v)} title={v.title} referrerPolicy="strict-origin-when-cross-origin"
            // بدون allow-popups: الطفل ما يخرجش من المنصة
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="size-full" />
        )}
      </FullscreenBox>
      {go && canNative && (
        <button type="button" onClick={() => setFrame((f) => !f)} className="flex h-11 w-fit items-center gap-2 rounded-xl px-3 text-sm font-bold text-muted-foreground hover:bg-secondary"><RefreshCw className="size-4" /> الفيديو مش شغال؟ جرّب مشغّل تاني</button>
      )}
    </div>
  );
}
