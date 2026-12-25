import type { Icon3DName } from "@/components/icon3d";
import type { Role } from "@/lib/api";
import { SECTIONS, canSee } from "@/lib/teacher-sections";

// أقسام الرئيسية لكل نوع حساب، وترتيبها. الترتيب المكتوب هنا هو الأصلي، والمطوّر يغيّره لكل نوع من «ترتيب الأقسام»
export type Tile = { href: string; label: string; icon: Icon3DName; tone: string };
const LEARN_TONE = "from-[#0EA5E9] to-[#4338CA]";
const STORY_TONE = "from-[#F59E0B] to-[#7C2D12]";

export const KID_TILES: Tile[] = [
  { href: "/kid/learn/", label: "تعلّم المنصة", icon: "cap", tone: LEARN_TONE },
  { href: "/kid/stories/", label: "القصص", icon: "books", tone: STORY_TONE },
  { href: "/kid/journey/", label: "رحلة الأنبياء", icon: "rocket", tone: "from-[#7B5CFF] to-[#4B2FD1]" },
  { href: "/kid/live/", label: "المحاضرة المباشرة", icon: "mic", tone: "from-[#E5484D] to-[#B4237A]" },
  { href: "/kid/lectures/", label: "المحاضرات", icon: "headphone", tone: "from-[#2FB5A3] to-[#167A6E]" },
  { href: "/kid/stars/", label: "لوحة النجوم", icon: "trophy", tone: "from-[#FFB020] to-[#E07A00]" },
  { href: "/kid/quran/", label: "القرآن الكريم", icon: "open-book", tone: "from-[#1FA37F] to-[#0E6B52]" },
  { href: "/kid/prayer/", label: "جدول الصلوات", icon: "mosque", tone: "from-[#1E8C72] to-[#0B4A3E]" },
  { href: "/kid/azkar/", label: "أذكار الصباح والمساء", icon: "sun", tone: "from-[#F59E0B] to-[#C2410C]" },
  { href: "/kid/duas/", label: "أدعية اليوم والليلة", icon: "moon", tone: "from-[#6366F1] to-[#312E81]" },
  { href: "/kid/hadith/", label: "أحاديث نحفظها", icon: "books", tone: "from-[#0EA5E9] to-[#1E40AF]" },
  { href: "/kid/garden/", label: "حديقة جزء عمّ", icon: "sparkles", tone: "from-[#22C55E] to-[#166534]" },
  { href: "/kid/recite/", label: "سجّل تلاوتك", icon: "mic", tone: "from-[#14B8A6] to-[#0F766E]" },
  { href: "/kid/challenges/", label: "تحديات الفصل", icon: "trophy", tone: "from-[#F97316] to-[#9A3412]" },
  { href: "/kid/deeds/", label: "أعمالي الصالحة", icon: "gift", tone: "from-[#F43F5E] to-[#9F1239]" },
  { href: "/kid/certificates/", label: "شهاداتي", icon: "medal1", tone: "from-[#EAB308] to-[#A16207]" },
  { href: "/kid/games/", label: "الألعاب", icon: "game", tone: "from-[#EC4899] to-[#7C3AED]" },
  { href: "/kid/names/", label: "أسماء الله الحسنى", icon: "sparkles", tone: "from-[#3A2A8F] to-[#120A30]" },
];
export const PARENT_TILES: Tile[] = [
  { href: "/parent/learn/", label: "تعلّم المنصة", icon: "cap", tone: LEARN_TONE },
  { href: "/parent/stories/", label: "القصص", icon: "books", tone: STORY_TONE },
  { href: "/parent/prayer/", label: "جدول صلاتي", icon: "mosque", tone: "from-[#1E8C72] to-[#0B4A3E]" },
  { href: "/parent/azkar/", label: "أذكار الصباح والمساء", icon: "sun", tone: "from-[#F59E0B] to-[#C2410C]" },
  { href: "/parent/quran/", label: "القرآن الكريم", icon: "open-book", tone: "from-[#1FA37F] to-[#0E6B52]" },
  { href: "/kid/journey/", label: "رحلة الأنبياء", icon: "rocket", tone: "from-[#7B5CFF] to-[#4B2FD1]" },
  { href: "/kid/names/", label: "أسماء الله الحسنى", icon: "sparkles", tone: "from-[#3A2A8F] to-[#120A30]" },
];
// رئيسية المعلمة: «تعلّم المنصة» والأقسام الثلاثة
export const TEACHER_CARDS = [
  { id: "learn", href: "/teacher/learn/", title: "تعلّم المنصة", hint: "فيديوهات تشرح كل حاجة خطوة بخطوة", icon: "cap" as Icon3DName, tone: LEARN_TONE },
  { id: "stories", href: "/teacher/stories/", title: "القصص", hint: "حكايات وأفلام المنتهى لكل العيلة", icon: "books" as Icon3DName, tone: STORY_TONE },
  ...SECTIONS.map(({ id, href, title, hint, icon, tone }) => ({ id: id as string, href, title, hint, icon, tone })),
];

export type OrderRole = Exclude<Role, "superadmin">;
export type RoleOrders = Record<string, string[]>; // المجموعة ← الترتيب
export type OrderGroup = { id: string; title: string; items: { id: string; label: string; icon: Icon3DName }[] };

// المجموعات اللي ينفع تترتب عند كل نوع حساب
export function orderGroups(role: OrderRole): OrderGroup[] {
  const tiles = (t: Tile[]) => [{ id: "home", title: "أقسام الرئيسية", items: t.map((x) => ({ id: x.href, label: x.label, icon: x.icon })) }];
  if (role === "student") return tiles(KID_TILES);
  if (role === "parent") return tiles(PARENT_TILES);
  return [
    { id: "home", title: "أقسام الرئيسية", items: TEACHER_CARDS.map((c) => ({ id: c.href, label: c.title, icon: c.icon })) },
    ...SECTIONS.map((s) => ({ id: s.id as string, title: `جوه «${s.title}»`, items: s.items.filter((it) => canSee(it, role)).map((it) => ({ id: it.href, label: it.label, icon: it.icon })) })),
  ];
}

// الترتيب المحفوظ فوق الأصلي: أي قسم جديد مش متذكر فيه ييجي في الآخر
export function sortBy<T>(items: T[], key: (x: T) => string, own?: string[] | null): T[] {
  if (!own?.length) return items;
  const at = (x: T) => { const i = own.indexOf(key(x)); return i < 0 ? own.length : i; };
  return [...items].sort((a, b) => at(a) - at(b));
}
