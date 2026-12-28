"use client";
import { useEffect } from "react";
import type { User } from "@/lib/api";
import { isGirl } from "@/lib/kid-text";
import { syncPush } from "@/lib/push";

// يحافظ على إشعارات الجهاز من أي شاشة (مش صفحة الصلاة بس): مع فتح المنصة، ومع الرجوع لها من الخلفية
// (التطبيق على الآيفون بيرجع من غير تحميل جديد)
export function useKeepPush(user: User | null) {
  const id = user?.user_id;
  useEffect(() => {
    if (!id) return;
    const sync = () => { if (document.visibilityState === "visible") void syncPush(isGirl()); };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [id]);
}
