import { registerMocks, type Mock, type SandboxDb } from "@/lib/tour/sandbox";
import { session } from "@/lib/api";
import type { Deed } from "@/lib/eight";
import { list, nowIso, sid, today } from "./common";

// محاكاة صفحات ولي الأمر: ابن تجريبي بنجومه وملخصه الأسبوعي، ولوحة الأعمال الصالحة، والشهادات
const KID = { user_id: "S-sb-1", name: "ابن تجريبي", avatar: "🦁", gender: "m" as const, class_name: "فصل التجربة" };
const dayNum = () => Number(today().replace(/-/g, ""));
const parentSeed = (): SandboxDb => ({ deeds: [] as Deed[] });

const parentMocks: Record<string, Mock> = {
  parentKids: () => [KID],
  parentKid: () => ({
    kid: KID, points: 46, rank: 2, total: 12,
    lectures: { published: 4, attended: 3, recent: [{ title: "قصة سيدنا نوح عليه السلام (تجريبي)", date: today(), attended: true }] },
    quizzes: [{ title: "اختبار تجريبي: سيدنا نوح عليه السلام", score: 4, total: 5, stars: 16, at: nowIso() }],
    homework: [{ title: "واجب تجريبي: ارسم السفينة", due: today(), status: "done" }],
    prayers: { [today()]: ["fajr", "dhuhr", "asr"] }, azkar14: 9,
    achievements: [{ key: "su-sb", kind: "surah", title: "سورة الإخلاص", stars: 10, at: nowIso() }],
  }),
  parentDigest: () => ({ name: KID.name, gender: KID.gender, prayers: 24, prayers_total: 35, azkar: 9, duas: 3, homework: 2, stars: 46, recitations: 1, deeds: 4, achievements: ["سورة الإخلاص"] }),
  parentDeeds: (_p, db) => list<Deed>(db, "deeds"),
  addDeed: (p, db) => {
    const mine = list<Deed>(db, "deeds");
    const stars = mine.filter((d) => d.day === dayNum()).length < 3 ? 1 : 0;
    const u = session.user();
    const d: Deed = { deed_id: sid("D"), deed: String(p.deed), note: String(p.note ?? ""), day: dayNum(), stars, at: nowIso(), by: u?.name ?? "", by_gender: u?.gender === "f" ? "f" : "m", mine: true };
    mine.unshift(d); return { deed_id: d.deed_id, stars };
  },
  deleteDeed: (p, db) => { const a = list<Deed>(db, "deeds"); const i = a.findIndex((x) => x.deed_id === p.deed_id); if (i >= 0) a.splice(i, 1); return true; },
  certificates: () => ({ kid: { name: KID.name, gender: KID.gender, class_name: KID.class_name }, teacher: "أ. معلمة تجريبية", items: [{ id: "SB-0001", kind: "surah", title: "سورة الإخلاص", at: nowIso() }] }),
};

for (const id of ["p-kid", "p-deeds", "p-certs"]) registerMocks(id, parentSeed, parentMocks);
