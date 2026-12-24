"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadAudio, loadedAudio } from "@/lib/audio-load";

// حالة تسجيل صوتي: ما بيتحمّلش غير لما المستخدم يدوس تشغيل، وبعدها بيتحمّل كامل ويتأكد قبل ما يشتغل
export type AudioState = { phase: "idle" | "loading" | "ready" | "error"; pct: number; url?: string; duration: number; error: string };

export function useAudioSource(id: string) {
  const first = (): AudioState => { const l = id ? loadedAudio(id) : undefined; return l ? { phase: "ready", pct: 100, url: l.url, duration: l.duration, error: "" } : { phase: "idle", pct: 0, duration: 0, error: "" }; };
  const [st, setSt] = useState<{ id: string; s: AudioState }>(() => ({ id, s: first() }));
  const s = st.id === id ? st.s : first();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = useCallback(async () => {
    if (!id) return null;
    const set = (x: AudioState) => { if (alive.current) setSt({ id, s: x }); };
    set({ phase: "loading", pct: 0, duration: 0, error: "" });
    try {
      const l = await loadAudio(id, (pct) => set({ phase: "loading", pct, duration: 0, error: "" }));
      set({ phase: "ready", pct: 100, url: l.url, duration: l.duration, error: "" });
      return l;
    } catch (e) {
      set({ phase: "error", pct: 0, duration: 0, error: (e as Error).message || "تعذّر تحميل التسجيل" });
      return null;
    }
  }, [id]);
  return { ...s, load };
}
