import { registerMocks, type Mock, type SandboxDb } from "@/lib/tour/sandbox";
import { fail, list, nowIso, pin4, sampleKids, sid, type SbKid } from "./common";

// محاكاة صفحة الطلاب (إضافة، تعديل، رمز، حذف، كود ولي الأمر، الإنجازات) — نفس أشكال رجوع الخلفية
type Ach = { key: string; kind: string; title: string; stars: number; at: string };
type Link = { parent_id: string; name: string; gender: string; linked_at: string };

export const studentSeed = (): SandboxDb => ({ kids: sampleKids(), code: "4827", ach: {} as Record<string, Ach[]>, links: {} as Record<string, Link[]>, codes: {} as Record<string, string> });
const kids = (db: SandboxDb) => list<SbKid>(db, "kids");
const kid = (db: SandboxDb, id: unknown) => kids(db).find((k) => k.user_id === id);

export const studentMocks: Record<string, Mock> = {
  students: (_p, db) => kids(db),
  classCode: (_p, db) => ({ code: String(db.code) }),
  setClassCode: (p, db) => {
    const code = String(p.code ?? "").toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9]{3,12}$/.test(code)) return fail("الكود من 3 إلى 12 حرفًا إنجليزيًا أو أرقام");
    db.code = code; return { code };
  },
  classes: () => [{ class_id: "C-sb", name: "فصل التجربة", join_code: "4827", teacher_id: "", teacher: "", teachers: [], kids: 3, lectures: 1, published: 1 }],
  addStudent: (p, db) => {
    const name = String(p.name ?? "").trim().slice(0, 40);
    if (!name) return fail("اكتبي اسم الطفل");
    if (!pin4(p.pin)) return fail("الرمز السري 4 أرقام");
    const k: SbKid = { user_id: sid("S"), name, avatar: String(p.avatar || "🌟"), gender: p.gender === "f" ? "f" : "m", points: 0, created_at: nowIso() };
    kids(db).push(k); return { user_id: k.user_id };
  },
  updateStudent: (p, db) => {
    const k = kid(db, p.user_id); if (!k) return fail("الطالب غير موجود");
    if (p.name) k.name = String(p.name).trim().slice(0, 40);
    if (p.avatar) k.avatar = String(p.avatar);
    if (p.gender) k.gender = p.gender === "f" ? "f" : "m";
    return true;
  },
  setStudentPin: (p, db) => (!kid(db, p.user_id) ? fail("الطالب غير موجود") : !pin4(p.pin) ? fail("الرمز السري 4 أرقام") : true),
  removeStudent: (p, db) => { const i = kids(db).findIndex((k) => k.user_id === p.user_id); if (i < 0) return fail("الطالب غير موجود"); kids(db).splice(i, 1); return true; },
  parentCode: (p, db) => {
    const k = kid(db, p.user_id); if (!k) return fail("الطالب غير موجود");
    const code = "SB" + Math.random().toString(36).slice(2, 8).toUpperCase();
    (db.codes as Record<string, string>)[k.user_id] = new Date(Date.now() + 7 * 864e5).toISOString();
    return { code, expires_at: (db.codes as Record<string, string>)[k.user_id], name: k.name };
  },
  parentLinks: (p, db) => ({ parents: (db.links as Record<string, Link[]>)[String(p.user_id)] ?? [], code_expires_at: (db.codes as Record<string, string>)[String(p.user_id)] ?? "" }),
  unlinkParent: (p, db) => {
    const l = (db.links as Record<string, Link[]>)[String(p.user_id)] ?? [];
    const i = l.findIndex((x) => x.parent_id === p.parent_id); if (i < 0) return fail("ولي الأمر غير مربوط بهذا الطفل");
    l.splice(i, 1); return true;
  },
  kidAchievements: (p, db) => (db.ach as Record<string, Ach[]>)[String(p.user_id)] ?? [],
  kidAchievement: (p, db) => {
    const kind = String(p.kind ?? ""), title = String(p.title ?? "").trim();
    if (kind !== "hadith" && kind !== "surah") return fail("نوع الإنجاز غير معروف");
    if (title.length < 2) return fail(kind === "surah" ? "اكتبي اسم السورة أو الجزء" : "اكتبي الحديث أو عنوانه");
    const all = db.ach as Record<string, Ach[]>, mine = (all[String(p.user_id)] ??= []);
    if (mine.some((a) => a.kind === kind && a.title === title)) return fail("مسجّل قبل كده لهذا الطفل");
    const stars = kind === "surah" ? 10 : 2;
    mine.unshift({ key: sid(kind === "surah" ? "su" : "hd"), kind, title, stars, at: nowIso() });
    const k = kid(db, p.user_id); if (k) k.points += stars;
    return { stars };
  },
  deleteKidAchievement: (p, db) => {
    for (const arr of Object.values(db.ach as Record<string, Ach[]>)) { const i = arr.findIndex((a) => a.key === p.key); if (i >= 0) { arr.splice(i, 1); return true; } }
    return fail("الإنجاز غير موجود");
  },
};

registerMocks("t-students", studentSeed, studentMocks);
registerMocks("t-parents", studentSeed, studentMocks);
