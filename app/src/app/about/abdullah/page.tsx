"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useAboutInfo } from "@/lib/about";

const Profile = dynamic(() => import("@/components/about/abdullah-profile"), { ssr: false });

export default function Page() {
  const info = useAboutInfo();
  if (info?.abdullah) return <Profile />;
  return (
    <main dir="rtl" className="grid min-h-svh place-items-center bg-[#0B0620] p-6 text-center text-white">
      {!info ? <Loader2 className="size-10 animate-spin" aria-label="جاري التحميل" /> : (
        <div className="flex flex-col items-center gap-5"><h1 className="font-heading text-2xl font-extrabold">الصفحة دي مش متاحة دلوقتي</h1>
          <Link href="/about/" className="rounded-full bg-gradient-to-l from-[#FFC24D] to-[#FF8FCB] px-8 py-3 font-heading text-lg font-extrabold text-[#2A1300]">من نحن</Link></div>
      )}
    </main>
  );
}
