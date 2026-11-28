"use client";
import { api, session } from "@/lib/api";
import type { TourProgress } from "./types";

// تقدّم رحلة التعلّم: على السيرفر (يكمل من جهاز تاني)، ونسخة في الجهاز لو السيرفر مش متاح
const localKey = () => `serah_tour:${session.user()?.user_id ?? ""}`;
function readLocal(): TourProgress | null { try { const r = localStorage.getItem(localKey()); return r ? JSON.parse(r) : null; } catch { return null; } }

export async function loadProgress(): Promise<TourProgress | null> {
  try {
    const r = await api<{ progress: TourProgress | null }>("tourGet");
    const loc = readLocal(), srv = r?.progress ?? null;
    // الأحدث يكسب: نسخة الجهاز ممكن تكون أحدث لو الحفظ اتقطع (تحميل كامل أو نت ضعيف) — نرفعها
    if (loc && (!srv || (loc.updated_at ?? 0) > (srv.updated_at ?? 0))) { void api("tourSave", { progress: loc }).catch(() => {}); return loc; }
    if (srv) { try { localStorage.setItem(localKey(), JSON.stringify(srv)); } catch { /* */ } }
    return srv;
  } catch { return readLocal(); }
}

export async function saveProgress(p0: TourProgress) {
  const p = { ...p0, updated_at: Date.now() };
  try { localStorage.setItem(localKey(), JSON.stringify(p)); } catch { /* */ }
  try { await api("tourSave", { progress: p }); } catch { /* يتزامن في المرة الجاية */ }
}
