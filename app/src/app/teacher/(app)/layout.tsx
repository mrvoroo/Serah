import type { ReactNode } from "react";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { PRIVATE_META } from "@/lib/seo";
// لوحة المعلمة: لا فهرسة
export const metadata = PRIVATE_META;
export default function TeacherLayout({ children }: { children: ReactNode }) { return <TeacherShell>{children}</TeacherShell>; }
