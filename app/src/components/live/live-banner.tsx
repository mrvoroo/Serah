"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mic, Radio, School } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useHydrated } from "@/hooks/use-hydrated";
import { session } from "@/lib/api";
import { nextSlot, type LiveState } from "@/lib/live";
import { g } from "@/lib/kid-text";

// المحاضرة المباشرة تظهر في القوائم فقط لما سيرفرها يكون جاهز (المطوّر يشوفها دايمًا عشان يجهّزها)
export function useLiveReady() {
  const { data } = useApi<LiveState>("liveState");
  // الدور من التخزين المحلي بعد التحميل فقط (وإلا قائمة السيرفر تختلف عن المتصفح وتطلع رسالة hydration)
  const hydrated = useHydrated();
  return !!data?.ready || (hydrated && session.user()?.role === "superadmin");
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

// في الصفحة الرئيسية: الطفل يشوف شريط لما المحاضرة شغالة.
// المعلمة تشوف كارت واضح لما فيه محاضرة شغالة أو مجدولة في الـ ١٢ ساعة الجاية: اسمها والفصل والميعاد، وزرار واحد يدخلها المحاضرة
export function LiveBanner({ teacher }: { teacher: boolean }) {
  const { data } = useApi<LiveState>("liveState");
  const [now] = useState(() => Date.now());
  if (!data?.ready) return null;
  if (!teacher) {
    if (!data.live) return null;
    return (
      <Link href="/kid/live/" className="flex items-center gap-3 rounded-[24px] bg-gradient-to-l from-[#E5484D] to-[#B4237A] p-4 font-bold text-white shadow-soft transition active:scale-[0.98]">
        <Radio className="size-6 shrink-0 animate-pulse" /><span className="min-w-0 flex-1">المحاضرة شغالة الآن! {g("ادخل", "ادخلي")} بسرعة</span><ArrowLeft className="size-5" />
      </Link>
    );
  }
  const soon = !data.live ? nextSlot(data.slots, new Date(now)) : null;
  const due = soon && (soon.running || soon.start.getTime() - now < 12 * 3600000) ? soon : null;
  if (!data.live && !due) return null;
  const when = due ? (due.running ? "ميعادها دلوقتي" : `${sameDay(due.start, new Date(now)) ? "النهارده" : "بكرة"} الساعة ${due.start.toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })}`) : "";
  return (
    <section data-testid="live-home-card" className="relative overflow-hidden rounded-[28px] bg-gradient-to-l from-[#E5484D] to-[#B4237A] p-5 text-white shadow-soft">
      <p className="flex items-center gap-2 text-sm font-bold text-white/90">
        <Radio className="size-4 animate-pulse" /> {data.live ? "محاضرة شغالة دلوقتي" : `محاضرة مجدولة · ${when}`}
        {data.class_name ? <><span aria-hidden>·</span><School className="size-4" /> {data.class_name}</> : null}
      </p>
      <h2 className="mt-1 font-heading text-2xl font-extrabold leading-tight">{data.live ? data.live.title : due!.slot.title}</h2>
      {data.live?.teacher && <p className="text-sm text-white/85">بدأتها {data.live.teacher}</p>}
      <Link href="/teacher/live/?go=1" className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white text-lg font-extrabold text-[#B4237A] shadow-soft transition active:scale-[0.98] sm:w-auto sm:px-8">
        <Mic className="size-6" /> {data.live ? "ادخلي المحاضرة" : "ابدئي المحاضرة الآن"}
      </Link>
    </section>
  );
}
