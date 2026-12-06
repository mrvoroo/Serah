import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

// صفحة دخول عامة: يمكن زيارتها، لكنها لا تُفهرس (index:false) ولا تدخل sitemap
export const metadata = pageMeta({ path: "/teacher/login/", title: "دخول المعلمة | المُنْتَهَى", description: "دخول المعلمات إلى لوحة إدارة الفصول والمحاضرات في منصة المُنْتَهَى.", index: false });

export default function Layout({ children }: { children: ReactNode }) {
  // Clarity: الصفحة كلها مخفية النصوص والحقول
  return <div className="contents" data-clarity-mask="true">{children}</div>;
}
