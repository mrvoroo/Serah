import type { ReactNode } from "react";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { PRIVATE_META } from "@/lib/seo";

export const metadata = { ...PRIVATE_META, title: "لوحة المطوّر | المُنْتَهَى" };
export default function AdminLayout({ children }: { children: ReactNode }) { return <div className="contents" data-clarity-mask="true"><TeacherShell roles={["superadmin"]}>{children}</TeacherShell></div>; }
