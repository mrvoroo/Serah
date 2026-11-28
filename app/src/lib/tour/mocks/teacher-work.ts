import { registerMocks, type Mock, type SandboxDb } from "@/lib/tour/sandbox";
import type { Assignment, Lecture, Question, Quiz } from "@/lib/api";
import type { Challenge, GardenItem, Recitation } from "@/lib/eight";
import { fail, list, nowIso, sampleKids, sid, today } from "./common";
import { studentMocks, studentSeed } from "./teacher-students";

// محاكاة صفحات المعلمة: المحاضرات والرفع، الاختبارات والواجبات، الحفظ والتلاوات والتحديات
const lecture = (over: Partial<Lecture> = {}): Lecture => ({ lecture_id: sid("L"), class_id: "C-sb", title: "محاضرة تجريبية: قصة سيدنا نوح عليه السلام", date: today(), audio_file_id: "", duration_sec: 900, status: "published", images: [], prophet_id: "noah", notes: "", imageItems: [], ...over });

const workSeed = (): SandboxDb => ({
  ...studentSeed(),
  lectures: [lecture({ lecture_id: "L-sb-1" })],
  quizzes: [] as (Quiz & { questions: Question[] })[],
  hw: [{ assignment_id: "H-sb-1", title: "واجب تجريبي: ارسم سفينة سيدنا نوح عليه السلام", details: "ارسمها وصوّرها لمعلمتك", due: today(), prophet_id: "noah", lecture_id: "", created_at: nowIso(), kids: 3, done: 1, approved: 0, can_manage: true, helpers: [], created_by: "me", created_by_name: "أنتِ" }] as Assignment[],
  subs: { "H-sb-1": { "S-sb-1": "done" } } as Record<string, Record<string, string>>,
  garden: {} as Record<string, GardenItem[]>,
  recs: [{ rec_id: "R-sb-1", user_id: "S-sb-1", name: "طالب تجريبي ١", avatar: "🦁", surah: 112, surah_name: "الإخلاص", file_id: "", duration_sec: 20, status: "pending", rating: 0, note: "", reviewed_at: "", created_at: nowIso() }] as Recitation[],
  challenges: [] as Challenge[],
});

const workMocks: Record<string, Mock> = {
  ...studentMocks,
  // المحاضرات
  lectures: (_p, db) => list<Lecture>(db, "lectures"),
  startUpload: () => ({ uploadUrl: "sandbox:upload" }),
  createLecture: (p, db) => { const l = lecture({ title: String(p.title || "محاضرة"), status: "draft", duration_sec: Number(p.duration_sec) || 0, prophet_id: "" }); list<Lecture>(db, "lectures").unshift(l); return { lecture_id: l.lecture_id }; },
  updateLecture: (p, db) => { const l = list<Lecture>(db, "lectures").find((x) => x.lecture_id === p.lecture_id); if (!l) return fail("المحاضرة غير موجودة"); Object.assign(l, Object.fromEntries(Object.entries(p).filter(([k]) => ["title", "date", "prophet_id", "notes"].includes(k)))); return true; },
  deleteLecture: (p, db) => { const a = list<Lecture>(db, "lectures"); const i = a.findIndex((x) => x.lecture_id === p.lecture_id); if (i >= 0) a.splice(i, 1); return true; },
  addLectureImage: (p, db) => { const l = list<Lecture>(db, "lectures").find((x) => x.lecture_id === p.lecture_id); const image_id = sid("I"); l?.imageItems?.push({ image_id, file_id: String(p.file_id || "") }); return { image_id }; },
  deleteLectureImage: () => true,
  reorderLectureImages: () => true,
  // الاختبارات
  quizzes: (_p, db) => list<Quiz & { questions: Question[] }>(db, "quizzes").map(({ questions, ...q }) => ({ ...q, count: questions.length, results: 0 })),
  quiz: (p, db) => { const q = list<Quiz & { questions: Question[] }>(db, "quizzes").find((x) => x.quiz_id === p.quiz_id); if (!q) return fail("الاختبار غير موجود"); const { questions, ...quiz } = q; return { quiz: { ...quiz, count: questions.length }, questions }; },
  saveQuiz: (p, db) => {
    const qs = list<Quiz & { questions: Question[] }>(db, "quizzes");
    const questions = ((p.questions as Question[]) ?? []).map((x) => ({ ...x, question_id: x.question_id || sid("Q") }));
    if (!String(p.title ?? "").trim()) return fail("اكتبي عنوان الاختبار");
    const old = qs.find((x) => x.quiz_id === p.quiz_id);
    if (old) { Object.assign(old, { title: p.title, prophet_id: p.prophet_id ?? "", questions }); return { quiz_id: old.quiz_id }; }
    const q = { quiz_id: sid("Z"), title: String(p.title), status: "draft" as const, prophet_id: String(p.prophet_id ?? ""), lecture_id: "", created_at: nowIso(), count: questions.length, questions };
    qs.unshift(q); return { quiz_id: q.quiz_id };
  },
  deleteQuiz: (p, db) => { const a = list<Quiz>(db, "quizzes"); const i = a.findIndex((x) => x.quiz_id === p.quiz_id); if (i >= 0) a.splice(i, 1); return true; },
  quizResults: (p, db) => { const q = list<Quiz & { questions: Question[] }>(db, "quizzes").find((x) => x.quiz_id === p.quiz_id); const { questions = [], ...quiz } = q ?? ({} as Quiz & { questions: Question[] }); return { quiz, questions, per: questions.map(() => ({ right: 0, answered: 0 })), kids: list<{ user_id: string; name: string; avatar: string }>(db, "kids").map((k) => ({ user_id: k.user_id, name: k.name, avatar: k.avatar, done: false })) }; },
  // الواجبات
  classTeachers: () => [{ user_id: "me", name: "أنتِ", role: "teacher" }],
  assignments: (_p, db) => list<Assignment>(db, "hw"),
  saveAssignment: (p, db) => {
    if (!String(p.title ?? "").trim()) return fail("اكتبي عنوان الواجب");
    const a = list<Assignment>(db, "hw"), old = a.find((x) => x.assignment_id === p.assignment_id);
    if (old) { Object.assign(old, { title: p.title, details: p.details ?? "", due: p.due ?? "", prophet_id: p.prophet_id ?? "" }); return { assignment_id: old.assignment_id }; }
    const h: Assignment = { assignment_id: sid("H"), title: String(p.title), details: String(p.details ?? ""), due: String(p.due ?? ""), prophet_id: String(p.prophet_id ?? ""), lecture_id: "", created_at: nowIso(), kids: 3, done: 0, approved: 0, can_manage: true, helpers: [], created_by: "me", created_by_name: "أنتِ" };
    a.unshift(h); return { assignment_id: h.assignment_id };
  },
  deleteAssignment: (p, db) => { const a = list<Assignment>(db, "hw"); const i = a.findIndex((x) => x.assignment_id === p.assignment_id); if (i >= 0) a.splice(i, 1); return true; },
  assignmentStatus: (p, db) => {
    const a = list<Assignment>(db, "hw").find((x) => x.assignment_id === p.assignment_id); if (!a) return fail("الواجب غير موجود");
    const subs = (db.subs as Record<string, Record<string, string>>)[a.assignment_id] ?? {};
    return { assignment: a, kids: list<{ user_id: string; name: string; avatar: string }>(db, "kids").map((k) => ({ user_id: k.user_id, name: k.name, avatar: k.avatar, status: subs[k.user_id] ?? "", at: subs[k.user_id] ? nowIso() : "" })) };
  },
  reviewAssignment: (p, db) => { const s = ((db.subs as Record<string, Record<string, string>>)[String(p.assignment_id)] ??= {}); s[String(p.user_id)] = p.approve ? "approved" : "returned"; return true; },
  // الحفظ والحديقة
  garden: (p, db) => ({ items: (db.garden as Record<string, GardenItem[]>)[String(p.user_id)] ?? [{ surah: 114, reviews: 3, last_day: 0, confirmed: false }, { surah: 113, reviews: 1, last_day: 0, confirmed: false }], juz: false }),
  confirmSurah: (p, db) => {
    const g = ((db.garden as Record<string, GardenItem[]>)[String(p.user_id)] ??= [{ surah: 114, reviews: 3, last_day: 0, confirmed: false }, { surah: 113, reviews: 1, last_day: 0, confirmed: false }]);
    let it = g.find((x) => x.surah === Number(p.surah)); if (!it) { it = { surah: Number(p.surah), reviews: 0, last_day: 0, confirmed: false }; g.push(it); }
    it.confirmed = p.on !== false; return { stars: it.confirmed ? 10 : 0, juz: false };
  },
  // التلاوات
  recitations: (_p, db) => list<Recitation>(db, "recs"),
  reviewRecitation: (p, db) => { const r = list<Recitation>(db, "recs").find((x) => x.rec_id === p.rec_id); if (!r) return fail("التلاوة غير موجودة"); Object.assign(r, { status: "reviewed", rating: Number(p.rating) || 1, note: String(p.note ?? ""), reviewed_at: nowIso() }); return { stars: 2 }; },
  deleteRecitation: (p, db) => { const a = list<Recitation>(db, "recs"); const i = a.findIndex((x) => x.rec_id === p.rec_id); if (i >= 0) a.splice(i, 1); return true; },
  // التحديات
  challenges: (_p, db) => list<Challenge>(db, "challenges"),
  saveChallenge: (p, db) => {
    if (!String(p.title ?? "").trim()) return fail("اكتبي اسم التحدي");
    const c: Challenge = { ch_id: sid("CH"), title: String(p.title), season: (p.season as Challenge["season"]) ?? "ramadan", unit: String(p.unit || "صفحة"), goal: Number(p.goal) || 100, starts: String(p.starts || today()), ends: String(p.ends || today()), active: true, open: true, total: 0, kids: 0, mine_total: 0, mine_today: 0 };
    list<Challenge>(db, "challenges").unshift(c); return { ch_id: c.ch_id };
  },
  endChallenge: (p, db) => { const c = list<Challenge>(db, "challenges").find((x) => x.ch_id === p.ch_id); if (c) { c.active = false; c.open = false; } return true; },
  deleteChallenge: (p, db) => { const a = list<Challenge>(db, "challenges"); const i = a.findIndex((x) => x.ch_id === p.ch_id); if (i >= 0) a.splice(i, 1); return true; },
};

for (const id of ["t-achieve", "t-lectures", "t-quizhw", "t-recite"]) registerMocks(id, workSeed, workMocks);
export { workMocks, workSeed, sampleKids };
