import type { ReactNode } from "react";
import { PRIVATE_META } from "@/lib/seo";

// تحويلة رفع التسجيلات للمعلمات: لا فهرسة
export const metadata = PRIVATE_META;

export default function Layout({ children }: { children: ReactNode }) { return children; }
