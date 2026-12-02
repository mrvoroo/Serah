import { test, expect, type Page } from "@playwright/test";
import { backend, TEACHER } from "./tour-helpers";
import teacher from "../src/content/tour/teacher.json";
import admin from "../src/content/tour/admin.json";
import parent from "../src/content/tour/parent.json";
import kid from "../src/content/tour/kid.json";
// رحلة التعلّم متوقفة بطلب المالك (2026-12-03) لحد ما تتعاد مع التحديث الجديد، واختباراتها هتتحدّث معاها
test.skip(true, "رحلة التعلّم متوقفة لحد ما تتعاد");

// مراحل رحلة التعلّم لكل دور: كل مرحلة تجربة تبدأ وتخلص بدون أي كتابة حقيقية وبدون أخطاء في الصفحة
const SAFE = new Set(["config", "journey", "prophet", "ping", "quran", "pushConfig", "tourGet", "tourSave", "tourTg", "liveState", "notices", "me", "dashboard", "students", "classCode", "classes", "lectures", "suggestions", "prayerLog", "myAchievements", "parentKids", "parentKid", "kidReleases", "salahExtras", "salahVideos", "azkarRelease", "releases", "garden", "challenges", "quizzes", "assignments", "classTeachers", "recitations", "myRecitations", "staff", "certificates", "deeds", "parentDigest", "leaderboard", "journeyAdmin", "auditLog", "games", "gameProgress", "kidAzkar", "azkarReleases", "salahExtras", "quizResults", "assignmentStatus", "parentLinks", "kidAchievements"]);
const WRITE = /^(add|save|set|delete|remove|update|create|mark|confirm|review|submit|unlink|parentCode|kidAchievement|approve|reorder|end|startUpload|game|azkarDone|duaDone|challengeLog|tgLink|live|push|seed)/;
type S = { id: string; practice: boolean; steps: { kind: string }[] };
const DONE = { done: [], skipped: [], current: "", hidden: false, welcomed: true };
const ADMIN = { ...TEACHER, user_id: "A1", role: "admin", name: "المعلمة" };
const FATHER = { user_id: "P1", name: "أبو زيد", role: "parent", class_id: "", avatar: "father", gender: "m" };
const MOTHER = { ...FATHER, user_id: "P2", name: "أم زيد", avatar: "mother", gender: "f" };
const BOY = { user_id: "S1", name: "زيد", role: "student", class_id: "C1", avatar: "🦁", gender: "m" };
const GIRL = { ...BOY, user_id: "S2", name: "مريم", gender: "f" };

async function begin(page: Page, id: string) {
  await page.waitForFunction(() => !!(window as unknown as { __tour?: { state: () => { stages: string[] } } }).__tour?.state().stages.length);
  await page.evaluate((x) => (window as unknown as { __tour: { start: (i: string) => void } }).__tour.start(x), id);
  // مرحلة التجربة بتعمل تحميل كامل للصفحة: نستنى شريط التجربة بعد التحميل قبل أي ضغطة
  const practice = ([...teacher, ...admin, ...parent, ...kid] as S[]).find((s) => s.id === id)?.practice;
  if (practice) await expect(page.getByTestId("sandbox-banner")).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId("tour-bubble")).toBeVisible({ timeout: 30000 });
  if (practice) await page.waitForLoadState("networkidle").catch(() => {});
}
// يمشي المرحلة لآخرها بالتالي/التخطي، ويرجّع النصوص اللي ظهرت
async function walk(page: Page) {
  const seen: string[] = [];
  for (let i = 0; i < 30; i++) {
    const t = (await page.getByTestId("tour-text").textContent({ timeout: 15000 })) ?? "";
    seen.push(t);
    if (await page.getByTestId("tour-finish").isVisible()) { await page.getByTestId("tour-finish").click(); return seen; }
    const nxt = page.getByTestId("tour-next"), skip = page.getByTestId("tour-skip-step");
    if (await nxt.isVisible()) await nxt.click(); else await skip.click();
    await expect(page.getByTestId("tour-text")).not.toHaveText(t, { timeout: 15000 }).catch(() => {});
  }
  throw new Error("stage did not finish");
}
function guard(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

for (const [label, user, stages, home] of [
  ["المعلمة", TEACHER, teacher as S[], "/Serah/teacher/"],
  ["الأدمن", ADMIN, admin as S[], "/Serah/teacher/"],
  ["الأب", FATHER, parent as S[], "/Serah/parent/"],
  ["البنت", GIRL, kid as S[], "/Serah/kid/"],
] as const) {
  test.describe(`مراحل ${label}`, () => {
    for (const st of stages.filter((s) => s.practice)) {
      test(`${st.id}: تبدأ وتخلص بدون كتابة حقيقية وبدون أخطاء`, async ({ page }) => {
        const errors = guard(page);
        const be = await backend(page, user, { progress: DONE });
        await page.goto(home);
        await begin(page, st.id);
        await expect(page.getByTestId("sandbox-banner")).toBeVisible();
        const before = be.calls.length;
        await walk(page);
        await expect(page.getByTestId("sandbox-banner")).toHaveCount(0, { timeout: 30000 });
        // أي أكشن كتابة وصل للسيرفر الحقيقي = فشل (القراءة بعد الخروج من التجربة عادي)
        const real = be.calls.slice(before).map((c) => c.action).filter((a) => WRITE.test(a) && !SAFE.has(a));
        expect(real).toEqual([]);
        expect(errors).toEqual([]);
        expect((be.state.progress as { done: string[] }).done).toContain(st.id);
      });
    }
  });
}

test.describe("مرحلة الطلاب بالواجهة نفسها", () => {
  test("إضافة طفل تجريبي من نافذة الإضافة تتقدم بالرحلة، والطفل الحقيقي مش ظاهر", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: DONE });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/Serah/teacher/");
    await begin(page, "t-students");
    await expect(page.getByText("طالب تجريبي ١")).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("زيد الحقيقي")).toHaveCount(0);
    await page.getByTestId("tour-next").click(); // مقدمة التجربة
    await page.getByTestId("tour-next").click();
    await page.locator('[data-tour="students-add"]').click();
    await page.getByLabel(/اسم/).first().fill("طفل التجربة");
    await page.locator('input[inputmode="numeric"]').first().fill("1234");
    await page.locator('[data-tour="students-add-save"]').click();
    await expect(page.getByTestId("tour-text")).toContainText("الطفل اتضاف", { timeout: 15000 });
    await expect(page.getByText("طفل التجربة")).toBeVisible();
    expect(be.calls.some((c) => c.action === "addStudent")).toBe(false);
  });
});

test.describe("مرحلة تيليجرام", () => {
  test("الربط ثم تجربة البوت ثم خلصت", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: DONE, tg: { linked: false, practice: false } });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/Serah/teacher/settings/");
    await begin(page, "t-telegram");
    // خطوة «روحي للإعدادات» بتعدي لوحدها لأننا فيها، ونتخطى خطوتين الأزرار لحد الانتظار
    for (let i = 0; i < 4 && !((await page.getByTestId("tour-text").textContent()) ?? "").includes("مستنية البوت"); i++) await page.getByTestId("tour-skip-step").click();
    await expect(page.getByTestId("tour-text")).toContainText("مستنية البوت");
    be.state.tg = { linked: true, practice: false };
    await expect(page.getByTestId("tour-text")).toContainText("البوت اتربط", { timeout: 20000 });
    await page.getByTestId("tour-next").click();
    await expect.poll(() => be.calls.some((c) => c.action === "tourTg" && c.start === true)).toBe(true);
    be.state.tg = { linked: true, practice: true };
    await expect(page.getByTestId("tour-finish")).toBeVisible({ timeout: 20000 });
  });
});

test.describe("مرحلة التثبيت", () => {
  test("تخلص لوحدها لو المنصة متثبتة", async ({ page }) => {
    await page.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q: string) => (q.includes("standalone") ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : mm(q)); });
    await backend(page, TEACHER, { progress: DONE });
    await page.goto("/Serah/teacher/");
    await begin(page, "t-install");
    await page.getByTestId("tour-next").click();
    await expect(page.getByTestId("tour-finish")).toBeVisible({ timeout: 15000 });
  });
});

test.describe("صيغة ولي الأمر والطفل", () => {
  test("الأم تشوف صيغة المؤنث والأب المذكر", async ({ browser }) => {
    for (const [u, word] of [[MOTHER, "تعرفي"], [FATHER, "تعرف"]] as const) {
      const page = await browser.newPage();
      await backend(page, u, { progress: null });
      await page.goto("/Serah/parent/");
      await expect(page.getByTestId("tour-welcome")).toBeVisible({ timeout: 30000 });
      await expect(page.getByTestId("tour-welcome")).toContainText(u.gender === "f" ? "تحبي" : "تحب أوريك");
      void word;
      await page.close();
    }
  });
  test("الولد يشوف زيد والبنت حبيبة في الترحيب", async ({ browser }) => {
    for (const u of [BOY, GIRL]) {
      const page = await browser.newPage();
      await backend(page, u, { progress: null });
      await page.goto("/Serah/kid/");
      await expect(page.getByTestId("tour-welcome")).toContainText(u.gender === "f" ? "يا قمورة" : "يا بطل!", { timeout: 30000 });
      await page.close();
    }
  });
});

test("كل جملة في رحلة الطفل ١٢ كلمة أو أقل", () => {
  const words = (s: string) => s.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean).length;
  for (const st of kid as { steps: { text: string | { m: string; f: string } }[] }[]) for (const s of st.steps) {
    for (const t of typeof s.text === "string" ? [s.text] : [s.text.m, s.text.f]) for (const line of t.split(/\n|[.!؟?]\s/)) expect(words(line), line).toBeLessThanOrEqual(12);
  }
});

test("الأدمن تشوف مراحل الأدمن بعد تيليجرام، والمعلمة لا", async ({ browser }) => {
  for (const [u, has] of [[ADMIN, true], [TEACHER, false]] as const) {
    const page = await browser.newPage();
    await backend(page, u, { progress: DONE });
    await page.goto("/Serah/teacher/");
    await page.waitForFunction(() => !!(window as unknown as { __tour?: { state: () => { stages: string[] } } }).__tour?.state().stages.length);
    const ids = await page.evaluate(() => (window as unknown as { __tour: { state: () => { stages: string[] } } }).__tour.state().stages);
    if (has) { expect(ids.indexOf("a-classes")).toBe(ids.indexOf("t-telegram") + 1); expect(ids.indexOf("a-journey")).toBe(ids.indexOf("t-telegram") + 6); }
    else expect(ids.some((i) => i.startsWith("a-"))).toBe(false);
    await page.close();
  }
});

test.describe("إصلاحات المراجعة", () => {
  test("بعد الخروج والدخول بحساب تاني في نفس التاب، مرحلة التجربة ما تكمّلش على بيانات حقيقية", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: DONE });
    await page.goto("/Serah/teacher/");
    await begin(page, "t-students");
    await expect(page.getByTestId("sandbox-banner")).toBeVisible({ timeout: 30000 });
    await expect(page.getByText("طالب تجريبي ١")).toBeVisible();
    await page.evaluate(() => (window as unknown as { __tourSession: { clear: () => void } }).__tourSession.clear());
    await page.evaluate(() => { localStorage.setItem("serah_token", "t2"); localStorage.setItem("serah_user", JSON.stringify({ user_id: "T9", name: "سارة", role: "teacher", class_id: "C1", gender: "f" })); });
    await page.goto("/Serah/teacher/students/");
    await expect(page.getByText("زيد الحقيقي")).toBeVisible({ timeout: 30000 });
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("tour-bubble")).toHaveCount(0);
    await expect(page.getByTestId("sandbox-banner")).toHaveCount(0);
    void be;
  });

  test("بعد ما مرحلة تجربة تخلص يرجع للرئيسية والكارت ينوّر والتقدم محفوظ", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: DONE });
    await page.goto("/Serah/teacher/");
    await begin(page, "t-parents");
    await walk(page);
    await expect(page.locator('[data-testid="tour-card"][data-glow="1"]')).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId("tour-bubble")).toHaveCount(0);
    await expect(page.getByTestId("sandbox-banner")).toHaveCount(0);
    expect((be.state.progress as { done: string[] }).done).toContain("t-parents");
  });

  test("أثناء التجربة زرار «الرئيسية» وروابط الصفحة ممنوعين برسالة", async ({ page }) => {
    await backend(page, BOY, { progress: DONE });
    await page.goto("/Serah/kid/");
    await begin(page, "k-prayer");
    await expect(page.getByTestId("sandbox-banner")).toBeVisible();
    const home = page.locator('a[href$="/kid/"]:visible').first();
    await home.click();
    await expect(page.getByText(/خلّص التجربة الأول/)).toBeVisible();
    await expect(page).toHaveURL(/\/kid\/prayer\/$/);
  });

  test("نسخة التقدم الأحدث على الجهاز تكسب نسخة السيرفر وتترفع", async ({ page }) => {
    const be = await backend(page, TEACHER, { progress: { ...DONE, updated_at: 1 } });
    await page.addInitScript(() => localStorage.setItem("serah_tour:T1", JSON.stringify({ done: ["t-welcome"], skipped: [], current: "t-install", hidden: false, welcomed: true, updated_at: 9e12 })));
    await page.goto("/Serah/teacher/");
    await expect(page.getByTestId("tour-card")).toContainText("١ من", { timeout: 30000 });
    await expect.poll(() => (be.state.progress as { done: string[] }).done).toContain("t-welcome");
  });
});
