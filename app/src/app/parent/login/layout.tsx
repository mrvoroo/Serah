import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

// صفحة دخول عامة: يمكن زيارتها، لكنها لا تُفهرس (index:false) ولا تدخل sitemap
export const metadata = pageMeta({ path: "/parent/login/", title: "دخول أولياء الأمور | المُنْتَهَى", description: "دخول أولياء الأمور لمتابعة أطفالهم في منصة المُنْتَهَى، أو إنشاء حساب بكود من معلمة الفصل.", index: false });

export default function Layout({ children }: { children: ReactNode }) {
  // Clarity: الصفحة كلها مخفية النصوص والحقول
  return <div className="contents" data-clarity-mask="true">{children}</div>;
}
