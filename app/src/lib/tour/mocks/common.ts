import type { SandboxDb } from "@/lib/tour/sandbox";

// أدوات مشتركة لمحاكاة وضع التجربة
export const sid = (p: string) => `${p}-sb-${Math.random().toString(36).slice(2, 8)}`;
export const nowIso = () => new Date().toISOString();
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const list = <T,>(db: SandboxDb, k: string) => (db[k] ??= []) as T[];
export const fail = (msg: string) => new Error(msg);

export type SbKid = { user_id: string; name: string; avatar: string; gender: "m" | "f"; points: number; created_at: string };
// طلاب التجربة: أسماء واضحة إنها وهمية
export const sampleKids = (): SbKid[] => [
  { user_id: "S-sb-1", name: "طالب تجريبي ١", avatar: "🦁", gender: "m", points: 12, created_at: "2026-11-01" },
  { user_id: "S-sb-2", name: "طالبة تجريبية ٢", avatar: "🦋", gender: "f", points: 8, created_at: "2026-11-03" },
  { user_id: "S-sb-3", name: "طالب تجريبي ٣", avatar: "🚀", gender: "m", points: 5, created_at: "2026-11-05" },
];

// تحقق بسيط بنفس رسائل الخلفية
export const pin4 = (v: unknown) => /^\d{4}$/.test(String(v ?? "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))));
