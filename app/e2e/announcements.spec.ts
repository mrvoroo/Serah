import { test, expect, type Page, type Route } from "@playwright/test";

// الإعلانات (الشاشة كلها + اللوحة)، واللينكات جوه المنصة، وأزرار البيانات في الرسالة، وصلاة الأطفال ونجوم التحفيز
type Call = { action: string; [k: string]: unknown };
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "3d:star", gender: "m" };
const SA = { user_id: "SA", name: "احمد", role: "superadmin", class_id: "", avatar: "" };
const ADMIN = { user_id: "T1", name: "المعلمة", role: "admin", class_id: "C1", avatar: "" };
const TEACHER = { user_id: "T2", name: "فاطمة", role: "teacher", class_id: "C1", avatar: "" };
const TOUR = { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const ANN = { msg_id: "A1", kind: "ann", title: "تحدي الأسبوع يا يوسف 🌟", body: "شوفوا الفيديو وصوّتوا", popup: true, at: "2026-12-18T09:00:00Z", ref: "", read: false, mine: false,
  from: "م. احمد", link: "https://youtu.be/dQw4w9WgXcQ", audio: "", react: "", skip: 3, pinned: true, cta: "quran", ends_at: 0, starts_at: 0, poll: { options: ["آدم", "نوح"], mine: -1 } };
const ANN2 = { ...ANN, msg_id: "A2", title: "ملف الأسبوع", body: "", link: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing", skip: 0, pinned: false, cta: "", poll: undefined, read: true };

async function mock(page: Page, user: Record<string, unknown>, opts: { anns?: unknown[]; messages?: unknown[]; kids?: unknown[] } = {}) {
  const calls: Call[] = [];
  let read: string[] = [];
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    if (b.action === "msgRead") read = read.concat(b.ids as string[]);
    const anns = (opts.anns ?? []).map((a) => ({ ...(a as object), read: (a as { read: boolean }).read || read.includes((a as { msg_id: string }).msg_id) }));
    const data = b.action === "inbox" ? { unread: 0, messages: opts.messages ?? [], anns, annUnread: anns.filter((a) => !a.read).length, ver: "v" + read.length }
      : b.action === "annBoard" ? anns
      : b.action === "msgVote" ? { choice: b.choice, counts: [3, 1] }
      : b.action === "msgReact" ? { react: b.react }
      : b.action === "sendMessage" ? { msg_id: "M9", sent: 12, scheduled: !!b.starts_at }
      : b.action === "msgPreview" ? { name: "يوسف", body: String(b.body).replace("{النجوم}", "٤٢").replace("{الاسم}", "يوسف"), title: String(b.title) }
      : b.action === "sentMessages" ? [{ msg_id: "A1", kind: "ann", title: "تحدي الأسبوع يا {الاسم}", body: "x", link: "", audio: "", audience: "student", target: "", at: "x", total: 12, seen: 5, reacts: { jzk: 3, heart: 2 }, poll: { options: ["آدم", "نوح"], counts: [4, 1] }, starts_at: 0, ends_at: 0, pinned: true, cta: "", scheduled: false, active: true, auto: false, by: "م. احمد" }]
      : b.action === "bulletinGet" ? { on: true }
      : b.action === "classes" ? [{ class_id: "C1", name: "فصل البراعم", kids: 2 }]
      : b.action === "kidsPrayers" ? { kids: opts.kids ?? [], today: today().replace(/-/g, "") }
      : b.action === "prayerStar" ? { starred: (b.user_ids as string[]).length, already: 0 }
      : b.action === "dashboard" ? { kids: 0, lectures: 0, published: 0, drafts: 0, attendanceRate: 0, totalPoints: 0, perLecture: [], days: [], top: [], recent: [], newSuggestions: 0 }
      : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "tourGet" ? TOUR : b.action === "msgRead" ? true : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, user);
  return calls;
}

test("الطفل: الإعلان الجديد على الشاشة كلها، التخطي بعد العدّاد، والفيديو جوه المنصة، والتصويت والزرار", async ({ page }) => {
  const calls = await mock(page, KID, { anns: [ANN] });
  await page.goto("/Serah/kid/");
  const gate = page.getByRole("dialog", { name: /تحدي الأسبوع يا يوسف/ });
  await expect(gate).toBeVisible();
  await expect(gate).toContainText("إعلان من م. احمد");
  const skip = page.getByTestId("ann-skip");
  await expect(skip).toBeDisabled();
  await expect(skip).toContainText("تخطي بعد");
  // الفيديو: صورة وزرار تشغيل، والضغط يشغّله جوه المنصة من youtube-nocookie
  await gate.getByRole("button", { name: "تشغيل الفيديو" }).click();
  await expect(gate.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?rel=0/);
  await expect(gate.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
  await gate.getByRole("button", { name: "نوح" }).click();
  await expect.poll(() => calls.find((c) => c.action === "msgVote")).toMatchObject({ msg_id: "A1", choice: 1 });
  await expect(gate).toContainText("٢٥٪");
  await expect(gate.getByRole("link", { name: /افتح القرآن/ })).toHaveAttribute("href", /\/kid\/quran\/$/);
  await expect(skip).toBeEnabled({ timeout: 6000 });
  await skip.click();
  await expect(gate).toHaveCount(0);
  await expect.poll(() => calls.filter((c) => c.action === "msgRead").flatMap((c) => c.ids as string[])).toContain("A1");
  // مايظهرش تاني بعد ما اتقرا، والأيقونة من غير عدد
  await page.reload();
  await expect(page.getByRole("link", { name: "الإعلانات" })).toBeVisible();
  await expect(page.getByTestId("ann-gate")).toHaveCount(0);
});

test("لوحة الإعلانات: المثبّت فوق، وملف درايف ظاهر جوه المنصة، والرد السريع", async ({ page }) => {
  const calls = await mock(page, KID, { anns: [{ ...ANN, read: true }, ANN2] });
  await page.goto("/Serah/kid/news/");
  const list = page.getByRole("list", { name: "الإعلانات" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").first()).toContainText("مثبّت");
  await expect(list.locator('iframe[src="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview"]')).toHaveCount(1);
  await list.getByRole("listitem").nth(1).getByRole("button", { name: /جزاكم الله خيرًا/ }).click();
  await expect.poll(() => calls.find((c) => c.action === "msgReact")).toMatchObject({ msg_id: "A2", react: "jzk" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("الرسايل: اللينك زرار، والطفل بيتسأل قبل ما يخرج، والنص الغريب يتعرض نص بس", async ({ page }) => {
  await mock(page, KID, { messages: [
    { msg_id: "M1", kind: "msg", body: "شوف ده https://example.com/page، وده <img src=x onerror=alert(1)> و javascript:alert(1)", popup: true, at: "2026-12-18T10:00:00Z", ref: "", read: true, from: "م. احمد", link: "", audio: "", react: "" },
  ] });
  let alerted = false;
  page.on("dialog", (d) => { alerted = true; void d.dismiss(); });
  await page.goto("/Serah/kid/messages/");
  const thread = page.getByRole("list", { name: "رسائلي" });
  await expect(thread).toContainText("<img src=x onerror=alert(1)>");
  await expect(thread.locator("img[src='x']")).toHaveCount(0);
  const link = thread.getByRole("link", { name: "example.com/page" });
  await expect(link).toHaveAttribute("href", "https://example.com/page");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(thread.getByRole("link", { name: /javascript/ })).toHaveCount(0);
  await link.click();
  await expect(page.getByRole("dialog", { name: /هتخرج من المنتهى/ })).toBeVisible();
  await page.getByRole("button", { name: "خليني هنا" }).click();
  await thread.getByRole("button", { name: /إن شاء الله/ }).first().click();
  expect(alerted).toBe(false);
});

test("المطوّر: إعلان بعنوان وأزرار بيانات ولينك بمعاينة وتصويت وتخطي ومدة، والمعاينة عند طفل، والإحصائيات", async ({ page }) => {
  const calls = await mock(page, SA);
  await page.goto("/Serah/teacher/send-message/");
  await page.getByRole("radio", { name: /إعلان/ }).click();
  await page.getByLabel("عنوان الإعلان").fill("تحدي الأسبوع يا ");
  await page.getByRole("button", { name: "إضافة الاسم" }).first().click();
  await expect(page.getByLabel("عنوان الإعلان")).toHaveValue("تحدي الأسبوع يا {الاسم}");
  const body = page.getByLabel("نص الإعلان");
  await body.fill("عندك  نجمة");
  await body.evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(5, 5); });
  await page.getByRole("group", { name: "أزرار البيانات" }).last().getByRole("button", { name: "إضافة النجوم" }).click();
  await expect(body).toHaveValue("عندك {النجوم} نجمة");
  await page.getByLabel(/^لينك/).fill("javascript:alert(1)");
  await expect(page.getByText("اللينك لازم يبدأ بـ https://")).toBeVisible();
  await page.getByLabel(/^لينك/).fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await expect(page.getByLabel("معاينة اللينك").getByRole("button", { name: "تشغيل الفيديو" })).toBeVisible();
  await page.getByRole("radio", { name: "١٠ ثواني" }).click();
  await page.getByRole("radio", { name: "أسبوع" }).click();
  await page.getByText("🗳️ فيه تصويت").click(); // WebKit بيعتبر الـ checkbox مش ثابت
  await expect(page.getByLabel(/فيه تصويت/)).toBeChecked();
  await page.getByLabel("اختيار ١").fill("آدم");
  await page.getByLabel("اختيار ٢").fill("نوح");
  await page.getByLabel(/زرار «ابدأ»/).selectOption("quran");
  await page.getByRole("button", { name: "معاينة" }).click();
  await expect(page.getByRole("dialog", { name: /عند يوسف/ })).toContainText("عندك ٤٢ نجمة");
  await page.getByRole("button", { name: "تمام" }).click();
  await page.getByRole("button", { name: "انشر الإعلان" }).click();
  await expect.poll(() => calls.find((c) => c.action === "sendMessage")).toMatchObject({ kind: "ann", audience: "student", title: "تحدي الأسبوع يا {الاسم}", body: "عندك {النجوم} نجمة",
    link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", skip: 10, poll: ["آدم", "نوح"], cta: "quran", push: true });
  const sent = calls.find((c) => c.action === "sendMessage")!;
  expect(Number(sent.ends_at) - Date.now()).toBeGreaterThan(6.9 * 864e5);
  const stats = page.getByRole("region", { name: "اللي اتبعت" });
  await expect(stats).toContainText("شافها ٥ من ١٢");
  await expect(stats.getByRole("list", { name: "نتيجة التصويت" })).toContainText("٤ (٨٠٪)");
  await stats.getByRole("button", { name: /ذكّر اللي ما شافوهاش/ }).click();
  await expect.poll(() => calls.find((c) => c.action === "msgRemind")).toMatchObject({ msg_id: "A1" });
  await expect(page.getByRole("checkbox", { name: "نشرة الجمعة" })).toBeChecked();
});

test("رسالة في ميعاد: مواعيد بعد الصلاة جاهزة، والإرسال بيتجدول", async ({ page }) => {
  const calls = await mock(page, SA);
  await page.goto("/Serah/teacher/send-message/");
  await page.getByLabel("الرسالة").fill("صباح الخير يا {الاسم}");
  await page.getByRole("radio", { name: /في ميعاد/ }).click();
  await page.getByRole("group", { name: "مواعيد جاهزة" }).getByRole("button").first().click();
  await expect(page.getByLabel("ميعاد الإرسال")).not.toHaveValue("");
  await page.getByRole("button", { name: "جدول" }).click();
  await expect.poll(() => calls.find((c) => c.action === "sendMessage")).toMatchObject({ kind: "msg", body: "صباح الخير يا {الاسم}" });
  expect(Number(calls.find((c) => c.action === "sendMessage")!.starts_at)).toBeGreaterThan(Date.now());
});

const KIDS = [
  { user_id: "S1", name: "يوسف", avatar: "🦁", gender: "m", days: { [today()]: ["fajr", "dhuhr", "asr", "maghrib", "isha"] }, starred: false },
  { user_id: "S2", name: "مريم", avatar: "🎀", gender: "f", days: { [today()]: ["fajr"] }, starred: false },
];
test("صلاة الأطفال: المعلمة تشوف من غير نجوم، والأدمن تحفّز واحد أو كل اللي صلّوا الخمس", async ({ page }) => {
  await mock(page, TEACHER, { kids: KIDS });
  await page.goto("/Serah/teacher/kids-prayer/");
  await expect(page.getByRole("list", { name: "صلاة الأطفال" })).toContainText("يوسف");
  await expect(page.getByLabel("صلوات مريم").getByLabel("الفجر ✓")).toBeVisible();
  await expect(page.getByRole("button", { name: /نجمة تحفيز/ })).toHaveCount(0);
  await page.getByRole("radio", { name: "الأسبوع" }).click();
  await expect(page.getByRole("table", { name: "صلاة الأطفال في الأسبوع" })).toContainText("يوسف");
});

test("صلاة الأطفال: الأدمن تبعت نجمة تحفيز", async ({ page }) => {
  const calls = await mock(page, ADMIN, { kids: KIDS });
  await page.goto("/Serah/teacher/kids-prayer/");
  await page.getByRole("button", { name: "نجمة تحفيز لـ مريم" }).click();
  await expect.poll(() => calls.find((c) => c.action === "prayerStar")).toMatchObject({ user_ids: ["S2"] });
  await page.getByRole("button", { name: /كل اللي صلّوا الخمس/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "ابعت" }).click();
  await expect.poll(() => calls.filter((c) => c.action === "prayerStar").length).toBe(2);
  expect(calls.filter((c) => c.action === "prayerStar")[1]).toMatchObject({ user_ids: ["S1"] });
});
