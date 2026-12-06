import type { ReactNode } from "react";
import { KidShell } from "@/components/kid/kid-shell";
import { Ambient } from "@/components/ambient";
import { PRIVATE_META } from "@/lib/seo";

// حساب الطفل: لا فهرسة في محركات البحث (والـ robots.txt يمنع الزحف أيضًا)
export const metadata = PRIVATE_META;

export default function KidLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Ambient />
      <div className="contents" data-clarity-mask="true"><KidShell>{children}</KidShell></div>
    </>
  );
}
