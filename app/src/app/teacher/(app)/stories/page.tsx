"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { session } from "@/lib/api";
import { StoriesManage } from "@/components/stories/stories-manage";
import { StoriesView } from "@/components/stories/stories-view";

// الإدارة للمطوّر بس (والخلفية بترفض غيره)، و«معاينة» أو فتح حلقة بيعرض القصص زي أي مستخدم
function Inner() {
  const q = useSearchParams();
  return session.user()?.role === "superadmin" && !q.get("view") && !q.get("e") ? <StoriesManage /> : <StoriesView />;
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
