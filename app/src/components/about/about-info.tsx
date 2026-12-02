import { FAQ, FAQ_LD, FEATURES, jsonLd } from "@/lib/seo";

// «من نحن»: ماذا تقدّم المنصة + أسئلة شائعة (نص حقيقي يقتبسه جوجل وأدوات الذكاء الاصطناعي، ومعه FAQPage)
export function AboutInfo() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(FAQ_LD) }} />
      <section aria-labelledby="offers" className="w-full">
        <h2 id="offers" className="text-center font-heading text-3xl font-extrabold">ماذا تقدّم المنصة؟</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-[28px] border border-white/15 bg-white/[0.06] p-5 backdrop-blur-md">
              <h3 className="font-heading text-xl font-extrabold text-[#FFC24D]">{f.title}</h3>
              <p className="mt-2 leading-8 text-white/85">{f.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="faq" className="w-full">
        <h2 id="faq" className="text-center font-heading text-3xl font-extrabold">أسئلة شائعة</h2>
        <div className="mt-6 flex flex-col gap-3">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group rounded-[24px] border border-white/15 bg-white/[0.06] p-5 backdrop-blur-md">
              <summary className="cursor-pointer list-none font-heading text-lg font-extrabold marker:hidden group-open:text-[#FFC24D]">{q}</summary>
              <p className="mt-3 leading-8 text-white/85">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
