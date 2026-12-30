// عامل خدمة آمن مع سفاري: لا يتدخل في فتح الصفحات نهائيًا (سفاري يرفض الصفحة لو مرّت بتحويل عبر عامل الخدمة)
// ويخزن فقط الملفات الثابتة (الخطوط، الأيقونات، ملفات الواجهة) لتسريع الفتح. لا يخزن الـ API ولا الصوت.
const V = "serah-v19";
// إعدادات الإشعارات (مفتاح الجهاز ورابط الخلفية ونصوص التذكير) يكتبها التطبيق هنا، ولا تُحذف مع تحديث النسخة
const NOTIFY = "serah-notify";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("message", (e) => { if (e.data === "skip") self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== NOTIFY).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.mode === "navigate") return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (!/\/_next\/static\/|\/3d\/|\/scenes\/|\.(woff2|svg|png|webp)$/.test(u.pathname)) return;
  // لو التحميل فشل (نت ضعيف أو اتقطع على آيفون) نحاول مرة ثانية بدل ما الصورة تفضل مكسورة
  const get = () => fetch(req).catch(() => new Promise((r) => setTimeout(r, 600)).then(() => fetch(req)));
  e.respondWith(caches.open(V).then((c) => c.match(req).then((hit) => hit || get().then((res) => {
    if (res.ok && !res.redirected && res.type === "basic") c.put(req, res.clone());
    return res;
  }))));
});

/* ===== الإشعارات =====
 * الخادم يرسل إشعارًا بلا محتوى، وعامل الخدمة يسحب نوع الرسالة بمفتاح الجهاز (لا يحمل رمز دخول الطفل)
 * ويختار النص من نصوص التذكير المراجَعة (salah.json) التي حفظها التطبيق. */
const BASE = self.registration.scope.replace(/\/$/, "");
// الإعدادات محفوظة بعنوان ثابت؛ ولو الجهاز لسه عليه حفظ قديم بعنوان نسبي (صفحة التطبيق اللي كانت مفتوحة) ندور عليه بآخر الاسم
const readJson = async (c, k) => {
  try {
    let r = await c.match(BASE + "/__notify/" + k);
    if (!r) {
      const old = (await c.keys()).filter((q) => q.url.startsWith(BASE + "/") && new URL(q.url).pathname.endsWith("/" + k)).pop();
      if (old) r = await c.match(old);
    }
    return r ? await r.json() : null;
  } catch { return null; }
};
const pick = (arr, i) => (arr && arr.length ? arr[(i ?? Math.floor(Math.random() * arr.length)) % arr.length] : null);

// إشعار الصلاة: باسم صاحب الجهاز (الطفل بصيغة تحمّسه، والمعلمة بوقار) ومعه حديث صحيح في فضل الصلاة
function prayerText(item, t) {
  const r = t.reminders || {}, who = t.who || {}, pre = item.kind.startsWith("pre:");
  const key = item.kind.slice(pre ? 4 : 2), prayer = (t.names && t.names[key]) || "";
  const url = who.prayerUrl || (who.staff ? "/teacher/prayer/" : "/kid/prayer/");
  const m = r.prayerMsg, list = (r.prayerHadith || []).filter((h) => (h.prayer === key || h.prayer === "any")
    && (h.aud === "all" || (h.aud === "boys" && who.mosque) || (h.aud === "adults" && who.staff)));
  if (!m || !list.length) { // نصوص قديمة محفوظة: الصيغة العامة
    const p = (pre ? r.pre : r.prayer) || { title: pre ? "اقترب وقت صلاة {name}" : "حان وقت صلاة {name}", body: "هيا نتوضأ ونصلي" };
    return { title: p.title.replace("{name}", prayer), body: p.body, url };
  }
  const tpl = (who.staff ? m.staff : m.kid)[pre ? "pre" : "at"];
  let title = tpl.replace("{prayer}", prayer).replace("{name}", who.name || "");
  if (!who.name) title = title.replace(/^،\s*/, "").replace(/ يا !/, "!"); // بدون اسم محفوظ
  const h = pick(list, item.idx);
  const body = (h.text.startsWith("«") ? m.lead : "") + h.text + " (" + h.ref + ")";
  return { title, body, url };
}

// «صليت الظهر؟» بعد الأذان بنصف ساعة: الضغط يفتح جدول الصلاة ليعلّم عليها
function askText(item, t) {
  const who = (t && t.who) || {}, key = item.kind.slice(4), prayer = (t && t.names && t.names[key]) || "";
  const f = who.girl, name = who.name ? " يا " + who.name : "";
  // ظهر الجمعة للأولاد والرجال هو صلاة الجمعة
  const jumua = key === "dhuhr" && !f && new Date().getDay() === 5;
  return { title: (f ? "صلّيتِ " : "صلّيت ") + (jumua ? "الجمعة" : prayer) + name + "؟ 🤲",
    body: f ? "لو صلّيتِ، اضغطي هنا وعلّمي عليها في جدول صلاتك ✅" : "لو صلّيت، اضغط هنا وعلّم عليها في جدول صلاتك ✅",
    url: who.prayerUrl || (who.staff ? "/teacher/prayer/" : "/kid/prayer/") };
}

// أذكار الصباح (am) والمساء (pm) و«ذكر جديد» (azn): للكبار فضل من فضائل الأذكار بمرجعه، وللطفل رسالة تحمّسه (ولد/بنت)
function azkarText(item, t) {
  const a = (t && t.azkar) || {}, who = (t && t.who) || {}, am = item.kind === "am";
  const url = who.azkarUrl || (who.staff ? "/teacher/azkar/" : "/kid/azkar/");
  const kids = (a.kids || {})[who.girl ? "girls" : "boys"] || {};
  if (item.kind === "azn") { const x = pick(kids.new, item.idx) || { title: who.girl ? "ذكر جديد ينتظركِ 🌟" : "ذكر جديد ينتظرك 🌟", body: "افتح أذكارك واقرأه" }; return { title: x.title, body: x.body, url }; }
  if (who.staff) {
    const x = pick((a.adults || {})[item.kind], item.idx);
    if (!x) return { title: am ? "أذكار الصباح 🌅" : "أذكار المساء 🌙", body: "حان وقت أذكارك", url };
    const body = x.ref && (x.body.length + x.ref.length) < 170 ? x.body + " (" + x.ref + ")" : x.body;
    return { title: x.title, body, url };
  }
  const x = pick(kids[item.kind], item.idx) || { title: am ? "أذكار الصباح 🌅" : "أذكار المساء 🌙", body: "هيا نذكر الله ونحصّن أنفسنا بأذكارنا 🤍" };
  return { title: x.title, body: x.body, url };
}

// يسحب الإشعارات من الخلفية بمفتاح الجهاز: لو الشبكة وقعت نحاول مرة تانية.
// لو الرد اتأخر ٢٠ ثانية ما نعيدش: الخلفية بتفضّي الطابور مع أول سحب، فالمحاولة التانية هترجع فاضية
async function pullItems(cfg) {
  for (let i = 0; i < 2; i++) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20e3);
    try {
      const res = await fetch(cfg.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "pullNotices", key: cfg.key }), signal: stop.signal });
      const j = await res.json();
      return j.ok ? j.data.items || [] : [];
    } catch { if (i || stop.signal.aborted) break; await new Promise((r) => setTimeout(r, 1500)); } finally { clearTimeout(timer); }
  }
  return [];
}

function textFor(item, t) {
  const r = (t && t.reminders) || {};
  if (item.title) return { title: item.title, body: item.body || "", url: item.url || "/kid/" };
  if (/^ask:/.test(item.kind)) return askText(item, t);
  if (/^(am|pm|azn)$/.test(item.kind)) return azkarText(item, t);
  if (/^(pre|p):/.test(item.kind)) return prayerText(item, t || {});
  if (item.kind === "duha") { const x = pick(r.duha, item.idx) || { title: "صلاة الضحى", body: "ركعتان من الضحى" }; return { ...x, url: "/kid/prayer/" }; }
  if (item.kind === "fri") { const x = pick(r.friday, item.idx) || { title: "جمعة مباركة", body: "اقرأ سورة الكهف" }; return { ...x, url: "/kid/prayer/" }; }
  const d = pick(r.dhikr, item.idx) || { text: "سبحان الله وبحمده" };
  return { title: "اذكر الله 🤍", body: d.text, url: "/kid/prayer/" };
}

// سفاري على الآيفون ما بيستبدلش الإشعار اللي ليه نفس العلامة (webkit.org/b/258922) وبيعرض الاتنين،
// فنقفل القديم بإيدنا قبل ما نعرض الجديد
async function show(title, opts) {
  try { (await self.registration.getNotifications()).filter((n) => n.tag === opts.tag).forEach((n) => n.close()); } catch { /* نعرض على أي حال */ }
  return self.registration.showNotification(title, opts);
}

// إشعارين وصلوا في نفس اللحظة: واحد ورا التاني، عشان التاني يشوف اللي الأول عرضه
let turn = Promise.resolve();
self.addEventListener("push", (e) => { turn = turn.then(onPush, onPush); e.waitUntil(turn); });

async function onPush() {
  const c = await caches.open(NOTIFY);
  const cfg = (await readJson(c, "cfg")) || {};
  const texts = await readJson(c, "texts");
  // الجهاز ضاع مفتاحه (خروج قديم أو مسح تخزين): ما نقدرش نعرف نص الإشعار. إشعار واحد بعلامة ثابتة يطلب فتح المنصة،
  // وأول ما تتفتح syncPush بيرجّع المفتاح (بدل ما كل إشعار يظهر «سبحان الله وبحمده»)
  if (!cfg.key) {
    return show("إشعارات المنتهى محتاجة تحديث 🔔", { body: "فتح المنصة مرة واحدة بيرجّع الإشعارات زي الأول", dir: "rtl", lang: "ar", tag: "resync",
      icon: BASE + "/brand/icon-192.png", badge: BASE + "/brand/favicon-32.png", data: { url: BASE + "/", at: 0 } });
  }
  // لا نرسل مفتاح الجهاز إلا لخلفية Apps Script الحقيقية
  let items = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(cfg.api || "") ? await pullItems(cfg) : [];
  // لو النص ما وصلش (نت ضعيف أو تأخير): نعرض الموعد المحفوظ في جدول الجهاز اللي حان وقته، وإلا ذكر عام
  // (سفاري يلغي الاشتراك لو وصل إشعار ولم يُعرض شيء)
  // رسالة قديمة اتأخرت في الطابور (أكتر من نص ساعة) ما تتعرضش متأخرة
  const nowS = Date.now() / 1000;
  items = items.filter((it) => !it.ts || it.ts > nowS - 30 * 60);
  if (!items.length) {
    const plan = (await readJson(c, "plan")) || [];
    const hit = plan.filter((e) => e[0] <= nowS + 60 && e[0] > nowS - 15 * 60).pop();
    if (hit) items = [{ kind: hit[1], idx: hit[2], ts: hit[0] }];
    else {
      // مفيش جديد: نعيد عرض آخر إشعار ظاهر بنفس علامته (يحل محله) بدل ما نزوّد إشعار مكرر
      // (سفاري لازم يشوف إشعار مع كل رسالة، وإلا يلغي الاشتراك)
      const shown = (await self.registration.getNotifications()).filter((n) => n.data && n.data.at > Date.now() - 2 * 3600e3).pop();
      if (shown) return show(shown.title, { body: shown.body, dir: "rtl", lang: "ar", tag: shown.tag, silent: true, icon: shown.icon, badge: shown.badge, data: shown.data });
      items = [{ kind: "dhikr" }];
    }
  }
  // التطبيق مفتوح: نبلغ الصفحة لتشغّل نغمة هذا النوع (الإشعار المقفول بصوت الجهاز الافتراضي)
  try {
    const ws = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const last = items[items.length - 1];
    // نافذة واحدة ظاهرة من تطبيقنا فقط (لا تتكرر النغمة مع أكثر من تبويب)
    const w = ws.find((x) => x.visibilityState === "visible" && x.url.startsWith(BASE + "/"));
    if (last && w) w.postMessage({ type: "notify-sound", kind: String(last.kind || "") });
  } catch { /* لا شيء */ }
  await Promise.all(items.slice(-3).map((it, i) => {
    const n = textFor(it, texts);
    return show(n.title, {
      // علامة ثابتة لكل موعد: لو نفس الموعد وصل مرتين، التاني يحل محل الأول بدل ما يتكرر
      body: n.body, dir: "rtl", lang: "ar", tag: it.ts ? it.kind + ":" + it.ts : it.title ? "t:" + it.title + ":" + (it.body || "") : it.kind + ":" + i + ":" + Date.now(),
      icon: BASE + "/brand/icon-192.png", badge: BASE + "/brand/favicon-32.png", data: { url: BASE + n.url, at: Date.now() }
    });
  }));
}

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || BASE + "/kid/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => x.url.startsWith(BASE + "/"));
    if (w) return w.focus().then(() => w.navigate ? w.navigate(url) : null).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
