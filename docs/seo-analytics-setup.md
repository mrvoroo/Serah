# Google Analytics و Clarity و Search Console — خطوات صاحب المنصة

> الأرقام متحطوطة خلاص في `.github/workflows/pages.yml`: GA4 = `G-XZ4Q1YKCE5` و Clarity = `zorli3g149`. لتغييرها: عدّل الملف أو اعمل متغير GitHub بنفس الاسم (`GA_ID` / `CLARITY_ID`) وهو يغلب.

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

## ١-ب) Microsoft Clarity

1. افتح https://clarity.microsoft.com → سجّل دخول بحساب مايكروسوفت أو جوجل → **+ New project**.
2. الاسم: `المنتهى` — Website URL: `https://imuntaha.com` → **Add new project**.
3. لما يسألك عن طريقة التركيب اختار **Install manually** (ما تختارش ربط جوجل أناليتكس أو أي إضافة) — مش محتاج تنسخ الكود، احنا حاطينه.
4. خد الـ **Project ID**: من **Settings → Overview** (حروف وأرقام زي `abcd1234ef`، وهو نفس آخر جزء في رابط `clarity.ms/tag/...`).
5. **Settings → Masking**: ممكن تسيبه **Relaxed** (بتشوف نصوص الصفحات العامة). كل حقول الإدخال وشاشات الدخول (كود الفصل، أسماء الأطفال، الأسماء والرموز السرية) عليها `data-clarity-mask="true"` من الكود، ودي بتفضل مخفية حتى في Relaxed.
6. **Settings → Setup**: سيب **Cookies** على الوضع الافتراضي، وما تفعّلش ربطه بـ Google Analytics.
7. حطه في GitHub Variables (نفس مكان GA): Name: `CLARITY_ID` — Value: الـ Project ID.

> لو أي متغير فاضي (GA_ID أو CLARITY_ID) الأداة دي مش هتتحمل خالص ومفيش أي خطأ.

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

- GA4 و Clarity بيتحمّلوا على الصفحات العامة بس (الرئيسية، من نحن، صفحتي الفريق، الخصوصية، صفحتي دخول المعلمة وولي الأمر)، وبيتقفلوا تمامًا جوه أي حساب (`ga-disable` لـ GA و `stop` لـ Clarity)، وشاشات الدخول وكل الحسابات عليها `data-clarity-mask`. مفيش user_id ولا أسماء ولا أحداث مخصصة، والرابط بيتبعت من غير `?` أو `#`. الكود في `app/src/components/analytics.tsx`.
- عنوان ووصف وcanonical وOpen Graph لكل صفحة عامة (`app/src/lib/seo.ts`)، و`noindex` لصفحتي الدخول وكل صفحات الحسابات.
- `robots.txt` و`sitemap.xml` بيتولدوا وقت البناء (`app/src/app/robots.ts` و`sitemap.ts`).
- JSON-LD: EducationalOrganization وWebSite في الرئيسية، FAQPage في «من نحن»، ProfilePage لكل واحد في الفريق.
- `llms.txt` في جذر الموقع (`app/public/llms.txt`) بيلخّص المنصة وصفحاتها العامة لأدوات الذكاء الاصطناعي.
- نص «ما هي المنصة» تحت شاشة الدخول في الرئيسية، و«ماذا تقدّم المنصة» و«أسئلة شائعة» في «من نحن».
- صفحة الخصوصية فيها قسم جديد عن Google Analytics.
