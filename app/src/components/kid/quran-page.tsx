"use client";
import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { readLink } from "@/lib/surahs";
import { Skeleton } from "@/components/ui/skeleton";

// القارئ يقرأ إعدادات الطفل وآخر موضع من المتصفح، فيُعرض في المتصفح فقط (بدون نسخة مبنية مسبقًا تختلف عنه)
const QuranReader = dynamic(() => import("./quran-reader").then((m) => m.QuranReader), {
  ssr: false,
  loading: () => <div className="grid gap-3"><Skeleton className="h-16 rounded-[28px]" /><Skeleton className="h-48 rounded-[28px]" /><Skeleton className="h-72 rounded-[28px]" /></div>,
});
const Loading = () => <div className="grid gap-3"><Skeleton className="h-16 rounded-[28px]" /><Skeleton className="h-48 rounded-[28px]" /><Skeleton className="h-72 rounded-[28px]" /></div>;
// زرار «راجع مع الشيخ» بيفتح الشاشة على سورة وآية (?surah=&ayah=). الرابط بيتقري من التنقل نفسه، فبيشتغل كمان لو الشاشة كانت مفتوحة
function Inner() {
  const q = useSearchParams();
  const now = readLink(q.get("surah"), q.get("ayah"));
  // القارئ بيشيل الرابط من شريط العنوان بعد ما يطبّقه: نفتكر آخر رابط عشان الشاشة ما تتبنيش من جديد
  const [open, setOpen] = useState(now);
  if (now && (now.surah !== open?.surah || now.ayah !== open?.ayah)) setOpen(now);
  return <QuranReader key={open ? `${open.surah}:${open.ayah}` : "last"} open={open} />;
}
export function QuranPage() { return <Suspense fallback={<Loading />}><Inner /></Suspense>; }
