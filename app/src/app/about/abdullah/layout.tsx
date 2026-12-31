import type { ReactNode } from "react";
import type { Metadata } from "next";

// الصفحة بتظهر وتختفي من شاشة المطوّر، فمش مفهرسة، ومفيش اسم ولا بيانات في الـ HTML نفسه
export const metadata: Metadata = { title: "من نحن | المُنْتَهَى", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: ReactNode }) { return children; }
