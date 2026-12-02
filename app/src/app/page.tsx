import Link from "next/link";
import { Welcome } from "./welcome";
import { FEATURES, HOME_LD, SITE_DESC, jsonLd, pageMeta } from "@/lib/seo";

// الرئيسية = شاشة دخول الطفل (welcome.tsx)، وتحتها تعريف قصير مكتوب بالمنصة يقرؤه جوجل وأدوات الذكاء الاصطناعي
export const metadata = pageMeta({
  path: "/",
  title: "المُنْتَهَى | Muntaha — رحلة مع الأنبياء والقرآن الكريم للأطفال",
  description: SITE_DESC,
});

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(HOME_LD) }} />
      <Welcome />
      <section aria-labelledby="what-is" className="relative mx-auto w-full max-w-2xl px-4 pb-16 text-center">
        <h2 id="what-is" className="font-heading text-2xl font-extrabold">ما هي منصة المُنْتَهَى؟</h2>
        <p className="mt-3 leading-8 text-muted-foreground">{SITE_DESC}</p>
        <ul className="mt-5 grid gap-3 text-start sm:grid-cols-2">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-3xl border bg-card/80 p-4">
              <h3 className="font-heading text-base font-extrabold">{f.title}</h3>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">{f.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm text-muted-foreground">
          <Link href="/about/" className="font-bold underline underline-offset-4 hover:text-foreground">من نحن والأسئلة الشائعة</Link>
          {" · "}
          <Link href="/privacy/" className="font-bold underline underline-offset-4 hover:text-foreground">الخصوصية وحماية بيانات الأطفال</Link>
        </p>
      </section>
    </>
  );
}
