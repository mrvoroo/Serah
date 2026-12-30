"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isPublicPath } from "@/lib/seo";

// أدوات الإحصاء على الصفحات العامة فقط (الرئيسية، من نحن، صفحة المؤسس، الخصوصية، صفحتا الدخول):
//   Google Analytics 4 (NEXT_PUBLIC_GA_ID) و Microsoft Clarity (NEXT_PUBLIC_CLARITY_ID) — الرقمان يأتيان وقت البناء، وبدونهما لا يُحمَّل شيء
// - لا يُحمَّل أي منهما لو أول صفحة يفتحها الزائر صفحة حساب
// - عند الانتقال داخل التطبيق إلى أي حساب: GA معطّل (ga-disable) وتسجيل Clarity متوقف (stop)، ويعودان عند الرجوع لصفحة عامة
// - لا user_id ولا أسماء ولا أحداث مخصصة، ولا إشارات جوجل أو تخصيص إعلانات، والرابط يُرسل بدون ?query أو #hash
// - شاشات الدخول وكل الحسابات عليها data-clarity-mask: Clarity لا يرى نصوصها ولا ما يُكتب فيها حتى لو التقط لحظة انتقال
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
const GA_OK = /^G-[A-Z0-9]{4,16}$/.test(GA_ID);
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID ?? "";
const CLARITY_OK = /^[a-z0-9]{6,20}$/i.test(CLARITY_ID);
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

type Fn = ((...args: unknown[]) => void) & { q?: unknown[] };
type W = Window & { dataLayer?: unknown[]; gtag?: Fn; clarity?: Fn } & Record<string, unknown>;

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

export function Analytics() {
  const pathname = usePathname();
  const pub = isPublicPath(pathname);
  useEffect(() => {
    const w = window as unknown as W;
    if (GA_OK) {
      // يُقرأ عند كل حدث: يوقف الإرسال فور دخول أي صفحة خاصة، ويعيده عند الرجوع لصفحة عامة
      w[`ga-disable-${GA_ID}`] = !pub;
      if (pub) {
        if (!w.gtag) {
          w.dataLayer = w.dataLayer || [];
          // gtag الرسمي يعتمد على كائن arguments نفسه (وليس مصفوفة)
          // eslint-disable-next-line prefer-rest-params
          w.gtag = function gtag() { w.dataLayer!.push(arguments); };
          w.gtag("js", new Date());
          w.gtag("config", GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
          addScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
        }
        const path = BASE + (pathname!.endsWith("/") ? pathname! : pathname + "/");
        w.gtag("event", "page_view", { page_location: location.origin + path, page_path: path, page_title: document.title });
      }
    }
    if (CLARITY_OK) {
      if (pub && !w.clarity) {
        // نفس مقتطف Clarity الرسمي: طابور أوامر حتى يتحمّل السكربت
        const q: Fn = (...args: unknown[]) => { (q.q = q.q || []).push(args); };
        w.clarity = q;
        addScript(`https://www.clarity.ms/tag/${CLARITY_ID}`);
      } else if (w.clarity) {
        w.clarity(pub ? "start" : "stop");
      }
    }
  }, [pub, pathname]);
  return null;
}
