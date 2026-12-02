"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, session, withBase } from "@/lib/api";
import { isGirl } from "@/lib/kid-text";
import { viewAsInfo } from "@/lib/view-as";
import { endSandbox, sandboxActive, startSandbox } from "@/lib/tour/sandbox";
import { loadProgress, saveProgress } from "@/lib/tour/progress";
import { overrideStages, PRACTICE_INTRO, stagesFor, tourRole } from "@/lib/tour/stages";
import { isStandalone } from "@/lib/install";
import { tourAllowed } from "@/lib/tour/enabled";
import { pushState } from "@/lib/push";
import { uploadBusy } from "@/lib/upload";
import { toast } from "sonner";
import type { Stage, Step, TourProgress, TourRole, Txt } from "@/lib/tour/types";
import { TourOverlay } from "./tour-overlay";
import { SandboxBanner } from "./sandbox-banner";
import { TourWelcome } from "./tour-welcome";
import { TourMap } from "./tour-map";
import { guardNav, tourNavBlocked } from "./nav-guard";

// رحلة التعلّم: حالة المراحل والتقدّم والخطوة الحالية، ومشغّل الخطوات فوق الصفحات الحقيقية
type Active = { stageId: string; index: number; uid?: string };
export type TourApi = {
  role: TourRole | null;
  stages: Stage[];
  progress: TourProgress | null;
  loaded: boolean;
  active: { stage: Stage; steps: Step[]; index: number } | null;
  next: () => void; back: () => void; start: (id: string) => void; finishStage: () => void; skipStage: () => void; stop: () => void; restart: () => void; hide: () => void;
  isAvailable: (id: string) => boolean;
  statusOf: (id: string) => "done" | "skipped" | "open" | "locked";
  txt: (t: Txt | undefined) => string;
  openMap: boolean; setOpenMap: (o: boolean) => void;
  // المرحلة اللي خلصت دلوقتي: البطاقة في الرئيسية تنوّر علشان اليوزر يختار اللي بعدها بنفسه
  justFinished: boolean;
};
const Ctx = createContext<TourApi | null>(null);
export const useTour = () => useContext(Ctx);

const ACTIVE = "serah_tour_active";
const norm = (p: string) => (p.endsWith("/") ? p : p + "/");
const empty = (first = ""): TourProgress => ({ done: [], skipped: [], current: first, hidden: false, welcomed: true });
// الخطوة الحالية مربوطة بصاحب الحساب (حساب تاني في نفس التاب ما يكمّلش رحلة غيره)
function readActive(): Active | null { try { const r = sessionStorage.getItem(ACTIVE); const a = r ? (JSON.parse(r) as Active) : null; return a && a.uid === session.user()?.user_id ? a : null; } catch { return null; } }
// «خلصت مرحلة»: البطاقة تنوّر في الرئيسية (يعيش بعد التحميل الكامل في آخر مرحلة التجربة). ما بنتنقلش لمرحلة تانية لوحدنا أبدًا
const GLOW = "serah_tour_glow";
const readGlow = () => { try { return sessionStorage.getItem(GLOW) === "1"; } catch { return false; } };
const writeGlow = (on: boolean) => { try { if (on) sessionStorage.setItem(GLOW, "1"); else sessionStorage.removeItem(GLOW); } catch { /* */ } };
function writeActive(a: Active | null) { try { if (a) sessionStorage.setItem(ACTIVE, JSON.stringify({ ...a, uid: session.user()?.user_id })); else sessionStorage.removeItem(ACTIVE); } catch { /* */ } }

export function TourProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(() => (typeof window === "undefined" ? null : session.user()));
  const [progress, setProgress] = useState<TourProgress | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [activeRef, setActiveRef] = useState<Active | null>(null);
  const [openMap, setOpenMap] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const [stagesVer, setStagesVer] = useState(0);
  const role = !tourAllowed() || viewAsInfo() ? null : tourRole(user?.role);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stages = useMemo(() => (role ? stagesFor(role) : []), [role, stagesVer]);
  const progressRef = useRef(progress); progressRef.current = progress;

  // صاحب الجلسة يتغير مع الدخول والخروج
  useEffect(() => { setUser(session.user()); }, [path]);

  useEffect(() => {
    if (!role || !user) { setLoaded(false); setProgress(null); return; }
    let alive = true;
    const a = readActive();
    // مرحلة تجربة من غير وضع التجربة (اتمسح أو الحساب اتغير): ما نكمّلهاش على بيانات حقيقية
    const st = a ? stagesFor(role).find((x) => x.id === a.stageId) : null;
    if (a && st?.practice && !sandboxActive()) writeActive(null); else setActiveRef(a);
    loadProgress().then((p) => {
      if (!alive) return;
      setProgress(p); setLoaded(true);
      if (readGlow()) setJustFinished(true);
    });
    return () => { alive = false; };
  }, [role, user?.user_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const txt = useCallback((t: Txt | undefined) => {
    if (!t) return "";
    if (typeof t === "string") return t;
    const female = role === "teacher" || role === "admin" ? true : role === "parent" ? user?.gender === "f" : isGirl();
    return female ? t.f : t.m;
  }, [role, user?.gender]);

  const persist = useCallback((p: TourProgress) => { setProgress(p); return saveProgress(p); }, []);
  const setActive = (a: Active | null) => { writeActive(a); setActiveRef(a); };
  // كل خطوة تتقدم مرة واحدة بس (الودجت والسؤال الدوري ممكن ينادوا «التالي» في نفس اللحظة فيتخطّوا «خلصت»)

  const stageById = useCallback((id: string) => stages.find((s) => s.id === id), [stages]);
  const statusOf = useCallback((id: string) => {
    const p = progressRef.current;
    if (p?.done.includes(id)) return "done" as const;
    if (p?.skipped.includes(id)) return "skipped" as const;
    const i = stages.findIndex((s) => s.id === id);
    if (i <= 0) return "open" as const;
    const prev = stages[i - 1].id;
    return p && (p.done.includes(prev) || p.skipped.includes(prev)) ? ("open" as const) : ("locked" as const);
  }, [stages]);
  const isAvailable = useCallback((id: string) => statusOf(id) !== "locked", [statusOf]);

  const home = role === "parent" ? "/parent/" : role === "kid" ? "/kid/" : "/teacher/";
  const leaveTo = (to: string) => { if (typeof window !== "undefined") window.location.assign(withBase(to)); };

  const start = useCallback((id: string) => {
    const st = stageById(id);
    if (!st) return;
    // رفع حقيقي شغال: ما نعملش تحميل كامل يقطعه
    if (st.practice && uploadBusy()) { toast.info(txt({ m: "استنى الرفع يخلص الأول، وبعدين ابدأ المرحلة", f: "استني الرفع يخلص الأول، وبعدين ابدئي المرحلة" })); return; }
    setOpenMap(false); setJustFinished(false); writeGlow(false);
    const p = progressRef.current ?? empty(id);
    setActive({ stageId: id, index: 0 });
    if (!st.practice) void persist({ ...p, current: id, welcomed: true });
    if (st.practice) {
      startSandbox(id, st.pages);
      // تحميل كامل حتى كل صفحة تجيب بيانات التجربة من جديد (بعد ما التقدم يتحفظ)
      const to = st.pages[0] ?? home;
      void persist({ ...p, current: id, welcomed: true }).finally(() => leaveTo(to));
      return;
    } else if (st.pages[0] && st.steps[0]?.kind !== "go" && norm(path) !== norm(st.pages[0])) router.push(st.pages[0]);
  }, [stageById, persist, path, router, home, txt]);

  const close = useCallback((mark: "done" | "skipped" | null) => {
    const a = readActive(); const st = a ? stageById(a.stageId) : null;
    setActive(null);
    // علامة تجربة البوت تتشال أول ما مرحلة تيليجرام تتقفل (حتى ما تبلعش تسجيل حقيقي)
    if (st?.steps.some((x) => x.until === "tg:practice")) void api("tourTg", { stop: true }).catch(() => {});
    let saving: Promise<void> = Promise.resolve();
    if (st && mark) {
      const p = progressRef.current ?? empty();
      const done = mark === "done" ? [...new Set([...p.done, st.id])] : p.done;
      const skipped = mark === "skipped" ? [...new Set([...p.skipped, st.id])] : p.skipped;
      const i = stages.findIndex((s) => s.id === st.id);
      const nxt = stages.slice(i + 1).find((s) => !done.includes(s.id) && !skipped.includes(s.id)) ?? null;
      saving = persist({ ...p, done, skipped, current: nxt?.id ?? "" });
      if (nxt) { setJustFinished(true); writeGlow(true); }
    }
    // بعد أي مرحلة: رجوع للرئيسية والبطاقة منوّرة، واليوزر يختار المرحلة اللي بعدها لو حابب
    if (sandboxActive()) { endSandbox(); void saving.finally(() => leaveTo(home)); }
    else if (mark && norm(path) !== norm(home)) router.push(home);
  }, [stageById, stages, persist, home, path, router]);

  const active = useMemo(() => {
    if (!activeRef) return null;
    const st = stageById(activeRef.stageId);
    if (!st) return null;
    const steps: Step[] = st.practice && role ? [{ kind: "say", text: PRACTICE_INTRO[role], mood: "helping" }, ...st.steps] : st.steps;
    return { stage: st, steps, index: Math.min(activeRef.index, steps.length - 1) };
  }, [activeRef, stageById, role]);

  const next = useCallback(() => {
    const a = readActive(); if (!a || !active) return;
    // نداء جاي من خطوة قديمة (اتقدمت خلاص) يتجاهل
    if (a.stageId !== active.stage.id || a.index !== active.index) return;
    if (a.index + 1 >= active.steps.length) return close("done");
    setActive({ ...a, index: a.index + 1 });
  }, [active, close]);
  const back = useCallback(() => { const a = readActive(); if (a && a.index > 0) setActive({ ...a, index: a.index - 1 }); }, []);

  // الخطوة الحالية: go يتقدم بالوصول للصفحة، وwait بالإشارة أو الشرط
  const step = active?.steps[active.index];
  useEffect(() => {
    if (!step) return;
    if (step.kind === "go" && step.href && norm(path) === norm(step.href)) { next(); return; }
    if (step.kind === "wait" && step.until?.startsWith("route:") && norm(path) === norm(step.until.slice(6))) next();
  }, [step, path, next]);
  useEffect(() => {
    if (!step || step.kind !== "wait" || !step.until) return;
    const u = step.until;
    const onSig = (e: Event) => { if ((e as CustomEvent).detail === u) next(); };
    window.addEventListener("serah-tour-signal", onSig);
    let timer: ReturnType<typeof setInterval> | undefined;
    // السؤال كل ٤ ثواني والتاب ظاهر بس (توفير لحصة الخادم)
    const poll = (fn: () => Promise<boolean>) => { const run = async () => { if (document.hidden) return; if (await fn().catch(() => false)) next(); }; void run(); timer = setInterval(run, 4000); };
    if (u === "tg:linked") poll(async () => (await api<{ linked: boolean }>("tourTg")).linked);
    if (u === "tg:practice") { void api("tourTg", { start: true }).catch(() => {}); poll(async () => (await api<{ practice: boolean }>("tourTg")).practice); }
    if (u === "installed") { poll(async () => isStandalone()); const f = () => next(); window.addEventListener("serah-installed", f); return () => { window.removeEventListener("serah-tour-signal", onSig); window.removeEventListener("serah-installed", f); clearInterval(timer); }; }
    if (u === "push") poll(async () => (await pushState()) === "on");
    return () => { window.removeEventListener("serah-tour-signal", onSig); clearInterval(timer); };
  }, [step, next]);

  // أثناء التجربة: أي رابط داخلي برا صفحات المرحلة ممنوع (مش القائمة بس: «الرئيسية» وروابط الصفحات كمان)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || !sandboxActive()) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin) return;
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      const pth = u.pathname.startsWith(base) ? u.pathname.slice(base.length) || "/" : u.pathname;
      if (tourNavBlocked(pth)) { e.preventDefault(); e.stopPropagation(); guardNav(pth)(e as unknown as React.MouseEvent); }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const restart = useCallback(() => { persist(empty(stages[0]?.id ?? "")); setOpenMap(true); }, [persist, stages]);
  const hide = useCallback(() => { const p = progressRef.current ?? empty(); persist({ ...p, hidden: true, welcomed: true }); }, [persist]);

  const apiObj: TourApi = {
    role, stages, progress, loaded, active,
    next, back, start, finishStage: () => close("done"), skipStage: () => close("skipped"), stop: () => close(null), restart, hide,
    isAvailable, statusOf, txt, openMap, setOpenMap, justFinished,
  };

  const apiRef = useRef(apiObj); apiRef.current = apiObj;
  // للاختبارات فقط (خادم التطوير)
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    Object.assign(window, { __tour: { load: (s: Stage[]) => { overrideStages(s); setStagesVer((v) => v + 1); }, start: (id: string) => apiRef.current.start(id), next: () => apiRef.current.next(), stop: () => apiRef.current.stop(), state: () => ({ active: readActive(), progress: progressRef.current, role, stages: apiRef.current.stages.map((s) => s.id) }) } });
  });

  const welcome = loaded && !!role && progress === null && !active;
  return (
    <Ctx.Provider value={apiObj}>
      {children}
      {role && <SandboxBanner />}
      {role && <TourMap />}
      {active && <TourOverlay />}
      {welcome && <TourWelcome onStart={() => stages[0] && start(stages[0].id)} onLater={() => persist(empty(stages[0]?.id ?? ""))} />}
    </Ctx.Provider>
  );
}
