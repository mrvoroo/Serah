"use client";
import type { MouseEvent } from "react";
import { toast } from "sonner";
import { session } from "@/lib/api";
import { sandboxActive } from "@/lib/tour/sandbox";

// أثناء وضع التجربة التنقل مقفول على صفحات المرحلة، علشان البيانات الحقيقية ما تتخلطش بالوهمية
const norm = (p: string) => (p.endsWith("/") ? p : p + "/");
export function tourNavBlocked(href: string) {
  const sb = sandboxActive();
  return !!sb && !sb.pages.some((p) => norm(p) === norm(href));
}
export function guardNav(href: string) {
  return (e: MouseEvent) => {
    if (!tourNavBlocked(href)) return;
    e.preventDefault();
    const u = session.user();
    const female = u?.role === "teacher" || u?.role === "admin" || u?.gender === "f";
    toast.info(female ? "خلّصي التجربة الأول أو اخرجي منها من الشريط اللي فوق" : "خلّص التجربة الأول أو اخرج منها من الشريط اللي فوق");
  };
}
