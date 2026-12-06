import type { ReactNode } from "react";
import { SITE, jsonLd, pageMeta } from "@/lib/seo";

const DESC = "م. أحمد أشرف، أحد مؤسسي منصة المُنْتَهَى للأطفال: خريج نظم المعلومات من جامعة الملك سعود بالرياض، متخصص في بناء الأنظمة وOdoo وOracle SCM.";
export const metadata = pageMeta({ path: "/about/ahmad/", title: "م. أحمد أشرف — من فريق المُنْتَهَى", description: DESC });

const LD = {
  "@context": "https://schema.org", "@type": "ProfilePage", url: SITE + "/about/ahmad/", inLanguage: "ar",
  mainEntity: {
    "@type": "Person", name: "أحمد أشرف", description: DESC, image: SITE + "/about/ahmad.jpg",
    alumniOf: { "@type": "CollegeOrUniversity", name: "جامعة الملك سعود" },
    knowsAbout: ["نظم المعلومات", "Odoo", "Oracle SCM", "البرمجة"],
    worksFor: { "@id": SITE + "/#organization" },
  },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(LD) }} />{children}</>;
}
