"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api, session } from "@/lib/api";
import { sortBy, type RoleOrders } from "@/lib/home-order";

// ترتيب الأقسام لنوع حساب المستخدم: آخر ترتيب محفوظ على الجهاز يظهر فورًا، ويتحدّث من الخلفية مرة مع كل فتح
const KEY = "serah_home_order:";
const EVT = "serah-home-order";
const read = () => { try { return localStorage.getItem(KEY + (session.user()?.role ?? "")) ?? ""; } catch { return ""; } };
const subscribe = (fn: () => void) => { window.addEventListener(EVT, fn); return () => window.removeEventListener(EVT, fn); };
let asked = "";

function parse(raw: string): RoleOrders {
  try { const o = JSON.parse(raw || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch { return {}; }
}

export function useHomeOrder() {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  useEffect(() => {
    const token = session.token(), role = session.user()?.role;
    if (!token || !role || role === "superadmin" || asked === token) return;
    asked = token;
    api<RoleOrders>("homeOrder").then((o) => {
      const next = JSON.stringify(parse(JSON.stringify(o ?? {})));
      if (session.token() !== token || next === (read() || "{}")) return;
      try { localStorage.setItem(KEY + role, next); } catch { /* تخزين غير متاح */ }
      window.dispatchEvent(new Event(EVT));
    }).catch(() => { asked = ""; });
  }, []);
  return useCallback(<T,>(group: string, items: T[], key: (x: T) => string): T[] => {
    const own = parse(raw)[group];
    return sortBy(items, key, Array.isArray(own) ? own : null);
  }, [raw]);
}
