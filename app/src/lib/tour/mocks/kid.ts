import { registerMocks, type Mock, type SandboxDb } from "@/lib/tour/sandbox";
import type { Assignment, Quiz } from "@/lib/api";
import type { GardenItem, Recitation } from "@/lib/eight";
import { KID_ORDER } from "@/lib/azkar";
import { list, nowIso, sid, today } from "./common";

// محاكاة صفحات الطفل: الصلاة، الأذكار، الألعاب، الحديقة والتلاوة، المهام — كله لعب تجريبي ما بيتحسبش
const kidSeed = (): SandboxDb => ({
  points: 20,
  log: {} as Record<string, string[]>,
  games: [] as { game: string; level: number; best: number }[],
  garden: [{ surah: 114, reviews: 2, last_day: 0, confirmed: false }, { surah: 112, reviews: 6, last_day: 0, confirmed: true }] as GardenItem[],
  recs: [] as Recitation[],
  hw: [{ assignment_id: "H-sb-1", title: "واجب تجريبي: ارسم سفينة سيدنا نوح عليه السلام", details: "ارسمها وفرّج ماما وبابا", due: today(), prophet_id: "noah", lecture_id: "", created_at: nowIso(), status: "" }] as Assignment[],
});

const kidMocks: Record<string, Mock> = {
  me: (_p, db) => ({ points: Number(db.points), attended: [], rank: 3, total: 12 }),
  prayerLog: (_p, db) => ({ days: db.log }),
  markPrayer: (p, db) => {
    const log = db.log as Record<string, string[]>, d = String(p.date), day = (log[d] ??= []);
    const i = day.indexOf(String(p.prayer));
    if (p.done && i < 0) day.push(String(p.prayer)); if (!p.done && i >= 0) day.splice(i, 1);
    return [...day];
  },
  kidAzkar: () => KID_ORDER.slice(0, 3).map((zikr_id) => ({ zikr_id, note: "", file_id: "", file_kind: "", file_name: "", released_at: today() })),
  azkarDone: (_p, db) => { db.points = Number(db.points) + 2; return { stars: 2 }; },
  games: (_p, db) => ({ prophets: 25, need: [3, 5, 7], stars: 2, progress: db.games }),
  gameStart: (p) => ({ game: p.game, level: p.level }),
  gameDone: (p, db) => {
    const g = list<{ game: string; level: number; best: number }>(db, "games");
    if (!g.some((x) => x.game === p.game && x.level === Number(p.level))) g.push({ game: String(p.game), level: Number(p.level), best: Number(p.score) || 0 });
    return { passed: true, stars: 2 };
  },
  garden: (_p, db) => ({ items: db.garden, juz: false }),
  gardenReview: (p, db) => {
    const g = list<GardenItem>(db, "garden"); let it = g.find((x) => x.surah === Number(p.surah));
    if (!it) { it = { surah: Number(p.surah), reviews: 0, last_day: 0, confirmed: false }; g.push(it); }
    it.reviews++; it.last_day = Number(today().replace(/-/g, "")); return { reviews: it.reviews, already: false };
  },
  myRecitations: (_p, db) => list<Recitation>(db, "recs"),
  submitRecitation: (p, db) => {
    const r: Recitation = { rec_id: sid("R"), user_id: "me", name: "", avatar: "", surah: Number(p.surah), surah_name: "", file_id: "", duration_sec: Number(p.duration) || 0, status: "pending", rating: 0, note: "", reviewed_at: "", created_at: nowIso() };
    list<Recitation>(db, "recs").unshift(r); return r;
  },
  deleteRecitation: (p, db) => { const a = list<Recitation>(db, "recs"); const i = a.findIndex((x) => x.rec_id === p.rec_id); if (i >= 0) a.splice(i, 1); return true; },
  assignments: (_p, db) => list<Assignment>(db, "hw"),
  markAssignment: (p, db) => { const a = list<Assignment>(db, "hw").find((x) => x.assignment_id === p.assignment_id); if (a) a.status = p.done ? "done" : ""; return a?.status ?? ""; },
  quizzes: () => [] as Quiz[],
  lectures: () => [],
};

for (const id of ["k-prayer", "k-azkar", "k-games", "k-garden", "k-tasks"]) registerMocks(id, kidSeed, kidMocks);
