# Google Analytics و Search Console — خطوات صاحب المنصة

كل اللي في الكود جاهز. الخطوات دي بتعملها إنت بحسابك (محدش بيدخل حسابك غيرك).

## ١) Google Analytics 4

1. افتح https://analytics.google.com → **Admin** (الترس تحت) → **Create → Property**.
2. الاسم: `المنتهى`، المنطقة الزمنية والعملة بتوعك → Next → اختار نوع النشاط → Create.
3. اختار **Web** → الرابط `https://imuntaha.com` → الاسم `imuntaha.com` → **Create stream**.
4. انسخ **Measurement ID** (شكله `G-XXXXXXXXXX`).
5. في نفس صفحة الـ stream → **Enhanced measurement** → الترس:
   - **Page views → Show advanced settings** → شيل علامة **Page changes based on browser history events** (إحنا بنبعت زيارات الصفحات العامة بنفسنا، وده بيمنع أي إرسال وقت الانتقال لصفحات الحسابات).
   - اقفل **Form interactions**.
   - Save.
6. **Admin → Data collection and modification → Data collection**: سيب **Google signals** مقفولة.
7. **Admin → Data collection and modification → Data retention**: خليها **2 months**.
8. حط الرقم في GitHub: المستودع → **Settings → Secrets and variables → Actions → Variables → New repository variable**
   - Name: `GA_ID` — Value: `G-XXXXXXXXXX`
   (أو ابعتهولي وأنا أحطه.)

> ملحوظة: شروط Google Analytics فيها بنود للمواقع الموجهة للأطفال (COPPA). إحنا مشغّلينه على الصفحات العامة بس ومن غير أي بيانات حسابات، بس راجع الشروط بنفسك قبل التفعيل.

## ٢) Google Search Console (الأسهل: سجل DNS في Cloudflare)

1. افتح https://search.google.com/search-console → **Add property** → اختار **Domain** → اكتب `imuntaha.com` → Continue.
2. هيظهر لك سطر شكله `google-site-verification=xxxxxxxx` → انسخه.
3. افتح Cloudflare → الدومين `imuntaha.com` → **DNS → Records → Add record**:
   - Type: `TXT` — Name: `@` — Content: السطر اللي نسخته كامل — TTL: Auto → **Save**.
4. ارجع لـ Search Console → **Verify** (لو قال لسه، استنى شوية ودوس تاني؛ ممكن ياخد من دقايق لساعات).

بديل (لو مش عايز تلمس DNS): Add property → **URL prefix** → `https://imuntaha.com/` → **HTML tag** → انسخ قيمة `content="..."` بس، وحطها في GitHub Variables باسم `GSC_VERIFICATION`، وبعد النشر دوس Verify.

## ٣) بعد ما الفرع يتنشر (بعد موافقتك)

1. Search Console → **Sitemaps** → اكتب `sitemap.xml` → **Submit**.
2. **URL inspection** → الصق `https://imuntaha.com/` → **Request indexing**. وكرر لـ `https://imuntaha.com/about/`.
3. اتأكد إن الملفات دي بتفتح:
   - https://imuntaha.com/robots.txt
   - https://imuntaha.com/sitemap.xml
   - https://imuntaha.com/llms.txt
4. اختبار البيانات المنظمة: https://search.google.com/test/rich-results → الصق `https://imuntaha.com/about/`.
5. GA: افتح الموقع من موبايلك وبص على **Reports → Realtime** — لازم تشوف زيارة للرئيسية، ولما تدخل حساب طفل مفيش ولا حدث.

## إيه اللي اتعمل في الكود

- GA4 بيتحمّل على الصفحات العامة بس (الرئيسية، من نحن، صفحتي الفريق، الخصوصية، صفحتي دخول المعلمة وولي الأمر)، وبيتقفل تمامًا (`ga-disable`) جوه أي حساب. مفيش user_id ولا أسماء ولا أحداث مخصصة، والرابط بيتبعت من غير `?` أو `#`. الكود في `app/src/components/analytics.tsx`.
- عنوان ووصف وcanonical وOpen Graph لكل صفحة عامة (`app/src/lib/seo.ts`)، و`noindex` لصفحتي الدخول وكل صفحات الحسابات.
- `robots.txt` و`sitemap.xml` بيتولدوا وقت البناء (`app/src/app/robots.ts` و`sitemap.ts`).
- JSON-LD: EducationalOrganization وWebSite في الرئيسية، FAQPage في «من نحن»، ProfilePage لكل واحد في الفريق.
- `llms.txt` في جذر الموقع (`app/public/llms.txt`) بيلخّص المنصة وصفحاتها العامة لأدوات الذكاء الاصطناعي.
- نص «ما هي المنصة» تحت شاشة الدخول في الرئيسية، و«ماذا تقدّم المنصة» و«أسئلة شائعة» في «من نحن».
- صفحة الخصوصية فيها قسم جديد عن Google Analytics.
