import type { Metadata } from "next";

// كل ما يخص محركات البحث وأدوات الذكاء الاصطناعي في مكان واحد: الصفحات العامة، والوصف، والبيانات المنظمة (JSON-LD)
// تنبيه: أي نص هنا لازم يكون حقيقيًا عن المنصة — لا وعود ولا أرقام غير صحيحة
export const SITE = "https://imuntaha.com";
export const BRAND_NAME = "المُنْتَهَى | Muntaha";
export const OG_IMAGE = { url: SITE + "/brand/og.jpg", width: 1200, height: 630, alt: "شعار المُنْتَهَى — رحلة مع الأنبياء والقرآن الكريم للأطفال" };

// وصف مختصر يُقتبس كما هو (الرئيسية وJSON-LD وllms.txt)
export const SITE_DESC = "المُنْتَهَى منصة تعليمية إسلامية عربية للأطفال: رحلة تفاعلية مع قصص الأنبياء، والقرآن الكريم، والصلاة والأذكار، ومحاضرات مسجلة ومباشرة تديرها المعلمات، مع متابعة لأولياء الأمور.";

// الصفحات العامة الوحيدة: هنا فقط يعمل Google Analytics، ومنها فقط يُبنى sitemap.xml
// (صفحات الدخول عامة لكنها noindex، فلا تدخل الخريطة)
export const INDEXED_PAGES = ["/", "/about/", "/about/ahmad/", "/about/abdullah/", "/privacy/"] as const;
export const PUBLIC_PATHS: readonly string[] = [...INDEXED_PAGES, "/teacher/login/", "/parent/login/"];

export function isPublicPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const p = pathname.endsWith("/") ? pathname : pathname + "/";
  return PUBLIC_PATHS.includes(p);
}

// بيانات صفحة عامة: عنوان ووصف وcanonical ومعاينة الرابط
export function pageMeta({ path, title, description, index = true }: { path: string; title: string; description: string; index?: boolean }): Metadata {
  return {
    title, description,
    alternates: { canonical: path },
    robots: index ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: { type: "website", url: SITE + path, siteName: BRAND_NAME, locale: "ar_EG", title, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

// صفحات الحسابات (الطفل والمعلمة وولي الأمر والمطوّر): لا فهرسة ولا تتبّع روابط
export const PRIVATE_META: Metadata = { robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } } };

// JSON-LD آمن داخل <script>: نستبدل < حتى لا يُغلق الوسم من داخل النص
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const ORG_ID = SITE + "/#organization";
const SITE_ID = SITE + "/#website";

export const ORGANIZATION = {
  "@type": "EducationalOrganization",
  "@id": ORG_ID,
  name: "المُنْتَهَى",
  alternateName: ["Muntaha", "Al-Muntaha", "المنتهى", "منصة المنتهى"],
  url: SITE + "/",
  logo: { "@type": "ImageObject", url: SITE + "/brand/logo-512.png", width: 512, height: 512 },
  image: OG_IMAGE.url,
  description: SITE_DESC,
  inLanguage: "ar",
  knowsLanguage: "ar",
  audience: { "@type": "EducationalAudience", educationalRole: "student", audienceType: "أطفال" },
  knowsAbout: ["قصص الأنبياء", "السيرة النبوية", "القرآن الكريم", "الصلاة", "أذكار الصباح والمساء", "الأدعية", "الأحاديث النبوية", "أسماء الله الحسنى"],
  founder: [
    { "@type": "Person", name: "أحمد أشرف", url: SITE + "/about/ahmad/" },
    { "@type": "Person", name: "عبد الله", url: SITE + "/about/abdullah/" },
  ],
};

export const WEBSITE = {
  "@type": "WebSite",
  "@id": SITE_ID,
  name: BRAND_NAME,
  alternateName: ["المنتهى", "Muntaha", "Al-Muntaha"],
  url: SITE + "/",
  description: SITE_DESC,
  inLanguage: "ar",
  publisher: { "@id": ORG_ID },
};

// الرئيسية: المنظمة + الموقع + الصفحة
export const HOME_LD = {
  "@context": "https://schema.org",
  "@graph": [ORGANIZATION, WEBSITE, { "@type": "WebPage", "@id": SITE + "/#webpage", url: SITE + "/", name: BRAND_NAME, description: SITE_DESC, inLanguage: "ar", isPartOf: { "@id": SITE_ID }, about: { "@id": ORG_ID } }],
};

// ما تقدمه المنصة فعلًا (مأخوذ من أقسام حساب الطفل وولي الأمر والمعلمة) — يُعرض في «من نحن» ويُلخَّص في llms.txt
export const FEATURES: { title: string; text: string }[] = [
  { title: "رحلة الأنبياء", text: "رحلة تفاعلية مع قصص الأنبياء عليهم السلام، لكل نبي صفحة فيها نبذة عنه ورموز مضيئة من قصته." },
  { title: "القرآن الكريم", text: "قراءة السور من صفحات المصحف مع الاستماع للتلاوة، وحديقة جزء عمّ للحفظ، وتسجيل الطفل لتلاوته." },
  { title: "الصلاة والأذكار", text: "جدول الصلوات بمواقيتها، وأذكار الصباح والمساء، وأدعية اليوم والليلة، وأحاديث نحفظها، وأسماء الله الحسنى." },
  { title: "محاضرات المعلمات", text: "محاضرات مسجلة ترفعها المعلمات، ومحاضرة مباشرة (عند تفعيلها) يحضرها أطفال الفصل." },
  { title: "اختبارات وواجبات ونجوم", text: "اختبارات وواجبات من المعلمة، ونجوم وشهادات وتحديات للفصل تشجّع الطفل على الاستمرار، ولوحة لأعماله الصالحة وألعاب تعليمية." },
  { title: "متابعة أولياء الأمور", text: "ولي الأمر يرى نجوم أطفاله ومحاضراتهم واختباراتهم وواجباتهم وصلواتهم من حسابه." },
];

// أسئلة شائعة بإجابات صحيحة عن المنصة كما هي اليوم (تُعرض في «من نحن» وتُوصف بـ FAQPage)
export const FAQ: { q: string; a: string }[] = [
  { q: "ما هي منصة المُنْتَهَى؟", a: SITE_DESC },
  { q: "لمن صُممت المنصة؟", a: "للأطفال المسجلين في فصول تديرها معلمات، ولأولياء أمورهم الذين يتابعونهم، وللمعلمات اللاتي يدرن الفصول والمحاضرات." },
  { q: "كيف يدخل الطفل إلى المنصة؟", a: "يكتب كود الفصل الذي تعطيه له المعلمة، ثم يختار اسمه ويكتب رمزه السري المكوّن من أربعة أرقام." },
  { q: "كيف يحصل الطفل أو ولي الأمر على حساب؟", a: "حسابات الأطفال تنشئها المعلمات بإذن أولياء الأمور، وولي الأمر ينشئ حسابه بكود تعطيه له معلمة فصل طفله يصلح لمرة واحدة ولمدة ١٤ يومًا." },
  { q: "ماذا يتعلّم الطفل في المُنْتَهَى؟", a: "قصص الأنبياء، والقرآن الكريم قراءةً واستماعًا وحفظًا لجزء عمّ، ومواقيت الصلاة، وأذكار الصباح والمساء، والأدعية، والأحاديث، وأسماء الله الحسنى، إلى جانب محاضرات المعلمات واختباراتها وواجباتها." },
  { q: "هل في المنصة إعلانات؟ وهل تُشارك بيانات الأطفال؟", a: "لا إعلانات في المنصة، ولا تُباع أو تُشارك بيانات الأطفال مع أي جهة. التفاصيل الكاملة في صفحة الخصوصية." },
  { q: "من يقف وراء المنصة؟", a: "أسسها صديقان: م. أحمد أشرف (خريج نظم المعلومات) وعبد الله (طالب أمن سيبراني ومبرمج)، ونحرص على مراجعة المحتوى الديني شرعيًا." },
];

export const FAQ_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  inLanguage: "ar",
  mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};
