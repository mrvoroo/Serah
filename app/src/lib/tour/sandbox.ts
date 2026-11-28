"use client";
import { useEffect, useState } from "react";

// وضع التجربة لرحلة التعلّم: كل طلبات api() تروح لبيانات وهمية في الجهاز، ولا يخرج أي طلب كتابة للسيرفر.
// البيانات في sessionStorage (تعيش مع التنقل والتحديث وتتمسح بقفل التاب)، ومفاتيح localStorage ترجع كما كانت عند الخروج.

export type SandboxDb = Record<string, unknown>;
export type Mock = (p: Record<string, unknown>, db: SandboxDb) => unknown;
type Reg = { seed: () => SandboxDb; mocks: Record<string, Mock> };
export type SandboxState = { stageId: string; pages: string[] };

const SB = "serah_tour_sb", SNAP = "serah_tour_snap";
// قراءات آمنة تروح للسيرفر الحقيقي حتى في التجربة (محتوى عام لا يخص الفصل)
const ALLOW = new Set(["config", "journey", "prophet", "ping", "quran", "pushConfig", "tourGet", "tourSave", "tourTg", "liveState", "notices"]);
const KEEP = (k: string) => k === "serah_token" || k === "serah_user" || k.startsWith("serah_tour") || k === "serah_media_key";

const registry = new Map<string, Reg>();
export function registerMocks(stageId: string, seed: () => SandboxDb, mocks: Record<string, Mock>) { registry.set(stageId, { seed, mocks }); }

function ss() { try { return window.sessionStorage; } catch { return null; } }
function ls() { try { return window.localStorage; } catch { return null; } }
function read(): (SandboxState & { db: SandboxDb }) | null {
  try { const raw = ss()?.getItem(SB); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function write(v: (SandboxState & { db: SandboxDb }) | null) {
  try { if (v) ss()?.setItem(SB, JSON.stringify(v)); else ss()?.removeItem(SB); } catch { /* تخزين غير متاح */ }
}
const emit = (name: string, detail?: unknown) => { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch { /* لا شيء */ } };
export const tourSignal = (key: string) => emit("serah-tour-signal", key);

export function sandboxActive(): SandboxState | null {
  if (typeof window === "undefined") return null;
  const v = read();
  return v ? { stageId: v.stageId, pages: v.pages } : null;
}

export function startSandbox(stageId: string, pages: string[]) {
  if (typeof window === "undefined") return;
  const store = ls();
  if (!ss()?.getItem(SNAP) && store) {
    const snap: Record<string, string> = {};
    for (let i = 0; i < store.length; i++) { const k = store.key(i)!; if (k.startsWith("serah_") && !KEEP(k)) snap[k] = store.getItem(k) ?? ""; }
    try { ss()?.setItem(SNAP, JSON.stringify(snap)); } catch { /* لا شيء */ }
  }
  const reg = registry.get(stageId);
  write({ stageId, pages, db: reg ? reg.seed() : {} });
  emit("serah-sandbox");
}

export function endSandbox() {
  if (typeof window === "undefined") return;
  const had = !!read();
  write(null);
  const store = ls();
  try {
    const raw = ss()?.getItem(SNAP);
    if (raw && store) {
      const snap = JSON.parse(raw) as Record<string, string>;
      const now: string[] = [];
      for (let i = 0; i < store.length; i++) now.push(store.key(i)!);
      now.filter((k) => k.startsWith("serah_") && !KEEP(k) && !(k in snap)).forEach((k) => store.removeItem(k));
      Object.entries(snap).forEach(([k, v]) => store.setItem(k, v));
    }
    ss()?.removeItem(SNAP);
  } catch { /* لا شيء */ }
  if (had) emit("serah-sandbox");
}

// يرجّع { handled, value } للأكشن المحاكى، و{ pass } لقراءة مسموحة، و{ blocked } لأي شيء آخر
export async function sandboxApi(action: string, params: Record<string, unknown>): Promise<{ kind: "handled"; value: unknown } | { kind: "pass" } | { kind: "blocked" }> {
  const v = read();
  if (!v) return { kind: "pass" };
  const mock = registry.get(v.stageId)?.mocks[action];
  if (mock) {
    const value = mock(params, v.db);
    write(v);
    // إشارة للمشغّل بعد أن تأخذ الصفحة النتيجة
    setTimeout(() => tourSignal("action:" + action), 0);
    await new Promise((r) => setTimeout(r, 120));
    return { kind: "handled", value: value instanceof Error ? value : JSON.parse(JSON.stringify(value ?? null)) };
  }
  if (ALLOW.has(action)) return { kind: "pass" };
  return { kind: "blocked" };
}

export function useSandbox(): SandboxState | null {
  const [s, set] = useState<SandboxState | null>(null);
  useEffect(() => {
    const f = () => set(sandboxActive());
    f();
    window.addEventListener("serah-sandbox", f);
    return () => window.removeEventListener("serah-sandbox", f);
  }, []);
  return s;
}
