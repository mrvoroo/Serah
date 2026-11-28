import { registerMocks, type Mock, type SandboxDb } from "@/lib/tour/sandbox";
import type { Lecture } from "@/lib/api";
import type { ExtraZikr } from "@/lib/salah-extras";
import { STATIONS } from "@/components/journey/stations";
import { isProphet } from "@/lib/prophets";
import { fail, list, nowIso, sid, today } from "./common";
import { workMocks, workSeed } from "./teacher-work";

// محاكاة صفحات الأدمن: الفصول، المعلمات، المراجعة والنشر، إطلاق الأذكار، محتوى الصلاة، إدارة الرحلة والسجل
type ClassRow = { class_id: string; name: string; join_code: string; teacher_id: string; teacher: string; teachers: string[]; kids: number; lectures: number; published: number };
type Staff = { user_id: string; role: string; name: string; class_id: string; class_name: string; active: boolean; last_login_at: string; telegram: boolean };
type Rel = { zikr_id: string; classes: string[]; note: string; file_id: string; file_kind: ""; file_name: string; released_at: string };

const adminSeed = (): SandboxDb => ({
  ...workSeed(),
  classesList: [
    { class_id: "C-sb", name: "فصل التجربة", join_code: "4827", teacher_id: "T-sb", teacher: "أ. معلمة تجريبية", teachers: ["أ. معلمة تجريبية"], kids: 3, lectures: 2, published: 1 },
    { class_id: "C-sb2", name: "فصل البراعم (تجريبي)", join_code: "5931", teacher_id: "", teacher: "", teachers: [], kids: 0, lectures: 0, published: 0 },
  ] as ClassRow[],
  staffList: [{ user_id: "T-sb", role: "teacher", name: "معلمة تجريبية", class_id: "C-sb", class_name: "فصل التجربة", active: true, last_login_at: nowIso(), telegram: false }] as Staff[],
  lectures: [
    { lecture_id: "L-sb-2", class_id: "C-sb", title: "مسودة تجريبية: قصة سيدنا يونس عليه السلام", date: today(), audio_file_id: "", duration_sec: 600, status: "draft", images: [], prophet_id: "yunus", notes: "", imageItems: [] },
    { lecture_id: "L-sb-1", class_id: "C-sb", title: "محاضرة تجريبية: قصة سيدنا نوح عليه السلام", date: today(), audio_file_id: "", duration_sec: 900, status: "published", images: [], prophet_id: "noah", notes: "", imageItems: [] },
  ] as Lecture[],
  quizzes: [{ quiz_id: "Z-sb-1", title: "اختبار تجريبي: سيدنا نوح عليه السلام", status: "draft", prophet_id: "noah", lecture_id: "", created_at: nowIso(), count: 1, questions: [{ question_id: "Q-sb", text: "بأمر مين بنى سيدنا نوح عليه السلام السفينة؟", options: ["بأمر الله تعالى", "بأمر قومه"], image_file_id: "", correct: 0 }] }],
  rel: [] as Rel[],
  extras: { videos: {}, azkar: [] as ExtraZikr[] },
  prophets: STATIONS.filter(isProphet).map((s) => ({ prophet_id: s.id, name: s.label.replace(/^سيدنا /, ""), title: s.title, tag: s.tag, text: s.text, symbol: s.symbol ?? "", symbol_name: s.symbolName ?? "", visible: true, items: 0, pending: 0 })),
});

const adminMocks: Record<string, Mock> = {
  ...workMocks,
  classes: (_p, db) => list<ClassRow>(db, "classesList"),
  createClass: (p, db) => {
    const name = String(p.name ?? "").trim(); if (!name) return fail("اكتبي اسم الفصل");
    const c: ClassRow = { class_id: sid("C"), name, join_code: String(p.join_code || Math.floor(1000 + Math.random() * 9000)), teacher_id: String(p.teacher_id ?? ""), teacher: "", teachers: [], kids: 0, lectures: 0, published: 0 };
    list<ClassRow>(db, "classesList").push(c); return { class_id: c.class_id, join_code: c.join_code };
  },
  updateClass: (p, db) => { const c = list<ClassRow>(db, "classesList").find((x) => x.class_id === p.class_id); if (!c) return fail("الفصل غير موجود"); Object.assign(c, { name: p.name ?? c.name, join_code: p.join_code ?? c.join_code, teacher_id: p.teacher_id ?? c.teacher_id }); return true; },
  deleteClass: (p, db) => { const a = list<ClassRow>(db, "classesList"); const i = a.findIndex((x) => x.class_id === p.class_id); if (i >= 0) a.splice(i, 1); return true; },
  staff: (_p, db) => list<Staff>(db, "staffList"),
  addTeacher: (p, db) => {
    const name = String(p.name ?? "").trim(); if (!name) return fail("اكتبي اسم المعلمة");
    if (!/^\d{6,}$/.test(String(p.pin ?? ""))) return fail("الرمز ٦ أرقام على الأقل");
    const c = list<ClassRow>(db, "classesList").find((x) => x.class_id === p.class_id);
    const u: Staff = { user_id: sid("T"), role: String(p.role || "teacher"), name, class_id: String(p.class_id ?? ""), class_name: c?.name ?? "", active: true, last_login_at: "", telegram: false };
    list<Staff>(db, "staffList").push(u); return { user_id: u.user_id };
  },
  updateTeacher: (p, db) => { const u = list<Staff>(db, "staffList").find((x) => x.user_id === p.user_id); if (!u) return fail("الحساب غير موجود"); Object.assign(u, Object.fromEntries(Object.entries(p).filter(([k]) => ["name", "role", "class_id", "active"].includes(k)))); return true; },
  deleteTeacher: (p, db) => { const a = list<Staff>(db, "staffList"); const i = a.findIndex((x) => x.user_id === p.user_id); if (i >= 0) a.splice(i, 1); return true; },
  setLectureStatus: (p, db) => { const l = list<Lecture>(db, "lectures").find((x) => x.lecture_id === p.lecture_id); if (!l) return fail("المحاضرة غير موجودة"); l.status = p.status === "published" ? "published" : "draft"; return true; },
  setQuizStatus: (p, db) => { const q = list<{ quiz_id: string; status: string }>(db, "quizzes").find((x) => x.quiz_id === p.quiz_id); if (!q) return fail("الاختبار غير موجود"); q.status = p.status === "published" ? "published" : "draft"; return true; },
  azkarReleases: (_p, db) => list<Rel>(db, "rel"),
  saveAzkarRelease: (p, db) => {
    const a = list<Rel>(db, "rel"); let r = a.find((x) => x.zikr_id === p.zikr_id);
    if (!r) { r = { zikr_id: String(p.zikr_id), classes: [], note: "", file_id: "", file_kind: "", file_name: "", released_at: today() }; a.push(r); }
    if (Array.isArray(p.classes)) r.classes = p.classes as string[];
    if (typeof p.note === "string") r.note = p.note;
    return { zikr_id: r.zikr_id, classes: r.classes };
  },
  salahExtras: (_p, db) => db.extras,
  saveSalahVideo: (p, db) => { const v = (db.extras as { videos: Record<string, string> }).videos; if (p.url) v[String(p.key)] = String(p.url); else delete v[String(p.key)]; return true; },
  saveExtraZikr: (p, db) => {
    const az = (db.extras as { azkar: ExtraZikr[] }).azkar;
    if (!String(p.text ?? "").trim() || !String(p.ref ?? "").trim()) return fail("اكتبي الذكر ومرجعه");
    const old = az.find((x) => x.zikr_id === p.zikr_id);
    const row = { text: String(p.text), count: Number(p.count) || 1, ref: String(p.ref), virtue: String(p.virtue ?? ""), grade: String(p.grade ?? "صحيح"), visible: !!p.visible };
    if (old) Object.assign(old, row); else az.push({ zikr_id: sid("X"), approved: false, ...row });
    return true;
  },
  setExtraZikrVisible: () => true, approveExtraZikr: () => true, deleteExtraZikr: () => true, reorderExtraAzkar: () => true,
  journeyAdmin: (_p, db) => db.prophets,
  setProphetsVisible: (p, db) => {
    const rows = db.prophets as { prophet_id: string; visible: boolean }[];
    rows.forEach((r) => { if (p.all || (p.ids as string[] | undefined)?.includes(r.prophet_id)) r.visible = !!p.visible; });
    return true;
  },
  auditLog: () => [{ at: nowIso(), user_id: "T-sb", name: "معلمة تجريبية", role: "teacher", action: "addStudent", target_id: "S-sb-1", details_json: "{}", imp_name: "" }],
};

for (const id of ["a-classes", "a-team", "a-review", "a-release", "a-prayer", "a-journey"]) registerMocks(id, adminSeed, adminMocks);
