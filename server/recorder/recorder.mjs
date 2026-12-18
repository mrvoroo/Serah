// مسجّل المحاضرات المباشرة (بيشتغل على سيرفر المحاضرات نفسه)
// - كل ١٥ ثانية يسأل المنصة: إيه المحاضرات الجارية؟ (recRooms) — الطلبات موقّعة بالسر المشترك، والسر ما يتبعتش
// - يدخل كل محاضرة كمستمع باسم «🎙️ التسجيل» ويسجل صوت كل المشاركين (المعلمة والأطفال) — فالتسجيل ما يعتمدش على جهاز المعلمة
// - لما المحاضرة تخلص: يحوّل التسجيل m4a (بيشتغل على كل الأجهزة)، يرفعه لدرايف (recUpload)، ويخليه محاضرة «مسودة» (recDone)
// - لو حصل انقطاع، كل دخول بيبقى جزء لوحده، وفي الآخر الأجزاء بتتجمع. والملفات اللي لسه ما اترفعتش بتتحفظ وتترفع بعد أي إعادة تشغيل
import { chromium } from "playwright";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const cfg = JSON.parse(fs.readFileSync(process.env.REC_CONFIG || "/config/recorder.json", "utf8")); // { api, secret }
const DATA = process.env.REC_DATA || "/data";
// وقت المحاضرة بنسأل كل ٦ ثواني (عشان «إيقاف مؤقت» من المعلمة يتنفذ بسرعة)، ومن غير محاضرات كل ١٥
const POLL_MS = 15000, POLL_ACTIVE_MS = 6000, BEAT_MS = 30000;
fs.mkdirSync(DATA, { recursive: true });
const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sign(action, live_id = "") {
  const ts = Math.floor(Date.now() / 1000);
  return { ts, live_id, sig: crypto.createHmac("sha256", cfg.secret).update(`${action}:${ts}:${live_id}`).digest("hex") };
}
async function call(action, live_id = "", extra = {}) {
  const res = await fetch(cfg.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, ...sign(action, live_id), ...extra }), redirect: "follow" });
  const j = await res.json();
  if (!j.ok) throw new Error(`${action}: ${j.error}`);
  return j.data;
}

// نبلّغ المنصة بمرحلة التسجيل أو المشكلة (المعلمة تشوفها في صفحة المحاضرات) — فشل التبليغ نفسه ما يوقفش حاجة
const note = (id, n) => call("recNote", id, { note: String(n).slice(0, 190) }).catch((e) => log("note", id, e.message));

let browser = null;
async function getBrowser() {
  if (browser?.isConnected()) return browser;
  browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=/app/silence.wav", "--autoplay-policy=no-user-gesture-required", "--disable-dev-shm-usage"] });
  return browser;
}

// ===== جلسة تسجيل لمحاضرة واحدة =====
const active = new Map(); // live_id -> session
const dirOf = (id) => path.join(DATA, id.replace(/[^A-Za-z0-9_-]/g, ""));

async function startRecording(r, domain) {
  const dir = dirOf(r.live_id); fs.mkdirSync(dir, { recursive: true });
  const meta = { live_id: r.live_id, title: r.title, started_at: r.started_at };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta));
  const s = { id: r.live_id, dir, r, domain, page: null, ctx: null, seg: 0, stopping: false, lastBeat: 0, joinedAt: 0, paused: !!r.paused, isPaused: false };
  active.set(r.live_id, s);
  await join(s);
}

async function join(s) {
  s.joining = true;
  try { await joinRoom(s); } finally { s.joining = false; }
}
async function joinRoom(s) {
  s.seg = fs.readdirSync(s.dir).filter((f) => /^seg-\d+\.webm$/.test(f)).length + 1;
  const file = path.join(s.dir, `seg-${s.seg}.webm`);
  const b = await getBrowser();
  s.ctx = await b.newContext({ permissions: ["microphone"] });
  const page = s.page = await s.ctx.newPage();
  await page.exposeFunction("recChunk", (b64) => { fs.appendFileSync(file, Buffer.from(b64, "base64")); });
  page.on("crash", () => log("page crashed", s.id));
  const hash = ["config.prejoinConfig.enabled=false", "config.startWithAudioMuted=true", "config.startWithVideoMuted=true", "config.startAudioOnly=true",
    "config.channelLastN=0", "config.p2p.enabled=false", "config.disableDeepLinking=true", "config.notifications=[]"].join("&");
  await page.goto(`https://${s.domain}/${encodeURIComponent(s.r.room)}?jwt=${s.r.jwt}#${hash}`, { timeout: 60000 });
  await page.waitForFunction(() => { try { return !!APP.conference._room && APP.conference.isJoined(); } catch { return false; } }, null, { timeout: 60000 });
  // نسجل الأصوات الجاية من المشاركين بس (المسجّل نفسه صامت)، ممزوجة في مسار واحد
  await page.evaluate(() => {
    const ac = new AudioContext({ sampleRate: 48000 }), dest = ac.createMediaStreamDestination(), seen = new Set();
    const add = (t) => {
      try {
        if (!t || t.isLocal() || t.getType() !== "audio" || seen.has(t.getId())) return;
        seen.add(t.getId());
        ac.createMediaStreamSource(new MediaStream([t.getTrack()])).connect(dest);
      } catch (e) { console.log("track", e); }
    };
    const room = APP.conference._room;
    room.getParticipants().forEach((p) => p.getTracks().forEach(add));
    room.on(JitsiMeetJS.events.conference.TRACK_ADDED, add);
    const mr = new MediaRecorder(dest.stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 64000 });
    mr.ondataavailable = async (e) => {
      if (!e.data.size) return;
      const u = new Uint8Array(await e.data.arrayBuffer()); let bin = "";
      for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      await window.recChunk(btoa(bin));
    };
    mr.start(5000); ac.resume();
    window.__recStop = () => new Promise((res) => { mr.onstop = () => setTimeout(res, 300); if (mr.state === "inactive") res(); else mr.stop(); });
    // إيقاف مؤقت من المعلمة: الوقت ده ما يتسجلش خالص (ولا يتحسب في مدة التسجيل)
    window.__recPause = (on) => { try { if (on && mr.state === "recording") mr.pause(); else if (!on && mr.state === "paused") mr.resume(); } catch (e) { console.log("pause", e); } return mr.state === "paused"; };
    window.__recAlive = () => { try { return APP.conference.isJoined(); } catch { return false; } };
  });
  s.joinedAt = Date.now(); s.isPaused = false;
  log("recording", s.id, "segment", s.seg);
  if (s.seg === 1) note(s.id, "joined");
}

async function leave(s) {
  try { await s.page?.evaluate(() => window.__recStop && window.__recStop()); await sleep(800); } catch { /* الصفحة وقعت */ }
  try { await s.ctx?.close(); } catch { /* لا شيء */ }
  s.page = null; s.ctx = null;
}

async function tick(s) {
  if (s.stopping || s.joining) return;
  // الغرفة وقعت أو الاتصال اتقطع: نقفل الجزء ده وندخل تاني بجزء جديد
  let alive = false;
  try { alive = await s.page.evaluate(() => window.__recAlive && window.__recAlive()); } catch { alive = false; }
  if (!alive) { log("rejoin", s.id); await leave(s); try { await join(s); } catch (e) { log("rejoin failed", s.id, e.message); } }
  if (s.page && s.paused !== s.isPaused) {
    try { s.isPaused = await s.page.evaluate((on) => window.__recPause(on), s.paused); log(s.isPaused ? "paused" : "resumed", s.id); } catch (e) { log("pause failed", s.id, e.message); }
  }
  if (Date.now() - s.lastBeat > BEAT_MS) {
    s.lastBeat = Date.now();
    try { const b = await call("recBeat", s.id); if (!b.live) await finish(s); } catch (e) { log("beat", s.id, e.message); }
  }
}

async function finish(s) {
  if (s.stopping) return; s.stopping = true;
  await leave(s);
  active.delete(s.id);
  fs.writeFileSync(path.join(s.dir, "ended"), "1");
  log("ended", s.id);
  upload(s.dir).catch((e) => log("upload later", s.id, e.message));
}

// ===== التحويل والرفع =====
async function upload(dir) {
  if (fs.existsSync(path.join(dir, "uploading"))) return;
  fs.writeFileSync(path.join(dir, "uploading"), "1");
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8"));
    const segs = fs.readdirSync(dir).filter((f) => /^seg-\d+\.webm$/.test(f) && fs.statSync(path.join(dir, f)).size > 2000)
      .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
    if (!segs.length) { log("no audio, skipping", meta.live_id); await note(meta.live_id, "noaudio"); fs.rmSync(dir, { recursive: true, force: true }); return; }
    await note(meta.live_id, "uploading");
    const out = path.join(dir, "lecture.m4a");
    if (!fs.existsSync(out)) {
      const ins = segs.flatMap((f) => ["-i", path.join(dir, f)]);
      const filter = segs.map((_, i) => `[${i}:a]`).join("") + `concat=n=${segs.length}:v=0:a=1[a]`;
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...ins, "-filter_complex", filter, "-map", "[a]", "-ac", "1", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", out + ".tmp.m4a"]);
      fs.renameSync(out + ".tmp.m4a", out);
    }
    const dur = Math.round(Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", out]).toString().trim()) || 0);
    let fileId = fs.existsSync(path.join(dir, "file_id")) ? fs.readFileSync(path.join(dir, "file_id"), "utf8").trim() : "";
    if (!fileId) {
      const u = await call("recUpload", meta.live_id);
      if (u.done) { log("already attached", meta.live_id); fs.rmSync(dir, { recursive: true, force: true }); return; }
      const bytes = fs.readFileSync(out);
      const res = await fetch(u.uploadUrl, { method: "PUT", headers: { "Content-Type": "audio/mp4", "Content-Length": String(bytes.length) }, body: bytes });
      if (res.status >= 300) throw new Error("drive upload " + res.status);
      fileId = (await res.json()).id;
      fs.writeFileSync(path.join(dir, "file_id"), fileId);
    }
    const d = await call("recDone", meta.live_id, { file_id: fileId, duration_sec: dur });
    log("saved as draft lecture", meta.live_id, d.lecture_id, dur + "s");
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) {
    await note(path.basename(dir), "fail: " + e.message);
    throw e;
  } finally {
    try { fs.rmSync(path.join(dir, "uploading"), { force: true }); } catch { /* لا شيء */ }
  }
}

// تسجيلات قديمة ما اترفعتش (المسجّل اتقفل أو النت وقع)
async function retryPending() {
  for (const d of fs.readdirSync(DATA)) {
    const dir = path.join(DATA, d);
    if (active.has(d) || !fs.existsSync(path.join(dir, "meta.json"))) continue;
    if (fs.existsSync(path.join(dir, "ended")) || !(await stillLive(d))) {
      fs.writeFileSync(path.join(dir, "ended"), "1");
      await upload(dir).catch((e) => log("retry later", d, e.message));
    }
  }
}
let liveIds = new Set();
async function stillLive(id) { return liveIds.has(id); }

async function poll() {
  const r = await call("recRooms");
  liveIds = new Set(r.rooms.map((x) => x.live_id));
  for (const room of r.rooms) {
    if (active.has(room.live_id)) { active.get(room.live_id).paused = !!room.paused; continue; }
    // محاضرة كانت شغالة قبل إعادة التشغيل: نكمل تسجيلها بجزء جديد
    startRecording(room, r.domain).catch((e) => { log("start failed", room.live_id, e.message); note(room.live_id, "fail: start " + e.message); const s = active.get(room.live_id); if (s) leave(s).then(() => active.delete(room.live_id)); });
  }
  for (const s of [...active.values()]) if (!liveIds.has(s.id)) await finish(s);
}

log("recorder up");
let n = 0;
for (;;) {
  try { await poll(); } catch (e) { log("poll", e.message); }
  for (const s of [...active.values()]) await tick(s).catch((e) => log("tick", s.id, e.message));
  if (n++ % 8 === 0) await retryPending().catch((e) => log("pending", e.message));
  await sleep(active.size ? POLL_ACTIVE_MS : POLL_MS);
}
