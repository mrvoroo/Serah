import { test, expect, type Page, type Route } from "@playwright/test";

// المحاضرات المباشرة (المرحلة 9): المعلمة تبدأ بضغطة وتنهي بضغطة (تسجيل + حضور)، والأدمن تضيف المواعيد، والطفل يدخل بضغطة
test.use({ timezoneId: "Asia/Riyadh", locale: "ar-SA" });

type Call = { action: string; [k: string]: unknown };
const ADMIN = { user_id: "T1", name: "المعلمة", role: "admin", class_id: "C1", avatar: "" };
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "🌟", gender: "m" };
const ROOM = { live_id: "V1", domain: "live.example.com", room: "muntahaabc", jwt: "h.b.s", title: "قصة يوسف", started_at: "2026-11-07T07:00:00Z" };

async function mock(page: Page, user: object, opts: { live?: boolean; endedOnBeat?: boolean; serverRec?: boolean; slowEnd?: boolean; slotSoon?: boolean; kidHere?: boolean } = {}) {
  const calls: Call[] = [];
  let live = !!opts.live, ended = false, rec = "on";
  const CLASSES: Record<string, string> = { C1: "فصل البراعم", C2: "فصل الزهور" };
  await page.clock.setFixedTime(new Date("2026-11-07T10:00:00+03:00")); // السبت
  await page.route(/script\.google\.com\/macros/, async (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    calls.push(b);
    if (b.action === "liveEnd" && opts.slowEnd) await new Promise((res) => setTimeout(res, 1500));
    const state = { ready: true, serverRec: !!opts.serverRec, recOn: !!opts.serverRec && live && calls.filter((c) => c.action === "liveState").length > 2, domain: "live.example.com", live: live ? { ...ROOM, status: "live", ended_at: "", lecture_id: "", teacher: "أ. المعلمة", rec_state: rec } : null,
      class_id: String(b.class_id || "C1"), class_name: CLASSES[String(b.class_id || "C1")],
      slots: [{ slot_id: "W1", title: "قصص الأنبياء", week_min: opts.slotSoon ? 6 * 1440 + 11 * 60 : 3720, minutes: 60 }], recent: [...(ended ? [{ ...ROOM, status: "ended", ended_at: "x", lecture_id: "L10", teacher: "", present: 1, partial: 0 }] : []), { ...ROOM, live_id: "V0", title: "قصة نوح", status: "ended", ended_at: "x", lecture_id: "L9", teacher: "", present: 3, partial: 1 }] };
    const data = b.action === "liveState" ? state
      : b.action === "liveStart" ? (live = true, rec = b.rec === false ? "none" : "on", { ...ROOM, title: String(b.title || ROOM.title), fresh: true, mine: true, rec_state: rec })
      : b.action === "liveRec" ? (rec = ({ start: "on", pause: "paused", resume: "on", stop: "done" } as Record<string, string>)[String(b.op)], { rec_state: rec })
      : b.action === "liveNudge" ? { sent: true }
      : b.action === "liveSlotDelete" ? true
      : b.action === "classes" ? Object.entries(CLASSES).map(([class_id, name]) => ({ class_id, name, join_code: "X", teacher_id: "", teacher: "", teachers: [], kids: 2, lectures: 0, published: 0 }))
      : b.action === "dashboard" ? { kids: 2, lectures: 1, published: 1, drafts: 0, attendanceRate: 0, totalPoints: 0, perLecture: [], days: [], top: [], recent: [], newSuggestions: 0 }
      : b.action === "liveJoin" ? { ...ROOM, mine: false }
      : b.action === "liveEnd" ? (live = false, ended = true, { ended: true, lecture_id: b.audio_file_id ? "L10" : undefined })
      : b.action === "liveAttach" ? { lecture_id: "L10" }
      : b.action === "liveBeat" ? (opts.endedOnBeat ? (live = false, { ended: true }) : { seconds: 0 })
      : b.action === "liveAttendance" ? [{ user_id: "S1", name: "يوسف", avatar: "🌟", seconds: 1500, status: opts.kidHere ? "here" : "present", override: false }, { user_id: "S2", name: "مريم", avatar: "🌙", seconds: 0, status: "absent", override: false }]
      : b.action === "startUpload" ? { uploadUrl: "https://upload.test/session" }
      : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 2 }
      // الرحلة خلصت ترحيبها (نافذة الترحيب ما تغطيش الصفحة في الاختبار)
      : b.action === "tourGet" ? { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  // مكتبة Jitsi وهمية: تحفظ الإعدادات وتعلن الدخول فورًا
  await page.route("https://live.example.com/external_api.js", (route) => route.fulfill({ contentType: "text/javascript", body: `
    window.JitsiMeetExternalAPI = function (domain, o) { window.__jitsi = { domain, o }; const l = {}; this.addListener = (e, f) => { l[e] = f; if (e === 'videoConferenceJoined') setTimeout(f, 50); };
      this.dispose = () => { window.__jitsiDisposed = true; }; this.executeCommand = (c) => { if (c === 'endConference' && l.readyToClose) setTimeout(l.readyToClose, 20); }; o.parentNode.textContent = 'ROOM'; };` }));
  // رفع درايف وهمي: الأجزاء ترجع 308 والأخير يرجع المعرّف
  await page.route("https://upload.test/**", (route) => {
    const r = route.request().headers()["content-range"] || "";
    return /\/\*$/.test(r) ? route.fulfill({ status: 308 }) : route.fulfill({ contentType: "application/json", body: JSON.stringify({ id: "rec-file" }) });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, user);
  return calls;
}
// ملء الشاشة الحقيقي بيمنع تدوير الشاشة في الاختبار: نسجل الطلب بس، ونختبر الغطاء اللي بيملا الشاشة (زي الآيفون)
async function fakeFullscreen(page: Page) {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = function () { (window as unknown as { __fsReq?: number }).__fsReq = 1; return Promise.resolve(); }; });
}
// مايك وهمي (نغمة) حتى يعمل التسجيل في المتصفح الآلي
async function fakeMic(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; };
  });
}

test("المعلمة: ضغطة تبدأ المحاضرة والتسجيل، وضغطة تنهيها فيترفع التسجيل ويظهر الحضور", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "التسجيل بمايك وهمي على كروم");
  const calls = await mock(page, ADMIN);
  await fakeMic(page);
  await page.goto("/Serah/teacher/s/lessons/");
  await page.getByRole("link", { name: /المحاضرة المباشرة/ }).click();
  await expect(page.getByRole("heading", { name: "المحاضرة المباشرة" })).toBeVisible();
  await expect(page.getByText(/المحاضرة الجاية: الثلاثاء/)).toBeVisible();
  await page.getByLabel("عنوان المحاضرة").fill("قصة يوسف");
  await page.getByRole("button", { name: "ابدئي المحاضرة الآن" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
  expect(calls.find((c) => c.action === "liveStart")).toMatchObject({ title: "قصة يوسف" });
  const o = await page.evaluate(() => (window as unknown as { __jitsi: { o: { roomName: string; jwt: string; configOverwrite: { toolbarButtons: string[]; disableDeepLinking: boolean } } } }).__jitsi.o);
  expect(o.roomName).toBe("muntahaabc"); expect(o.jwt).toBe("h.b.s"); expect(o.configOverwrite.disableDeepLinking).toBe(true);
  expect(o.configOverwrite.toolbarButtons).toContain("mute-everyone");
  await expect(page.getByText(/التسجيل شغال/)).toBeVisible();
  await page.getByRole("button", { name: "إنهاء المحاضرة" }).click();
  await page.getByRole("button", { name: "نعم، إنهاء" }).click();
  await expect(page.getByText("تمت المحاضرة بحمد الله")).toBeVisible();
  await expect(page.getByText(/التسجيل وصل للمعلمة الأدمن/)).toBeVisible();
  expect(calls.find((c) => c.action === "liveEnd")).toMatchObject({ live_id: "V1" });
  expect(calls.find((c) => c.action === "liveAttach")).toMatchObject({ live_id: "V1", audio_file_id: "rec-file" });
  await expect(page.getByRole("list", { name: "حضور قصة يوسف" }).getByRole("combobox", { name: "حالة مريم" })).toHaveValue("absent");
});

test("التسجيل من السيرفر: جهاز المعلمة ما يسجلش، وتشوف حالة مسجّل السيرفر، والتسجيل يوصل مسودة بعد الإنهاء", async ({ page }) => {
  const calls = await mock(page, ADMIN, { serverRec: true });
  await page.goto("/Serah/teacher/live/");
  await expect(page.getByText(/التسجيل بيتعمل تلقائيًا من السيرفر/)).toBeVisible();
  await page.getByRole("button", { name: "ابدئي المحاضرة الآن" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
  await expect(page.getByTestId("srv-rec")).toContainText(/التسجيل (هيبدأ|شغال)/);
  await expect(page.getByTestId("srv-rec")).toHaveText(/التسجيل شغال/, { timeout: 40000 });
  expect(calls.some((c) => c.action === "startUpload")).toBe(false); // مفيش تسجيل من المتصفح
  await page.getByRole("button", { name: "إنهاء المحاضرة" }).click();
  await page.getByRole("button", { name: "نعم، إنهاء" }).click();
  await expect(page.getByText(/التسجيل بيتجهز، وهيوصل للمعلمة الأدمن كمسودة/)).toBeVisible();
  expect(calls.some((c) => c.action === "liveAttach")).toBe(false);
});

test("الأدمن تضيف موعدًا أسبوعيًا بتوقيت جهازها، وكشف حضور محاضرة سابقة يتعدل", async ({ page }) => {
  const calls = await mock(page, ADMIN);
  await page.goto("/Serah/teacher/live/");
  await expect(page.getByRole("list", { name: "مواعيد المحاضرات" })).toContainText("قصص الأنبياء");
  await page.getByLabel("العنوان").fill("تجويد");
  await page.getByLabel("اليوم").selectOption({ label: "الثلاثاء" });
  await page.getByLabel("الساعة").fill("17:00");
  await page.getByRole("button", { name: "إضافة موعد" }).click();
  // الموعد يُحفظ بالتوقيت المحلي ومنطقة الجهاز (لا يتحرك مع التوقيت الصيفي)
  await expect.poll(() => calls.find((c) => c.action === "liveSlotSave")).toMatchObject({ title: "تجويد", week_min: 2 * 1440 + 17 * 60, minutes: 60, tz: "Asia/Riyadh" });
  await page.getByRole("button", { name: /قصة نوح/ }).click();
  await page.getByRole("combobox", { name: "حالة مريم" }).selectOption("partial");
  await expect.poll(() => calls.find((c) => c.action === "liveSetAttend")).toMatchObject({ live_id: "V0", user_id: "S2", status: "partial" });
});

test("الطفل: شريط «المحاضرة شغالة» في الرئيسية، وضغطة للدخول بالمايك مقفول، ونبضة حضور، ثم «انتهت المحاضرة»", async ({ page }) => {
  const calls = await mock(page, KID, { live: true, endedOnBeat: false });
  await page.goto("/Serah/kid/");
  await page.getByRole("link", { name: /المحاضرة شغالة الآن/ }).click();
  await expect(page.getByRole("heading", { name: "قصة يوسف" })).toBeVisible();
  await page.getByRole("button", { name: "ادخل المحاضرة" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
  const o = await page.evaluate(() => (window as unknown as { __jitsi: { o: { configOverwrite: { toolbarButtons: string[]; startWithAudioMuted: boolean } } } }).__jitsi.o);
  expect(o.configOverwrite.startWithAudioMuted).toBe(true);
  expect(o.configOverwrite.toolbarButtons).not.toContain("camera");
  await expect.poll(() => calls.filter((c) => c.action === "liveBeat").length).toBeGreaterThanOrEqual(1);
  expect(calls.find((c) => c.action === "liveBeat")).toMatchObject({ live_id: "V1" });
  await page.getByRole("button", { name: "خروج من المحاضرة" }).click();
  await expect(page.getByRole("button", { name: "ادخل المحاضرة" })).toBeVisible();
});

test("الطفل: لما المعلمة تنهي، النبضة ترجع «انتهت» وتظهر رسالة الختام", async ({ page }) => {
  await mock(page, KID, { live: true, endedOnBeat: true });
  await page.goto("/Serah/kid/live/");
  await page.getByRole("button", { name: "ادخل المحاضرة" }).click();
  await expect(page.getByText(/انتهت المحاضرة، جزاك الله خيرًا/)).toBeVisible();
});

test("الطفل بدون محاضرة: يظهر الموعد الجاي ورابط المسجلة", async ({ page }) => {
  await mock(page, KID);
  await page.goto("/Serah/kid/live/");
  await expect(page.getByText(/المحاضرة الجاية: الثلاثاء/)).toBeVisible();
  await expect(page.getByRole("link", { name: /المحاضرات المسجلة/ })).toBeVisible();
});

test("المعلمة: تكبير الشاشة يملا الشاشة بالطول والعرض من غير ما الغرفة تعيد الاتصال، و«خروج» يطلعها من غير ما ينهي", async ({ page }) => {
  const calls = await mock(page, ADMIN, { serverRec: true });
  await fakeFullscreen(page);
  await page.goto("/Serah/teacher/live/");
  await page.getByRole("button", { name: "ابدئي المحاضرة الآن" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
  const stage = page.getByTestId("live-stage");
  await page.getByRole("button", { name: "تكبير الشاشة" }).click();
  await expect(stage).toHaveAttribute("data-full", "1");
  const fills = async () => {
    const v = page.viewportSize()!; const b = (await stage.boundingBox())!; const room = (await page.getByTestId("jitsi-box").boundingBox())!;
    expect(Math.abs(b.width - v.width)).toBeLessThan(2); expect(Math.abs(b.height - v.height)).toBeLessThan(2);
    expect(room.height).toBeGreaterThan(v.height * 0.6); // الغرفة واخدة الشاشة تقريبًا كلها تحت الشريط
  };
  await fills();
  const v = page.viewportSize()!;
  await page.setViewportSize({ width: v.height, height: v.width }); // الوضع العرضي
  await fills();
  await page.setViewportSize(v);
  await page.getByRole("button", { name: "تصغير الشاشة" }).click();
  await expect(stage).not.toHaveAttribute("data-full", "1");
  expect(await page.evaluate(() => (window as unknown as { __jitsiDisposed?: boolean }).__jitsiDisposed)).toBeFalsy();
  await page.getByRole("button", { name: "خروج من المحاضرة" }).click();
  await expect(page.getByRole("button", { name: "العودة للمحاضرة" })).toBeVisible();
  expect(calls.some((c) => c.action === "liveEnd")).toBe(false);
  await page.getByRole("button", { name: "العودة للمحاضرة" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
});

test("المعلمة: «إنهاء» من الشاشة المكبرة بيلف لحد ما يخلص، والنافذة تتقفل وما ترجعش تاني", async ({ page }) => {
  await mock(page, ADMIN, { serverRec: true, slowEnd: true });
  await page.goto("/Serah/teacher/live/");
  await page.getByRole("button", { name: "ابدئي المحاضرة الآن" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
  await page.getByRole("button", { name: "تكبير الشاشة" }).click();
  await page.getByRole("button", { name: "إنهاء المحاضرة" }).click();
  await page.getByRole("button", { name: "نعم، إنهاء" }).click();
  await expect(page.getByRole("button", { name: /جارٍ الإنهاء/ })).toBeVisible();
  await expect(page.getByText("تمت المحاضرة بحمد الله")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("الطفل: تكبير الشاشة على الموبايل بالعرض والطول، وزر الخروج", async ({ page }) => {
  await mock(page, KID, { live: true });
  await fakeFullscreen(page);
  await page.goto("/Serah/kid/live/");
  await page.getByRole("button", { name: "ادخل المحاضرة" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
  const stage = page.getByTestId("live-stage");
  await page.getByRole("button", { name: "تكبير الشاشة" }).click();
  for (const flip of [false, true]) {
    const v = page.viewportSize()!;
    if (flip) await page.setViewportSize({ width: v.height, height: v.width });
    const now = page.viewportSize()!, b = (await stage.boundingBox())!;
    expect(Math.abs(b.width - now.width)).toBeLessThan(2); expect(Math.abs(b.height - now.height)).toBeLessThan(2);
    await expect(page.getByRole("button", { name: "خروج من المحاضرة" })).toBeInViewport();
  }
  await page.getByRole("button", { name: "خروج من المحاضرة" }).click();
  await expect(page.getByRole("button", { name: "ادخل المحاضرة" })).toBeVisible();
});

test("الأدمن تختار الفصل، واسم المحاضرة والفصل واضحين فوق، وأزرار التسجيل (ابدئي/إيقاف مؤقت/استكمال/إنهاء بتأكيد)", async ({ page }) => {
  const calls = await mock(page, ADMIN, { serverRec: true });
  await page.goto("/Serah/teacher/live/");
  await page.getByLabel("اختيار الفصل").selectOption("C2");
  await expect.poll(() => calls.filter((c) => c.action === "liveState").some((c) => c.class_id === "C2")).toBe(true);
  await page.getByLabel("عنوان المحاضرة").fill("تجويد");
  // نضغط على نص الاختيار (زي المستخدمة): على WebKit لينكس شريط التمرير بيزحزح الرسم 12px فالمربع الصغير (20px) يفشل فحص Playwright
  await page.getByText("ابدئي التسجيل مع بداية المحاضرة").click();
  await expect(page.getByLabel("ابدئي التسجيل مع بداية المحاضرة")).not.toBeChecked();
  await page.getByRole("button", { name: "ابدئي المحاضرة الآن" }).click();
  expect(calls.find((c) => c.action === "liveStart")).toMatchObject({ class_id: "C2", title: "تجويد", rec: false });
  await expect(page.getByTestId("live-title")).toHaveText("تجويد");
  await expect(page.getByTestId("live-class")).toHaveText("فصل الزهور");
  await expect(page.getByTestId("srv-rec")).toHaveText(/التسجيل مش شغال/);
  await page.getByRole("button", { name: "ابدئي التسجيل", exact: true }).click();
  await expect.poll(() => calls.find((c) => c.action === "liveRec")).toMatchObject({ live_id: "V1", op: "start" });
  await expect(page.getByTestId("srv-rec")).toHaveText(/التسجيل (هيبدأ|شغال)/);
  await page.getByRole("button", { name: "إيقاف مؤقت" }).click();
  await expect(page.getByTestId("srv-rec")).toHaveText(/متوقف مؤقتًا/);
  await page.getByRole("button", { name: "استكمال التسجيل" }).first().click();
  await expect(page.getByTestId("srv-rec")).toHaveText(/التسجيل (هيبدأ|شغال)/);
  await page.getByRole("button", { name: "إنهاء التسجيل" }).click();
  await expect(page.getByRole("dialog")).toContainText("المحاضرة نفسها هتكمل عادي");
  await page.getByRole("button", { name: "نعم، إنهاء التسجيل" }).click();
  await expect(page.getByTestId("srv-rec")).toHaveText(/التسجيل خلص/);
  expect(calls.filter((c) => c.action === "liveRec").map((c) => c.op)).toEqual(["start", "pause", "resume", "stop"]);
  await expect(page.getByRole("button", { name: "ابدئي التسجيل", exact: true })).toHaveCount(0);
});

test("قائمة أطفال الفصل وقت المحاضرة: زرار «نبّهيه» يبعت إشعار للطفل المتأخر", async ({ page }) => {
  const calls = await mock(page, ADMIN, { serverRec: true, kidHere: true });
  await page.goto("/Serah/teacher/live/");
  await page.getByRole("button", { name: "ابدئي المحاضرة الآن" }).click();
  const kids = page.getByRole("list", { name: "أطفال الفصل في المحاضرة" });
  await expect(kids.getByText("يوسف")).toBeVisible();
  await expect(kids.getByText("موجود")).toBeVisible();
  await kids.getByRole("button", { name: "نبّهي مريم يدخل المحاضرة" }).click();
  await expect.poll(() => calls.find((c) => c.action === "liveNudge")).toMatchObject({ live_id: "V1", user_id: "S2" });
  await expect(kids.getByRole("button", { name: "نبّهي مريم يدخل المحاضرة" })).toContainText("اتبعت");
});

test("حذف موعد محتاج تأكيد", async ({ page }) => {
  const calls = await mock(page, ADMIN);
  await page.goto("/Serah/teacher/live/");
  await page.getByRole("button", { name: "حذف موعد قصص الأنبياء" }).click();
  await expect(page.getByRole("dialog")).toContainText("حذف موعد «قصص الأنبياء»؟");
  await page.getByRole("button", { name: "رجوع" }).click();
  expect(calls.some((c) => c.action === "liveSlotDelete")).toBe(false);
  await page.getByRole("button", { name: "حذف موعد قصص الأنبياء" }).click();
  await page.getByRole("button", { name: "نعم، احذفي" }).click();
  await expect.poll(() => calls.find((c) => c.action === "liveSlotDelete")).toMatchObject({ slot_id: "W1" });
});

test("الرئيسية: محاضرة مجدولة النهارده تظهر بوضوح، وضغطة واحدة تبدأها بعنوانها", async ({ page }) => {
  const calls = await mock(page, ADMIN, { serverRec: true, slotSoon: true });
  await page.goto("/Serah/teacher/");
  const card = page.getByTestId("live-home-card");
  await expect(card).toContainText("قصص الأنبياء");
  await expect(card).toContainText("النهارده");
  await expect(card).toContainText("فصل البراعم");
  await card.getByRole("link", { name: "ابدئي المحاضرة الآن" }).click();
  await expect(page.getByTestId("jitsi-box")).toHaveText("ROOM");
  expect(calls.find((c) => c.action === "liveStart")).toMatchObject({ title: "قصص الأنبياء" });
  await expect(page.getByTestId("live-title")).toHaveText("قصص الأنبياء");
});
