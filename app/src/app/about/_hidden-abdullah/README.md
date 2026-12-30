# صفحة عبد الله: مخفية مؤقتًا (بطلب م. أحمد، 2026-12-30)

الفولدر ده اسمه بيبدأ بـ `_` فـ Next.js ما بيعملش منه أي صفحة، والصور مش في `public/` فما بتنزلش على الموقع. مفيش حاجة اتمسحت.

للرجوع:
1. `abdullah/` يرجع `src/app/about/abdullah/`.
2. `photos/*` ترجع `public/about/`.
3. `team-page.tsx` (نسخة «من نحن» بالاتنين) تحل مكان `src/app/about/page.tsx`، أو يتاخد منها اللي محتاجينه.
4. `src/lib/seo.ts`: `/about/abdullah/` في `INDEXED_PAGES`، واسمه في `founder` وسؤال «من يقف وراء المنصة؟». ومعاه `public/llms.txt` ووصف `about/ahmad/layout.tsx` والاختبارات (`e2e/seo.spec.ts` و`decisions.spec.ts`).
