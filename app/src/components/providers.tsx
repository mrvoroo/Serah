"use client";
import { ThemeProvider } from "next-themes";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TierProvider } from "@/lib/tier";
import { SmoothScroll } from "@/components/smooth-scroll";
import { ViewAsBanner } from "@/components/view-as-banner";
import { UpdateBanner } from "@/components/update-banner";
import { listenForNotifySounds } from "@/lib/notify-sounds";
import "@/lib/tour/mocks";
import { listenInstall } from "@/lib/install";
import { TourProvider } from "@/components/tour/tour-provider";

// حدث التثبيت بيطلع مرة واحدة عند التحميل، فنمسكه قبل أي صفحة
listenInstall();

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => {});
    }
  }, []);
  // نغمة الإشعار لما يصل والتطبيق مفتوح
  useEffect(() => listenForNotifySounds(), []);
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange storageKey="serah-theme">
      <TierProvider>
        <ViewAsBanner />
        <TourProvider><SmoothScroll>{children}</SmoothScroll></TourProvider>
        <UpdateBanner />
        <Toaster position="top-center" dir="rtl" richColors />
      </TierProvider>
    </ThemeProvider>
  );
}
