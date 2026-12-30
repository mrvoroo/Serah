import type { ReactNode } from "react";
import { SITE, jsonLd, pageMeta } from "@/lib/seo";

const DESC = "عبد الله، أحد مؤسسي منصة المُنْتَهَى للأطفال: طالب أمن سيبراني ومبرمج مهتم بالذكاء الاصطناعي، ودوره أن تبقى المنصة آمنة وبيانات الأطفال محمية.";
export const metadata = pageMeta({ path: "/about/abdullah/", title: "عبد الله — من فريق المُنْتَهَى", description: DESC });

const LD = {
  "@context": "https://schema.org", "@type": "ProfilePage", url: SITE + "/about/abdullah/", inLanguage: "ar",
  mainEntity: {
    "@type": "Person", name: "عبد الله", description: DESC, image: SITE + "/about/abdullah.jpg",
    knowsAbout: ["الأمن السيبراني", "البرمجة", "الذكاء الاصطناعي"],
    worksFor: { "@id": SITE + "/#organization" },
  },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(LD) }} />{children}</>;
}
