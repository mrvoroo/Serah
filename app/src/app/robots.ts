import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

// موقع ثابت (output: export): لازم force-static حتى يُكتب robots.txt وقت البناء
export const dynamic = "force-static";

// الصفحات العامة مفتوحة للكل (بما فيها أدوات الذكاء الاصطناعي)، وحسابات الأطفال والمعلمات وأولياء الأمور والمطوّر ممنوعة
// صفحتا الدخول مسموحتان للزحف حتى يقرأ جوجل وسم noindex فيهما فلا يفهرسهما
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/teacher/login/", "/parent/login/"],
      disallow: ["/kid/", "/teacher/", "/parent/", "/admin/", "/upload/", "/upload.html"],
    },
    sitemap: SITE + "/sitemap.xml",
    host: SITE,
  };
}
