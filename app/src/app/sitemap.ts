import type { MetadataRoute } from "next";
import { INDEXED_PAGES, SITE } from "@/lib/seo";

// موقع ثابت (output: export): لازم force-static حتى يُكتب sitemap.xml وقت البناء
export const dynamic = "force-static";

// الصفحات العامة القابلة للفهرسة فقط — لا صفحات دخول ولا حسابات
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return INDEXED_PAGES.map((p) => ({
    url: SITE + p,
    lastModified: now,
    changeFrequency: p === "/" ? "weekly" : "monthly",
    priority: p === "/" ? 1 : p === "/about/" ? 0.8 : 0.5,
  }));
}
