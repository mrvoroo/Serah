"use client";
import { api, session } from "@/lib/api";
import type { TourProgress } from "./types";

// تقدّم رحلة التعلّم: على السيرفر (يكمل من جهاز تاني)، ونسخة في الجهاز لو السيرفر مش متاح
const localKey = () => `serah_tour:${session.user()?.user_id ?? ""}`;
function readLocal(): TourProgress | null { try { const r = localStorage.getItem(localKey()); return r ? JSON.parse(r) : null; } catch { return null; } }

export async function loadProgress(): Promise<TourProgress | null> {
  try {
    const r = await api<{ progress: TourProgress | null }>("tourGet");
    if (r?.progress) { try { localStorage.setItem(localKey(), JSON.stringify(r.progress)); } catch { /* */ } return r.progress; }
    // السيرفر ما عندوش، لكن الجهاز عنده (اتحفظ قبل ما الخلفية تتحدث): نرفعه
    const loc = readLocal();
    if (loc) void api("tourSave", { progress: loc }).catch(() => {});
    return loc;
  } catch { return readLocal(); }
}

export async function saveProgress(p: TourProgress) {
  try { localStorage.setItem(localKey(), JSON.stringify(p)); } catch { /* */ }
  try { await api("tourSave", { progress: p }); } catch { /* يتزامن في المرة الجاية */ }
}
