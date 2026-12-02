"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isPublicPath } from "@/lib/seo";

// Google Analytics 4 على الصفحات العامة فقط (الرئيسية، من نحن، الفريق، الخصوصية، صفحتا الدخول)
// - الرقم يأتي وقت البناء من NEXT_PUBLIC_GA_ID؛ بدونه لا يُحمَّل أي شيء
// - داخل حسابات الأطفال والمعلمات وأولياء الأمور والمطوّر: GA معطّل تمامًا (ga-disable) ولا يُرسل أي حدث
// - لا user_id ولا أسماء ولا أحداث مخصصة، ولا إشارات جوجل أو تخصيص إعلانات، والرابط يُرسل بدون ?query أو #hash
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
const VALID = /^G-[A-Z0-9]{4,16}$/.test(GA_ID);
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } & Record<string, unknown>;

export function Analytics() {
  const pathname = usePathname();
  const pub = isPublicPath(pathname);
  useEffect(() => {
    if (!VALID) return;
    const w = window as unknown as GtagWindow;
    // يُقرأ عند كل حدث: يوقف الإرسال فور دخول أي صفحة خاصة، ويعيده عند الرجوع لصفحة عامة
    w[`ga-disable-${GA_ID}`] = !pub;
    if (!pub) return;
    if (!w.gtag) {
      w.dataLayer = w.dataLayer || [];
      // gtag الرسمي يعتمد على كائن arguments نفسه (وليس مصفوفة)
      // eslint-disable-next-line prefer-rest-params
      w.gtag = function gtag() { w.dataLayer!.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
      document.head.appendChild(s);
    }
    const path = BASE + (pathname!.endsWith("/") ? pathname! : pathname + "/");
    w.gtag("event", "page_view", { page_location: location.origin + path, page_path: path, page_title: document.title });
  }, [pub, pathname]);
  return null;
}
