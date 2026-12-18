"use client";
import { session } from "@/lib/api";
import { LearnManage } from "@/components/learn/learn-manage";
import { LearnView } from "@/components/learn/learn-view";

// الإدارة للمطوّر بس (والخلفية بترفض غيره)، وأي معلمة تفتح الرابط تشوف الفيديوهات نفسها
export default function Page() { return session.user()?.role === "superadmin" ? <LearnManage /> : <LearnView />; }
