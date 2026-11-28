"use client";
import { FlaskConical, LogOut } from "lucide-react";
import { useSandbox } from "@/lib/tour/sandbox";
import { useTour } from "./tour-provider";

// شريط ثابت طول ما وضع التجربة شغال: البيانات وهمية وهتتمسح
export function SandboxBanner() {
  const sb = useSandbox();
  const tour = useTour();
  if (!sb) return null;
  return (
    <div role="status" data-testid="sandbox-banner" className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-gold px-3 py-1.5 text-sm font-extrabold text-[#3D2600] shadow-soft">
      <FlaskConical className="size-4 shrink-0" />
      <span className="truncate">وضع التجربة — البيانات دي وهمية وهتتمسح</span>
      <button type="button" onClick={() => tour?.stop()} className="ms-2 flex shrink-0 items-center gap-1 rounded-full bg-[#3D2600]/10 px-2.5 py-0.5 hover:bg-[#3D2600]/20"><LogOut className="size-3.5" /> خروج</button>
    </div>
  );
}
