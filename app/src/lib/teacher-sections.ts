import type { Icon3DName } from "@/components/icon3d";
import type { Role } from "@/lib/api";

// شاشة المعلمة بـ ٣ أقسام بدل القائمة الطويلة: كل قسم كارت كبير في الرئيسية، ويفتح شاشة فيها مربعات (كل مربع وظيفة واحدة).
// المكان الوحيد اللي بيتحدد فيه مين يشوف إيه (min = أقل رتبة تشوف المربع؛ المعلمة العادية ما بتشوفش مربعات الأدمن خالص)
export type SectionId = "lessons" | "kids" | "worship";
export type SectionItem = { href: string; label: string; hint: string; icon: Icon3DName; min?: Role; live?: boolean };
export type Section = { id: SectionId; href: string; title: string; short: string; hint: string; icon: Icon3DName; tone: string; items: SectionItem[] };

export const SECTIONS: Section[] = [
  {
    id: "lessons", href: "/teacher/s/lessons/", title: "المحاضرات والدروس", short: "المحاضرات", icon: "mic",
    hint: "المحاضرة المباشرة، والتسجيلات، والاختبارات والواجبات", tone: "from-[#7B5CFF] to-[#4B2FD0]",
    items: [
      { href: "/teacher/live/", label: "المحاضرة المباشرة", hint: "ابدئي محاضرة بضغطة واحدة", icon: "mic", live: true },
      { href: "/teacher/lectures/", label: "المحاضرات المسجلة", hint: "المسودات والمراجعة والنشر", icon: "headphone" },
      { href: "/teacher/upload/", label: "رفع تسجيل", hint: "ارفعي محاضرة مسجلة من جهازك", icon: "package" },
      { href: "/teacher/quizzes/", label: "الاختبارات", hint: "اختبارات قصيرة للأطفال", icon: "clipboard" },
      { href: "/teacher/homework/", label: "الواجبات", hint: "واجبات ومتابعة التسليم", icon: "memo" },
      { href: "/kid/journey/", label: "رحلة الأنبياء", hint: "شوفي الرحلة زي الطفل بالظبط", icon: "rocket" },
      { href: "/teacher/journey/", label: "إدارة الرحلة", hint: "إظهار وترتيب الأنبياء", icon: "gear", min: "admin" },
      { href: "/teacher/stories/", label: "القصص", hint: "إدارة المسلسلات والحلقات والمواعيد والإعلانات", icon: "books", min: "superadmin" },
      { href: "/teacher/learn-manage/", label: "إدارة فيديوهات الشرح", hint: "إضافة فيديوهات وأقسام، والرد على التعليقات", icon: "gear", min: "superadmin" },
    ],
  },
  {
    id: "kids", href: "/teacher/s/kids/", title: "الأطفال والفصول", short: "الأطفال", icon: "students",
    hint: "الطلاب، والحفظ، والتلاوات، والتحديات", tone: "from-[#FF8A5C] to-[#E5484D]",
    items: [
      { href: "/teacher/students/", label: "الطلاب", hint: "إضافة طفل، وأولياء الأمور، والنجوم", icon: "students" },
      { href: "/teacher/hifz/", label: "حفظ الطلاب", hint: "متابعة حفظ القرآن", icon: "books" },
      { href: "/teacher/recitations/", label: "تلاوات الأطفال", hint: "اسمعي تلاوات الأطفال وتسميع الأحاديث وقيّميها", icon: "speech" },
      { href: "/teacher/challenges/", label: "تحديات المواسم", hint: "تحديات رمضان والمواسم", icon: "trophy" },
      { href: "/teacher/stars/", label: "مصادر النجوم", hint: "كل طفل خد نجومه منين بالظبط", icon: "glowing-star" },
      { href: "/teacher/suggestions/", label: "الاقتراحات", hint: "أفكار الأطفال، والرد عليها", icon: "bulb" },
      { href: "/teacher/send-message/", label: "رسالة أو إعلان", hint: "رسالة، أو إعلان يظهر على الشاشة كلها بفيديو أو تصويت", icon: "speech", min: "admin" },
      { href: "/teacher/news/", label: "لوحة الإعلانات", hint: "كل الإعلانات الشغالة وفيديوهاتها", icon: "bell" },
      { href: "/teacher/chats/", label: "المحادثات", hint: "رسايل الأطفال والمعلمات والرد عليها", icon: "bell", min: "admin" },
      { href: "/teacher/classes/", label: "الفصول", hint: "إضافة فصل وتعيين معلمته", icon: "cap", min: "admin" },
      { href: "/teacher/team/", label: "المعلمات", hint: "إضافة معلمة وصلاحياتها", icon: "key", min: "admin" },
      { href: "/teacher/audit/", label: "سجل العمليات", hint: "مين عمل إيه وإمتى", icon: "chart", min: "admin" },
    ],
  },
  {
    id: "worship", href: "/teacher/s/worship/", title: "العبادات والمحتوى", short: "العبادات", icon: "mosque",
    hint: "القرآن، والصلاة، والأذكار، ومحتوى الأطفال", tone: "from-[#2FB67C] to-[#127A5A]",
    items: [
      { href: "/teacher/quran/", label: "القرآن الكريم", hint: "اقرئي واسمعي", icon: "open-book" },
      { href: "/teacher/prayer/", label: "جدول الصلوات", hint: "مواقيت الصلاة وتنبيهاتها", icon: "kaaba" },
      { href: "/teacher/kids-prayer/", label: "صلاة الأطفال", hint: "مين صلّى النهارده والأسبوع، ونجوم التحفيز", icon: "mosque" },
      { href: "/teacher/azkar/", label: "أذكار الصباح والمساء", hint: "أذكارك اليومية", icon: "sun" },
      { href: "/teacher/names/", label: "الأسماء الحسنى", hint: "أسماء الله الحسنى ومعانيها", icon: "star" },
      { href: "/teacher/prayer-content/", label: "محتوى الصلاة", hint: "فيديوهات وأذكار إضافية للأطفال", icon: "mosque", min: "admin" },
      { href: "/teacher/azkar-release/", label: "أذكار الأطفال", hint: "افتحي أذكار جديدة لكل فصل", icon: "beads", min: "admin" },
      { href: "/teacher/duas-release/", label: "أدعية الأطفال", hint: "افتحي أدعية جديدة لكل فصل", icon: "moon", min: "admin" },
      { href: "/teacher/hadith-release/", label: "أحاديث الأطفال", hint: "افتحي أحاديث جديدة لكل فصل", icon: "gem", min: "admin" },
    ],
  },
];

const RANK: Record<Role, number> = { parent: -1, student: 0, teacher: 1, admin: 2, superadmin: 3 };
export const canSee = (it: { min?: Role }, role?: Role) => !it.min || (!!role && RANK[role] >= RANK[it.min]);
export const visibleItems = (s: Section, role: Role | undefined, liveReady: boolean) => s.items.filter((it) => canSee(it, role) && (!it.live || liveReady));

const norm = (p: string) => (p.endsWith("/") ? p : p + "/");
// القسم والمربع اللي الصفحة الحالية تبعهم (للشريط اللي فوق ومسار «الرئيسية ← القسم ← الصفحة»)
export function locate(path: string): { section?: Section; item?: SectionItem } {
  const p = norm(path);
  for (const s of SECTIONS) {
    if (p === s.href) return { section: s };
    // أطول تطابق: «محتوى الصلاة» ما يتلخبطش مع «جدول الصلوات»
    const item = s.items.filter((it) => p.startsWith(it.href)).sort((a, b) => b.href.length - a.href.length)[0];
    if (item) return { section: s, item };
  }
  return {};
}
export const sectionOfHref = (href: string) => locate(href).section?.id;
