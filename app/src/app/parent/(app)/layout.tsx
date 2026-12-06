import type { ReactNode } from "react";
import { ParentShell } from "@/components/parent/parent-shell";
import { Ambient } from "@/components/ambient";
import { PRIVATE_META } from "@/lib/seo";

// حساب ولي الأمر: لا فهرسة
export const metadata = PRIVATE_META;

export default function ParentLayout({ children }: { children: ReactNode }) {
  return (<><Ambient /><div className="contents" data-clarity-mask="true"><ParentShell>{children}</ParentShell></div></>);
}
