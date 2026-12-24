import { test, expect, type Page } from "@playwright/test";
import fs from "fs";
import path from "path";

// تشغيل الصوت: مع مفتاح Drive API يستخدم المشغّل رابط googleapis (يدعم التشغيل الجزئي فيعمل على آيفون)،
// والرسالة الصوتية المحوّلة من Ogg إلى WebM تشتغل فعلًا في المشغّل بمدتها الصحيحة

const VOICE_OGG = fs.readFileSync(path.join(__dirname, "..", "..", "backend", "tests", "fixtures", "voice.ogg"));
// نفس دالة التحويل التي تعمل في Apps Script
const code = fs.readFileSync(path.join(__dirname, "..", "..", "backend", "Code.gs"), "utf8");
const muxer = code.slice(code.indexOf("function oggOpusToWebm_"));
// باقي الملف بعد الدالة فيه Object.assign(POLICY/ACTIONS, ...) على مستوى الملف: بدائل فاضية عشان يتنفذ
const oggOpusToWebm = new Function("const POLICY = {}, ACTIONS = {};\n" + muxer + "\nreturn oggOpusToWebm_;")() as (u: Uint8Array) => Uint8Array;
const VOICE_WEBM = Buffer.from(oggOpusToWebm(new Uint8Array(VOICE_OGG)));

const TEACHER = { user_id: "T1", name: "المعلمة", role: "admin", class_id: "C1", avatar: "" };
const LECTURE = { lecture_id: "L1", class_id: "C1", title: "قصة نوح", date: "2026-11-04", audio_file_id: "drv-webm", duration_sec: 3, status: "draft", images: [], imageItems: [], prophet_id: "noah" };

// ملف WAV صامت (تسجيل اتعمل من غير ميكروفون شغال)
function silentWav(sec = 2, rate = 16000) {
  const n = sec * rate, b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

type Opts = { key?: string; drive?: "ok" | "refuse"; file?: Buffer; type?: string; delay?: number; user?: object };
async function mock(page: Page, o: Opts = {}) {
  const log: { t: number; what: string }[] = [], chunks: number[] = [];
  const file = o.file ?? VOICE_WEBM;
  await page.route(/script\.google\.com\/macros/, async (route) => {
    const b = JSON.parse(route.request().postData() || "{}");
    if (b.action === "audioChunk") {
      const start = Number(b.start) || 0, part = file.subarray(start, start + 20000);
      chunks.push(start);
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data: { data: part.toString("base64"), total: file.length, type: o.type ?? "audio/webm" } }) });
    }
    const data = b.action === "config" ? { driveKey: o.key ?? "AIza-test" } : b.action === "lectures" ? [LECTURE] : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.route(/googleapis\.com\/drive\/v3\/files\/|drive\.usercontent\.google\.com/, async (route) => {
    log.push({ t: Date.now(), what: "drive:" + (route.request().headers()["range"] ?? "full") });
    if (o.drive === "refuse") return route.fulfill({ status: 403, contentType: "text/html", body: "<html>Forbidden</html>" });
    if (o.delay) await new Promise((r) => setTimeout(r, o.delay));
    log.push({ t: Date.now(), what: "drive:done" });
    return route.fulfill({ status: 200, headers: { "Content-Type": o.type ?? "audio/webm", "Content-Length": String(file.length), "Access-Control-Allow-Origin": "*" }, body: file });
  });
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); localStorage.removeItem("serah_media_key"); }, o.user ?? TEACHER);
  return { log, chunks };
}
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "🌟" };
// المشغّل بيشتغل فعلًا: الوقت بيتحرك، ومش ساكت (مفيش كتم)، ومدته صح
const playing = (a: HTMLAudioElement) => new Promise<{ t: number; d: number; muted: boolean }>((ok, bad) => {
  const t0 = Date.now();
  const tick = () => { if (a.currentTime > 0.3) return ok({ t: a.currentTime, d: a.duration, muted: a.muted || a.volume === 0 }); if (Date.now() - t0 > 10000) return bad(new Error("not playing: " + a.currentTime + " paused=" + a.paused)); setTimeout(tick, 100); };
  tick();
});

test("المحاضرة في القايمة: ما بتحمّلش قبل الضغط، وبعده بتتحمّل كاملة الأول وبعدين تشتغل بمدتها الصح", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit على ويندوز لا يشغّل أي صوت");
  const { log } = await mock(page, { delay: 1500 });
  await page.goto("/Serah/teacher/lectures/");
  await expect(page.getByTestId("audio-start")).toBeVisible();
  await page.waitForTimeout(800);
  expect(log).toEqual([]); // لا تحميل قبل الضغط
  await page.evaluate(() => { (window as unknown as { __play: number[] }).__play = []; document.addEventListener("play", () => (window as unknown as { __play: number[] }).__play.push(Date.now()), true); });
  await page.getByTestId("audio-start").click();
  await expect(page.getByTestId("audio-loading")).toBeVisible();
  const audio = page.getByTestId("audio");
  await expect(audio).toHaveAttribute("src", /^blob:/, { timeout: 15000 });
  const r = await audio.evaluate(playing);
  expect(r.muted).toBe(false);
  expect(r.d).toBeGreaterThan(2.9); expect(r.d).toBeLessThan(3.1);
  // التشغيل بدأ بعد ما الملف اتحمّل كله، وبطلب واحد كامل (مش حتة حتة)
  const played = await page.evaluate(() => (window as unknown as { __play: number[] }).__play[0]);
  expect(played).toBeGreaterThan(log.find((x) => x.what === "drive:done")!.t);
  expect(log.filter((x) => x.what.startsWith("drive:") && x.what !== "drive:done")).toEqual([{ t: expect.any(Number), what: "drive:full" }]);
});

test("درايف يرفض (تلاوة خاصة مثلًا): يتحمّل كامل من الخلفية على أجزاء وبعدين يشتغل", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit على ويندوز لا يشغّل أي صوت");
  const { chunks } = await mock(page, { drive: "refuse" });
  await page.goto("/Serah/teacher/lectures/");
  await page.getByTestId("audio-start").click();
  const audio = page.getByTestId("audio");
  await expect(audio).toHaveAttribute("src", /^blob:/, { timeout: 15000 });
  expect(chunks).toEqual([0, 20000]);
  const r = await audio.evaluate(playing);
  expect(r.d).toBeGreaterThan(2.9);
});

test("مشغّل الطفل: يدوس تشغيل، يشوف نسبة التحميل، ويشتغل بعد التحميل من غير ما يدوس تاني", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit على ويندوز لا يشغّل أي صوت");
  const { log } = await mock(page, { delay: 1200, user: KID });
  await page.goto("/Serah/kid/lecture/?id=L1");
  const btn = page.getByRole("button", { name: "تشغيل" });
  await expect(btn).toBeVisible();
  await page.waitForTimeout(800);
  expect(log).toEqual([]);
  await btn.click();
  await expect(page.getByTestId("audio-loading")).toContainText("هتشتغل أول ما تخلص");
  const r = await page.locator("audio").evaluate(playing);
  expect(r.d).toBeGreaterThan(2.9); expect(r.d).toBeLessThan(3.1);
  await expect(page.getByRole("button", { name: "إيقاف" })).toBeVisible();
  await expect(page.getByText("تعذّر")).toHaveCount(0);
});

test("تسجيل من المتصفح (زي التلاوة والرسالة الصوتية، من غير مدة مكتوبة): مدته تتصلّح ويشتغل من أول مرة", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit على ويندوز لا يشغّل أي صوت");
  await page.goto("/Serah/");
  // تسجيل حقيقي بـ MediaRecorder لمدة ثانيتين من نغمة
  const b64 = await page.evaluate(async () => {
    const ctx = new AudioContext(), osc = ctx.createOscillator(), dest = ctx.createMediaStreamDestination();
    osc.connect(dest); osc.start();
    const mr = new MediaRecorder(dest.stream, { mimeType: "audio/webm;codecs=opus" }), parts: Blob[] = [];
    mr.ondataavailable = (e) => parts.push(e.data);
    const stopped = new Promise((r) => (mr.onstop = r));
    mr.start(); await new Promise((r) => setTimeout(r, 2000)); mr.stop(); await stopped; osc.stop();
    const buf = new Uint8Array(await new Blob(parts).arrayBuffer());
    let s = ""; buf.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s);
  });
  const rec = Buffer.from(b64, "base64");
  await page.unrouteAll();
  await mock(page, { file: rec, type: "application/octet-stream" });
  await page.goto("/Serah/teacher/lectures/");
  await page.getByTestId("audio-start").click();
  const audio = page.getByTestId("audio");
  await expect(audio).toHaveAttribute("src", /^blob:/, { timeout: 15000 });
  const r = await audio.evaluate(playing);
  expect(Number.isFinite(r.d)).toBe(true);
  expect(r.d).toBeGreaterThan(1.5); expect(r.d).toBeLessThan(2.6);
});

test("تسجيل صامت: يقول إن التسجيل من غير صوت بدل ما يمشي ساكت", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit على ويندوز لا يشغّل أي صوت");
  await mock(page, { file: silentWav(), type: "audio/wav" });
  await page.goto("/Serah/teacher/lectures/");
  await page.getByTestId("audio-start").click();
  await expect(page.getByText("التسجيل ده متسجّل من غير صوت")).toBeVisible();
  await expect(page.getByTestId("audio")).toHaveCount(0);
  await expect(page.getByTestId("audio-start")).toContainText("حاول تاني");
});
