/**
 * منصة رحلة مع الأنبياء — الخلفية (Google Apps Script)
 * قاعدة البيانات: Google Sheets | الملفات: Google Drive
 * الأسرار (توكن البوت وغيره) تُحفظ في Script Properties فقط ولا تُكتب هنا أبدًا.
 */

// رقم النسخة: يزيده سكربت النشر (deploy.ps1) تلقائيًا، ويرجع مع ping للتأكد أن الموقع على أحدث نسخة
const VERSION = 51;

/* ============ 1) هيكل الجداول ============ */
const SCHEMA = {
  Classes:      ['class_id', 'name', 'teacher_id', 'join_code', 'created_at'],
  Users:        ['user_id', 'role', 'name', 'class_id', 'avatar', 'pin_hash', 'city', 'country', 'telegram_id', 'active', 'created_at', 'last_login_at', 'gender'],
  Lectures:     ['lecture_id', 'class_id', 'title', 'date', 'audio_file_id', 'duration_sec', 'status', 'notes', 'created_by', 'created_at', 'prophet_id'],
  LectureImages:['image_id', 'lecture_id', 'sort', 'file_id'],
  Attendance:   ['lecture_id', 'user_id', 'at'],
  // الاختبارات والواجبات (المرحلة 7): الأعمدة الجديدة في آخر كل ورقة حتى يضيفها الترحيل بدون لمس البيانات
  Quizzes:      ['quiz_id', 'class_id', 'lecture_id', 'title', 'status', 'created_at', 'prophet_id', 'created_by', 'updated_at'],
  Questions:    ['question_id', 'quiz_id', 'text', 'opt_a', 'opt_b', 'opt_c', 'opt_d', 'correct', 'points', 'image_file_id', 'sort'],
  Results:      ['quiz_id', 'user_id', 'score', 'total', 'at', 'answers', 'stars'],
  Assignments:  ['assignment_id', 'class_id', 'lecture_id', 'title', 'details', 'due', 'created_at', 'prophet_id', 'created_by', 'helpers'],
  Submissions:  ['sub_id', 'assignment_id', 'user_id', 'status', 'at', 'reviewed_by', 'reviewed_at'],
  // إشعارات داخل المنصة للطفل (مثل: تصحيح سؤال في اختبار حلّه)
  // url: صفحة في حساب الطفل بتتفتح لما يدوس على الإشعار (اختياري)
  Notices:      ['notice_id', 'user_id', 'text', 'at', 'read', 'url'],
  Points:       ['user_id', 'points', 'reason', 'at'],
  Suggestions:  ['id', 'from_user', 'role', 'text', 'audio_file_id', 'status', 'at', 'reply', 'reply_by', 'reply_at'],
  // رسائل المنتهى: من المطوّر/الأدمن لجمهور (الكل، دور، فصل، شخص)، وقراءتها لكل مستخدم
  // الإعلانات (kind=ann) في نفس الجدول: عنوان، لينك، ثواني قبل التخطي، موعد بداية ونهاية (ملّي ثانية)، تثبيت، تصويت، زرار «ابدأ»، رسالة صوتية
  Messages:     ['msg_id', 'kind', 'audience', 'class_id', 'user_id', 'body', 'popup', 'by', 'at', 'ref', 'title', 'link', 'skip', 'starts_at', 'ends_at', 'pinned', 'poll', 'cta', 'audio', 'pushed'],
  MsgReads:     ['key', 'user_id', 'msg_id', 'at'],
  // التصويت في الإعلانات (صوت واحد لكل شخص) والردود السريعة على الرسايل (key = user_id:msg_id)
  MsgVotes:     ['key', 'user_id', 'msg_id', 'choice', 'at'],
  MsgReacts:    ['key', 'user_id', 'msg_id', 'react', 'at'],
  BotState:     ['chat_id', 'state', 'data', 'at'],
  AuditLog:     ['at', 'user_id', 'role', 'action', 'target_type', 'target_id', 'details_json', 'imp_by'],
  LoginAttempts:['key', 'fails', 'first_at', 'locked_until'],
  // رحلة الأنبياء: الأقسام (sort ترتيب، symbol شكل المجسم 3D) وعناصر صفحة كل نبي (نص/صوت/صورة/يوتيوب)
  Prophets:     ['prophet_id', 'sort', 'name', 'title', 'tag', 'text', 'symbol', 'symbol_name', 'visible', 'updated_at'],
  // المرحلة 6: سجل الصلوات (day رقم yyyymmdd، key = user_id:day) وأجهزة الإشعارات
  PrayerLog:    ['key', 'user_id', 'day', 'prayers', 'updated_at'],
  PushSubs:     ['sub_id', 'user_id', 'class_id', 'endpoint', 'pull_key', 'plan', 'prefs', 'created_at', 'last_seen', 'fails', 'device'],
  // المرحلة 9: المحاضرات المباشرة (مواعيد أسبوعية، جلسات، حضور بالنبضات)
  // week_min = الدقيقة من بداية الأسبوع بالتوقيت المحلي لمنطقة tz (لا يتغير مع التوقيت الصيفي)
  LiveSlots:    ['slot_id', 'class_id', 'title', 'week_min', 'minutes', 'created_by', 'created_at', 'tz'],
  // teacher_seen: آخر نبضة من صفحة المعلمة (لإنهاء المحاضرة المنسية)
  LiveSessions: ['live_id', 'class_id', 'title', 'room', 'status', 'started_at', 'ended_at', 'started_by', 'lecture_id', 'teacher_seen', 'rec_at', 'rec_state', 'rec_note'],
  LiveAttend:   ['key', 'live_id', 'user_id', 'first_at', 'last_at', 'seconds', 'status', 'points', 'override'],
  ProphetContent:['item_id', 'prophet_id', 'kind', 'title', 'body', 'file_id', 'url', 'sort', 'visible', 'approved', 'created_by', 'created_at'],
  // محتوى الصلاة من الأدمن: روابط فيديوهات يوتيوب لأماكن ثابتة (key = how:<id> أو vid:<id>)، وأذكار إضافية للأطفال
  // (أذكار salah.json الأصلية ثابتة لا تُعدَّل من هنا)
  SalahVideos:  ['key', 'youtube_id', 'updated_by', 'updated_at'],
  ExtraAzkar:   ['zikr_id', 'text', 'count', 'ref', 'virtue', 'after', 'sort', 'visible', 'created_by', 'created_at', 'updated_at', 'grade', 'approved', 'approved_by', 'updated_by'],
  // أذكار الصباح والمساء للأطفال: الأدمن تفتح كل ذكر لفصول معيّنة (classes = معرّفات مفصولة بفواصل) مع ملاحظة/مرفق
  AzkarRelease: ['zikr_id', 'classes', 'note', 'file_id', 'file_kind', 'file_name', 'released_at', 'updated_by', 'updated_at'],
  // نجوم تُعطى مرة واحدة لكل مفتاح (أذكار اليوم، حفظ حديث، إتمام سورة)
  StarLog:      ['key', 'user_id', 'kind', 'ref', 'stars', 'at', 'by'],
  // أولياء الأمور: كود لمرة واحدة من المعلمة لكل طفل (يُحفظ بصمته فقط)، والربط بين ولي الأمر وأطفاله
  ParentCodes:  ['code_hash', 'kid_id', 'created_by', 'created_at', 'expires_at', 'used_by', 'used_at', 'revoked'],
  ParentLinks:  ['key', 'parent_id', 'kid_id', 'created_at', 'created_by'],
  // الألعاب: مستوى مكتمل لكل طفل (key = user:game:level)
  GameProgress: ['key', 'user_id', 'game', 'level', 'best', 'stars', 'at'],
  // الأفكار الثمانية: أدعية اليوم والأحاديث تُفتح لكل فصل (نفس أعمدة AzkarRelease)، والتلاوات، وحديقة جزء عمّ،
  // ولوحة أعمال الأسرة، وتحديات المواسم (day/starts/ends أرقام yyyymmdd)
  DuaRelease:   ['zikr_id', 'classes', 'note', 'file_id', 'file_kind', 'file_name', 'released_at', 'updated_by', 'updated_at'],
  HadithRelease:['zikr_id', 'classes', 'note', 'file_id', 'file_kind', 'file_name', 'released_at', 'updated_by', 'updated_at'],
  Recitations:  ['rec_id', 'user_id', 'class_id', 'surah', 'file_id', 'mime', 'duration_sec', 'status', 'rating', 'note', 'reviewed_by', 'reviewed_at', 'created_at', 'kind', 'ref', 'title', 'q_surah', 'q_ayah'],
  StaffNotices: ['sn_id', 'user_id', 'kind', 'actor_id', 'class_id', 'text', 'url', 'ref', 'at', 'read'],
  StorySeries:  ['series_id', 'title', 'hint', 'cover', 'episodes', 'sort', 'visible', 'created_at'],
  StoryEpisodes:['ep_id', 'series_id', 'title', 'description', 'kind', 'ref', 'rkey', 'cover', 'audience', 'visible', 'publish_at', 'ann', 'ann_msgs', 'created_by', 'created_at'],
  StoryViews:   ['key', 'ep_id', 'user_id', 'role', 'at'],
  Garden:       ['key', 'user_id', 'surah', 'reviews', 'last_day', 'confirmed_by', 'confirmed_at'],
  FamilyDeeds:  ['deed_id', 'parent_id', 'kid_id', 'deed', 'note', 'day', 'stars', 'at'],
  Challenges:   ['ch_id', 'class_id', 'title', 'season', 'unit', 'goal', 'starts', 'ends', 'active', 'created_by', 'created_at'],
  ChallengeLog: ['key', 'ch_id', 'user_id', 'day', 'count', 'at'],
  TourProgress: ['user_id', 'data', 'updated_at'],
  // «تعلّم المنصة»: الأقسام (videos = معرّفات الفيديوهات بالترتيب، فالفيديو الواحد ينفع يبقى في أكتر من قسم)، والفيديوهات، والتعليقات
  // تعليق = خاص بين صاحبه (user_id) والمطوّر بس. seen = الطرف التاني شافه
  LearnSections:['section_id', 'title', 'hint', 'videos', 'sort', 'visible', 'created_at', 'orders'],
  LearnVideos:  ['video_id', 'title', 'description', 'kind', 'ref', 'rkey', 'audience', 'visible', 'created_by', 'created_at'],
  LearnComments:['comment_id', 'video_id', 'user_id', 'by', 'body', 'at', 'seen']
};
const MAX_BOT_DOWNLOAD = 20 * 1024 * 1024; // حد تنزيل البوت من تيليجرام (20MB)

function props_() { return PropertiesService.getScriptProperties(); }
function prop_(k) { return props_().getProperty(k); }

// معرّف الشيت (ليس سرًا). السكريبت يعمل كمشروع مستقل ويفتح الشيت بهذا المعرّف.
const DEFAULT_SHEET_ID = '1rSVqAiyoQKLvlOYMCXaTYHR_7q3HSz2RHwFN2zwHjPU';

function ss_() {
  const id = prop_('SHEET_ID') || DEFAULT_SHEET_ID;
  return SpreadsheetApp.openById(id);
}

/** شغّلها مرة واحدة من المحرر: تنشئ الجداول ومجلدات درايف */
function setup() {
  const ss = ss_();
  props_().setProperty('SHEET_ID', ss.getId());
  Object.keys(SCHEMA).forEach(ensureSheet_);
  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Sheet 1') || ss.getSheetByName('ورقة1');
  if (def && ss.getSheets().length > 1) ss.deleteSheet(def);

  if (!prop_('ROOT_FOLDER')) {
    const root = DriveApp.createFolder('Serah_Files');
    props_().setProperty('ROOT_FOLDER', root.getId());
    ['audio', 'images', 'docs', 'suggestions'].forEach(n =>
      props_().setProperty('FOLDER_' + n, root.createFolder(n).getId()));
  }
  if (!prop_('HMAC_KEY')) props_().setProperty('HMAC_KEY', Utilities.getUuid() + Utilities.getUuid());
  if (!prop_('PIN_SALT')) props_().setProperty('PIN_SALT', Utilities.getUuid());
  if (!prop_('WEBHOOK_KEY')) props_().setProperty('WEBHOOK_KEY', Utilities.getUuid().replace(/-/g, ''));
  Logger.log('تم الإعداد ✔  اكمل: ضع BOT_TOKEN و SITE_ORIGIN في Script Properties');
}

/* ============ 2) أدوات الجداول ============ */
// تنشئ الورقة لو ناقصة، وتضيف الأعمدة الناقصة في آخرها فقط — لا تمس البيانات الموجودة
function ensureSheet_(name) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    return sh;
  }
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const missing = SCHEMA[name].filter(h => head.indexOf(h) < 0);
  if (missing.length) sh.getRange(1, head.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
  return sh;
}
function rows_(name) {
  const sh = ss_().getSheetByName(name);
  const v = sh.getDataRange().getValues();
  const head = v.shift();
  return v.map(r => { const o = {}; head.forEach((h, i) => o[h] = r[i]); return o; });
}
// منع حقن الصيغ: نص يبدأ بـ = + - @ يُنفَّذ كصيغة في Sheets (مثل IMPORTXML لتسريب البيانات)،
// فنسبقه بـ ' ليُخزَّن نصًا. القراءة (getValues) ترجع النص الأصلي بدون '
function cell_(v) { return typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
// يكتب الصف حسب أعمدة الورقة الفعلية (لا حسب ترتيب SCHEMA) حتى تبقى الأعمدة المضافة لاحقًا في مكانها الصحيح
function append_(name, obj) {
  const sh = ss_().getSheetByName(name) || ensureSheet_(name);
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(head.map(h => obj[h] === undefined ? '' : cell_(obj[h])));
  return obj;
}
function audit_(me, action, target_type, target_id, details) {
  try {
    append_('AuditLog', { at: now_(), user_id: me ? me.user_id : 'system', role: me ? me.role : 'system', action,
      target_type: target_type || '', target_id: String(target_id || '').slice(0, 200),
      // الخلية في Sheets حدها 50 ألف حرف: طلب منفوخ بحقل زائد كان يُسقط سطر السجل كله (تهرّب من التدقيق)، فنقصّه
      details_json: details ? JSON.stringify(details).slice(0, 20000) : '', imp_by: me && me.imp || '' });
  } catch (e) { console.error(e); }
}
function update_(name, keyCol, keyVal, patch) {
  const sh = ss_().getSheetByName(name);
  const v = sh.getDataRange().getValues();
  const head = v[0], ki = head.indexOf(keyCol);
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][ki]) === String(keyVal)) {
      Object.keys(patch).forEach(k => { const ci = head.indexOf(k); if (ci >= 0) sh.getRange(i + 1, ci + 1).setValue(cell_(patch[k])); });
      return true;
    }
  }
  return false;
}
function remove_(name, keyCol, keyVal) {
  const sh = ss_().getSheetByName(name);
  const v = sh.getDataRange().getValues();
  const ki = v[0].indexOf(keyCol);
  let n = 0;
  for (let i = v.length - 1; i >= 1; i--) if (String(v[i][ki]) === String(keyVal)) { sh.deleteRow(i + 1); n++; }
  return n > 0;
}
function id_(p) { return p + Utilities.getUuid().slice(0, 8); }
function now_() { return new Date().toISOString(); }
function day_(v) {
  const s = String(v || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = v instanceof Date ? v : new Date(s);
  return isNaN(d) ? s.slice(0, 10) : Utilities.formatDate(d, 'Asia/Riyadh', 'yyyy-MM-dd');
}

/* ============ 3) المصادقة (رمز موقّع بدون تخزين) ============ */
// يحوّل الأرقام العربية/الفارسية إلى إنجليزية ويحذف المسافات (لوحة المفاتيح العربية)
function normDigits_(s) {
  return String(s == null ? '' : s).trim()
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0));
}
// اسم المعلمة/المطوّر للدخول بدون اللقب: «م.احمد» و«م. احمد» و«احمد» واحد، و«أ. مروة» = «مروة»
function staffName_(s) { return normName_(s).replace(/^(ا|م|د)\s*[.\/]\s*/, ''); }
function normName_(s) {
  // الحروف الخفية (اتجاه النص وعديمة العرض) تُحذف: اسم «مروة» بحرف خفي لا يمر كاسم مختلف
  return String(s == null ? '' : s).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
}
function hashPin_(pin) {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, prop_('PIN_SALT') + normDigits_(pin));
  return d.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}
function sign_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, prop_('HMAC_KEY')));
}
// بصمة الرمز السري داخل التوكن (HMAC لا تكشف شيئًا): تغيير الرمز يُنهي كل الجلسات القديمة (مثل جلسة مسروقة)
function pinStamp_(u) { return sign_('pv|' + String(u.pin_hash || '')).slice(0, 12); }
// التوكن: user_id|role|class_id|exp|imp|pv — imp = معرّف المطوّر في وضع «عرض كـ» (قراءة فقط)، pv = بصمة الرمز
function makeToken_(user, ttlMs, imp) {
  const body = [user.user_id, user.role, user.class_id, Date.now() + (ttlMs || 30 * 864e5), imp || '', pinStamp_(user)].join('|');
  return Utilities.base64EncodeWebSafe(body) + '.' + sign_(body);
}
function inactive_(u) { return !u || u.active === false || String(u.active).toUpperCase() === 'FALSE'; }
function auth_(token) {
  if (!token) throw new Error('غير مسجل');
  const [b, sig] = String(token).split('.');
  let body;
  try { body = Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString(); } catch (e) { throw new Error('رمز غير صالح'); }
  if (!sig || sign_(body) !== sig) throw new Error('رمز غير صالح');
  const [user_id, role, class_id, exp, imp, pv] = body.split('|');
  if (Date.now() > Number(exp)) throw new Error('انتهت الجلسة');
  // الحساب الموقوف أو المحذوف يخرج فورًا حتى لو معه توكن صالح، والدور والفصل يُقرآن من الحساب الحالي
  const users = rows_('Users');
  const u = users.find(x => x.user_id === user_id);
  if (inactive_(u)) throw new Error('الحساب موقوف — سجّلي الدخول مرة أخرى أو تواصلي مع الإدارة');
  // التوكنات القديمة (قبل إضافة البصمة) تبقى حتى تنتهي مدتها؛ لإنهائها كلها فورًا غيّر HMAC_KEY
  if (pv && pv !== pinStamp_(u)) throw new Error('انتهت الجلسة — تغيّر الرمز السري، يلزم الدخول مرة أخرى');
  // «عرض كـ»: يسقط التوكن لو المطوّر الذي أصدره لم يعد مطوّرًا فعّالًا
  if (imp) { const s = users.find(x => x.user_id === imp); if (inactive_(s) || s.role !== 'superadmin') throw new Error('انتهت جلسة المعاينة'); }
  if (!imp && (u.role !== role || String(u.class_id) !== String(class_id))) return { user_id, role: u.role, class_id: u.class_id, imp: '' };
  return { user_id, role, class_id, imp: imp || '' };
}
// الرتب: المطوّر (superadmin) فوق المعلمة الأدمن فوق المعلمة فوق الطفل
// ولي الأمر (parent) رتبته تحت الطفل: لا يصل إلا لما عليه parent: 1 أو roles فيها parent
const RANK = { parent: -1, student: 0, teacher: 1, admin: 2, superadmin: 3 };
function need_(me, role) { if (!me || (RANK[me.role] || 0) < RANK[role]) throw new Error('ليس لديك صلاحية'); }
function needTeacher_(me) { if (!me || (RANK[me.role] || 0) < RANK.teacher) throw new Error('للمعلمات فقط'); }
// الفصل الذي تعمل عليه العملية: المعلمة والطفل على فصلهما دائمًا؛ الأدمن والمطوّر يديران كل الفصول
// (الفصل المطلوب لو موجود، وإلا فصل الأدمن، والمطوّر أول فصل)
function cls_(me, p) {
  if (me.role !== 'superadmin' && me.role !== 'admin') return me.class_id;
  if (p && p.class_id) {
    const id = String(p.class_id);
    if (me._known === undefined) me._known = rows_('Classes').map(c => String(c.class_id));
    if (me._known.indexOf(id) < 0) throw new Error('الفصل غير موجود');
    return id;
  }
  if (me.role === 'admin') return me.class_id;
  if (me._cls === undefined) { const c = rows_('Classes')[0]; me._cls = c ? c.class_id : ''; } // مرة واحدة لكل طلب
  return me._cls;
}

/* ============ 4) واجهة الـ API ============ */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  return handle_(e.parameter.action, e.parameter, e.parameter.token);
}

function doPost(e) {
  // طلب من تيليجرام (الويب هوك) — يتحقق بمفتاح في الرابط
  if (e.parameter && e.parameter.k) {
    if (e.parameter.k !== prop_('WEBHOOK_KEY')) return json_({ ok: false });
    try {
      const upd = JSON.parse(e.postData.contents);
      const cache = CacheService.getScriptCache();
      const dupKey = 'upd' + upd.update_id;
      if (cache.get(dupKey)) return json_({ ok: true, dup: true }); // تيليجرام قد يعيد الإرسال
      const lock = LockService.getScriptLock();
      lock.waitLock(25000);
      try {
        if (cache.get(dupKey)) return json_({ ok: true, dup: true });
        cache.put(dupKey, '1', 6 * 3600);
        onTelegram_(upd);
      } finally { lock.releaseLock(); }
    } catch (err) { console.error(err); return json_({ ok: false, error: String(err) }); }
    return json_({ ok: true });
  }
  // طلب من التطبيق (نرسله بصيغة نص عادي لتجنب مشاكل CORS)
  const body = JSON.parse(e.postData.contents || '{}');
  return handle_(body.action, body, body.token);
}

/* مصدر واحد للصلاحيات: أقل رتبة لكل إجراء (null = بدون دخول)، و write = يغيّر البيانات
 * (يُرفض في وضع «عرض كـ»)، و audit = يُسجَّل في AuditLog. أي إجراء غير موجود هنا يُرفض. */
const POLICY = {
  ping: { min: null }, classInfo: { min: null }, login: { min: null },
  lectures: { min: 'student' }, leaderboard: { min: 'student' }, me: { min: 'student' },
  markAttendance: { min: 'student', write: 1 }, suggest: { min: 'student', write: 1 },
  dashboard: { min: 'teacher' }, suggestions: { min: 'teacher' }, students: { min: 'teacher' }, classCode: { min: 'teacher' },
  startUpload: { min: 'teacher', write: 1 },
  createLecture: { min: 'teacher', write: 1, audit: 1 },
  setClassCode: { min: 'teacher', write: 1, audit: 1 },
  addStudent: { min: 'teacher', write: 1, audit: 1 },
  setStudentPin: { min: 'teacher', write: 1, audit: 1 },
  removeStudent: { min: 'teacher', write: 1, audit: 1 },
  changeMyPin: { min: 'teacher', write: 1, audit: 1 },
  setLectureStatus: { min: 'admin', write: 1, audit: 1 },
  auditLog: { min: 'admin' },
  users: { min: 'superadmin' }, classes: { min: 'admin' }, systemHealth: { min: 'superadmin' }, backupNow: { min: 'superadmin', write: 1, audit: 1 },
  createClass: { min: 'admin', write: 1, audit: 1 }, updateClass: { min: 'admin', write: 1, audit: 1 }, deleteClass: { min: 'admin', write: 1, audit: 1 },
  viewAs: { min: 'superadmin', audit: 1 },
  setRole: { min: 'superadmin', write: 1, audit: 1 },
  setUserActive: { min: 'superadmin', write: 1, audit: 1 },
  setUserPin: { min: 'superadmin', write: 1, audit: 1 },
  journey: { min: 'student', parent: 1 }, prophet: { min: 'student', parent: 1 }, journeyAdmin: { min: 'admin' },
  seedProphets: { min: 'admin', write: 1, audit: 1 },
  saveProphet: { min: 'admin', write: 1, audit: 1 },
  deleteProphet: { min: 'admin', write: 1, audit: 1 },
  reorderProphets: { min: 'admin', write: 1, audit: 1 },
  setProphetsVisible: { min: 'admin', write: 1, audit: 1 },
  saveContent: { min: 'admin', write: 1, audit: 1 },
  setContentFlags: { min: 'admin', write: 1, audit: 1 },
  deleteContent: { min: 'admin', write: 1, audit: 1 },
  reorderContent: { min: 'admin', write: 1, audit: 1 },
  updateLecture: { min: 'teacher', write: 1, audit: 1 },
  deleteLecture: { min: 'teacher', write: 1, audit: 1 },
  addLectureImage: { min: 'teacher', write: 1, audit: 1 },
  deleteLectureImage: { min: 'teacher', write: 1, audit: 1 },
  reorderLectureImages: { min: 'teacher', write: 1 },
  updateStudent: { min: 'teacher', write: 1, audit: 1 },
  tgLinkToken: { min: 'teacher', write: 1, audit: 1 },
  staff: { min: 'admin' },
  addTeacher: { min: 'admin', write: 1, audit: 1 },
  updateTeacher: { min: 'admin', write: 1, audit: 1 },
  deleteTeacher: { min: 'admin', write: 1, audit: 1 },
  repairAudio: { min: 'superadmin', write: 1, audit: 1 },
  config: { min: 'student', parent: 1 },
  audioChunk: { min: 'student', parent: 1 },
  audioCheck: { min: 'superadmin' },
  // الاختبارات والواجبات
  quizzes: { min: 'student' }, quiz: { min: 'student' },
  submitQuiz: { min: 'student', write: 1 },
  saveQuiz: { min: 'teacher', write: 1, audit: 1 },
  setQuizStatus: { min: 'admin', write: 1, audit: 1 },
  deleteQuiz: { min: 'teacher', write: 1, audit: 1 },
  quizResults: { min: 'teacher' },
  assignments: { min: 'student' },
  saveAssignment: { min: 'teacher', write: 1, audit: 1 },
  deleteAssignment: { min: 'teacher', write: 1, audit: 1 },
  markAssignment: { min: 'student', write: 1 },
  assignmentStatus: { min: 'teacher' }, classTeachers: { min: 'teacher' },
  notices: { min: 'student' }, readNotice: { min: 'student', write: 1 },
  reviewAssignment: { min: 'teacher', write: 1, audit: 1 }
};
const SECRET_PARAMS = { pin: 1, oldPin: 1, newPin: 1, token: 1, action: 1 };

function handle_(action, p, token) {
  try {
    migrate_();
    // hasOwnProperty حتى لا تمر أسماء مثل constructor أو toString الموروثة من Object
    const own = (o) => Object.prototype.hasOwnProperty.call(o, action);
    if (!own(POLICY) || !own(ACTIONS)) throw new Error('إجراء غير معروف');
    const pol = POLICY[action], fn = ACTIONS[action];
    let me = null;
    if (pol.min) {
      me = auth_(token);
      if (me.role === 'parent') { if (!pol.parent && !(pol.roles && pol.roles.indexOf('parent') >= 0)) throw new Error('ليس لديك صلاحية'); }
      else { need_(me, pol.min); if (pol.roles && pol.roles.indexOf(me.role) < 0) throw new Error('ليس لديك صلاحية'); }
      if (me.imp && pol.write) throw new Error('وضع المعاينة للعرض فقط — لا يمكن الحفظ');
    }
    const data = fn(p, me);
    if (pol.audit) {
      const details = {}; Object.keys(p || {}).forEach(k => { if (!SECRET_PARAMS[k]) details[k] = p[k]; });
      audit_(me, action, '', p.user_id || p.quiz_id || p.assignment_id || p.lecture_id || p.class_id || p.item_id || p.prophet_id || p.image_id || p.zikr_id || p.key || '', details);
    }
    return json_({ ok: true, data });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

// عند أول طلب بعد نشر نسخة جديدة: نضيف الأوراق والأعمدة الناقصة فقط (لا يمس البيانات)
function migrate_() {
  if (prop_('SCHEMA_VERSION') === String(VERSION)) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    if (prop_('SCHEMA_VERSION') === String(VERSION)) return;
    Object.keys(SCHEMA).forEach(ensureSheet_);
    if (!prop_('AUDIO_FIXED')) { try { fixAudioTypes_(); props_().setProperty('AUDIO_FIXED', '1'); } catch (e) { console.error(e); } }
    if (!prop_('AUDIO_WEBM')) { try { convertOldAudio_(); props_().setProperty('AUDIO_WEBM', '1'); } catch (e) { console.error(e); } }
    // اسم حساب المطوّر «احمد» (اللقب «م.» يُضاف عند العرض فقط) — مرة واحدة
    if (!prop_('SA_RENAMED')) { try { rows_('Users').filter(u => u.role === 'superadmin' && normName_(u.name) === normName_('م.احمد')).forEach(u => update_('Users', 'user_id', u.user_id, { name: 'احمد' })); props_().setProperty('SA_RENAMED', '1'); } catch (e) { console.error(e); } }
    // مشغّل الإشعارات كل دقيقة — يُنشأ مرة واحدة تلقائيًا (بدون فتح المحرر)
    if (!prop_('VAPID_PUB')) { try { genVapid_(); } catch (e) { console.error(e); } }
    if (prop_('PUSH_TRIGGER') !== '2') { try { installPushTrigger(); props_().setProperty('PUSH_TRIGGER', '2'); } catch (e) { console.error(e); } }
    if (prop_('DIGEST_TRIGGER') !== '1') { try { installDigestTrigger(); props_().setProperty('DIGEST_TRIGGER', '1'); } catch (e) { console.error(e); } }
    if (prop_('BACKUP_TRIGGER') !== '1') { try { installBackupTrigger(); props_().setProperty('BACKUP_TRIGGER', '1'); } catch (e) { console.error(e); } }
    props_().setProperty('SCHEMA_VERSION', String(VERSION));
  } finally { lock.releaseLock(); }
}

const ACTIONS = {
  ping: () => ({ pong: true, version: VERSION }),

  // الطفل: كود الفصل → قائمة الأطفال بالأفاتار
  classInfo: (p) => {
    const c = rows_('Classes').find(x => String(x.join_code).toUpperCase() === normDigits_(p.code).toUpperCase().replace(/\s+/g, ''));
    if (!c) { codeFail_(); throw new Error('كود الفصل غير صحيح'); }
    const kids = rows_('Users').filter(u => u.class_id === c.class_id && u.role === 'student' && u.active !== false)
      .map(u => ({ user_id: u.user_id, name: u.name, avatar: u.avatar, gender: genderOf_(u) })); // الجنس لمخاطبة الطفل/الطفلة في شاشة الرمز
    return { class_id: c.class_id, name: c.name, kids };
  },

  // دخول الطفل (user_id + رمز) أو المعلمة (name + رمز)
  login: (p) => {
    // عداد التخمين للمعلمة على الاسم بدون اللقب، فلا يُقسم بتغيير «م.»/«أ.»/«د/» أو المسافات
    const key = 'login:' + (p.user_id ? String(p.user_id) : staffName_(p.name));
    const users = rows_('Users');
    // الطفل بالمعرّف، والمعلمة بالاسم فقط (حتى لا يكون لها عدادا تخمين منفصلان)
    let u;
    if (p.user_id) u = users.find(x => x.user_id === String(p.user_id) && x.role === 'student');
    else {
      // حسابات قديمة قد تتطابق بعد حذف اللقب (أ. مروة / مروة): كل منها يدخل برمزه لحسابه هو فقط
      const sn = staffName_(p.name), same = sn ? users.filter(x => x.role !== 'student' && staffName_(x.name) === sn) : [];
      u = same.length > 1 ? (same.find(x => x.active !== false && x.pin_hash === hashPin_(p.pin)) || same[0]) : same[0];
    }
    // حساب غير موجود: لا نكتب صفًا في LoginAttempts (يكبر الشيت بلا حد)، بل إبطاء عام
    if (!u) { codeFail_('loginFails'); throw new Error('الرمز غير صحيح'); }
    const a = checkLock_(key);
    if (u.active === false || u.pin_hash !== hashPin_(p.pin)) {
      const lockMin = failAttempt_(key, a);
      throw new Error(lockMin ? 'الرمز غير صحيح. محاولات كثيرة، انتظر ' + lockMin + ' دقيقة' : 'الرمز غير صحيح');
    }
    clearAttempts_(key, a);
    update_('Users', 'user_id', u.user_id, { last_login_at: now_() });
    return { token: makeToken_(u), user: { user_id: u.user_id, name: u.name, role: u.role, class_id: u.class_id, avatar: u.avatar, gender: genderOf_(u) } };
  },

  // المحاضرات: الطفل يرى المنشور فقط، والمعلمة ترى الكل
  lectures: (p, me) => {
    const isT = me.role !== 'student';
    const list = rows_('Lectures').filter(l => l.class_id === cls_(me, p) && (isT || l.status === 'published'));
    const imgs = rows_('LectureImages');
    return list.map(l => {
      const own = imgs.filter(i => i.lecture_id === l.lecture_id).sort((a, b) => a.sort - b.sort);
      const o = Object.assign({}, l, { images: own.map(i => i.file_id) });
      // المعلمة تحتاج معرّف كل صورة للحذف والترتيب
      if (isT) o.imageItems = own.map(i => ({ image_id: i.image_id, file_id: i.file_id }));
      return o;
    }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  },

  // اعتماد/نشر المحاضرة (المراجعة الشرعية من والدة المشرف)
  setLectureStatus: (p, me) => {
    needTeacher_(me);
    if (['draft', 'published'].indexOf(p.status) < 0) throw new Error('حالة غير صحيحة');
    // الأدمن تنشر محاضرات فصلها فقط؛ المطوّر أي محاضرة
    const l = me.role === 'superadmin' ? rows_('Lectures').find(x => x.lecture_id === p.lecture_id) : ownLecture_(me, p);
    if (!l) throw new Error('المحاضرة غير موجودة');
    update_('Lectures', 'lecture_id', l.lecture_id, { status: p.status });
    return true;
  },

  markAttendance: (p, me) => {
    // محاضرة حقيقية في فصل المستخدم (والطفل المنشورة فقط) — وإلا نقاط لا نهائية بمعرّفات وهمية
    const isT = RANK[me.role] >= RANK.teacher;
    if (!rows_('Lectures').some(l => l.lecture_id === p.lecture_id && l.class_id === cls_(me, p) && (isT || l.status === 'published'))) throw new Error('المحاضرة غير موجودة');
    const dup = rows_('Attendance').some(a => a.lecture_id === p.lecture_id && a.user_id === me.user_id);
    if (!dup) {
      const before = me.role === 'student' ? journeySeen_(me) : null;
      append_('Attendance', { lecture_id: p.lecture_id, user_id: me.user_id, at: now_() }); addPoints_(me.user_id, 10, 'حضور محاضرة');
      if (before) stageNotice_(me, before);
    }
    return true;
  },

  leaderboard: (p, me) => {
    const kids = rows_('Users').filter(u => u.class_id === cls_(me, p) && u.role === 'student');
    const pts = {};
    rows_('Points').forEach(r => pts[r.user_id] = (pts[r.user_id] || 0) + Number(r.points));
    const all = kids.map(k => ({ user_id: k.user_id, name: k.name, avatar: k.avatar, points: pts[k.user_id] || 0 }))
      .sort((a, b) => b.points - a.points);
    return { top: all.slice(0, 10), me: all.findIndex(x => x.user_id === me.user_id) + 1 };
  },

  // ملخص الطفل: نقاطه ومحاضراته المسموعة وترتيبه
  me: (p, me) => {
    const pts = {};
    rows_('Points').forEach(r => pts[r.user_id] = (pts[r.user_id] || 0) + Number(r.points));
    const kids = rows_('Users').filter(u => u.class_id === cls_(me, p) && u.role === 'student' && u.active !== false)
      .map(u => ({ id: u.user_id, p: pts[u.user_id] || 0 })).sort((a, b) => b.p - a.p);
    const attended = rows_('Attendance').filter(a => a.user_id === me.user_id).map(a => a.lecture_id);
    const self = rows_('Users').find(u => u.user_id === me.user_id);
    return { points: pts[me.user_id] || 0, attended, rank: kids.findIndex(k => k.id === me.user_id) + 1, total: kids.length, gender: genderOf_(self) };
  },

  // لوحة المعلمة: إحصائيات وتحليلات الفصل
  dashboard: (p, me) => {
    needTeacher_(me);
    const kids = rows_('Users').filter(u => u.class_id === cls_(me, p) && u.role === 'student' && u.active !== false);
    const kidIds = {}; kids.forEach(k => kidIds[k.user_id] = k);
    const lectures = rows_('Lectures').filter(l => l.class_id === cls_(me, p))
      .sort((a, b) => day_(a.date).localeCompare(day_(b.date)));
    const att = rows_('Attendance').filter(a => kidIds[a.user_id]);
    const pts = {};
    rows_('Points').forEach(r => { if (kidIds[r.user_id]) pts[r.user_id] = (pts[r.user_id] || 0) + Number(r.points); });
    const perLecture = lectures.filter(l => l.status === 'published').slice(-8).map(l => ({
      title: String(l.title).slice(0, 24), date: day_(l.date),
      count: att.filter(a => a.lecture_id === l.lecture_id).length
    }));
    const published = lectures.filter(l => l.status === 'published');
    const possible = published.length * kids.length;
    const attPublished = att.filter(a => published.some(l => l.lecture_id === a.lecture_id)).length;
    // نشاط آخر 14 يومًا
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 864e5);
      const key = Utilities.formatDate(d, 'Asia/Riyadh', 'yyyy-MM-dd');
      days.push({ day: key.slice(5), count: att.filter(a => day_(a.at) === key).length });
    }
    const top = kids.map(k => ({ user_id: k.user_id, name: k.name, avatar: k.avatar, points: pts[k.user_id] || 0 }))
      .sort((a, b) => b.points - a.points).slice(0, 5);
    const recent = att.slice(-6).reverse().map(a => {
      const l = lectures.find(x => x.lecture_id === a.lecture_id);
      return { name: kidIds[a.user_id].name, avatar: kidIds[a.user_id].avatar, lecture: l ? l.title : '', at: a.at };
    });
    const sugg = classSuggestions_(me).filter(s => s.status === 'جديد').length;
    return {
      kids: kids.length, lectures: lectures.length, published: published.length, drafts: lectures.length - published.length,
      attendanceRate: possible ? Math.round(attPublished / possible * 100) : 0,
      totalPoints: Object.keys(pts).reduce((s, k) => s + pts[k], 0),
      perLecture, days, top, recent, newSuggestions: sugg
    };
  },

  suggestions: (p, me) => {
    needTeacher_(me);
    const users = {}; rows_('Users').forEach(u => users[u.user_id] = u);
    return classSuggestions_(me).slice(-50).reverse().map(s => ({ id: s.id, text: s.text, status: s.status, at: s.at,
      name: users[s.from_user] ? users[s.from_user].name : '', role: users[s.from_user] ? users[s.from_user].role : String(s.role || ''), mine: s.from_user === me.user_id,
      reply: String(s.reply || ''), reply_at: s.reply_at || '', reply_by: users[s.reply_by] ? teacherTitle_(users[s.reply_by]) : '' }));
  },

  // صندوق الاقتراحات: يراه المشرف فقط
  suggest: (p, me) => {
    const text = String(p.text || '').slice(0, 1000);
    if (!text) throw new Error('اكتب اقتراحك');
    rate_('suggest:' + me.user_id, 10, 3600);
    append_('Suggestions', { id: id_('s'), from_user: me.user_id, role: me.role, text, status: 'جديد', at: now_() });
    { const u = rows_('Users').find(x => x.user_id === me.user_id) || me, f = genderOf_(u) === 'f';
      staffNotify_(u, 'sug', (me.role === 'superadmin' ? 'بعت اقتراح: ' : me.role === 'student' && !f ? 'بعت اقتراح: ' : 'بعتت اقتراح: ') + String(text).replace(/\s+/g, ' ').slice(0, 70), '/teacher/suggestions/', ''); }
    return true;
  },

  // رفع ملف كبير: ننشئ جلسة رفع متصلة على درايف ويرفع المتصفح مباشرة
  startUpload: (p, me) => {
    needTeacher_(me);
    const kind = p.kind === 'image' || p.kind === 'file' ? 'images' : 'audio';
    const meta = { name: String(p.name || 'file').slice(0, 120), parents: [prop_('FOLDER_' + kind)] };
    const res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
      method: 'post', contentType: 'application/json; charset=UTF-8', payload: JSON.stringify(meta),
      // درايف يسمح للمتصفح بالرفع فقط لو Origin هنا = أصل الصفحة بالضبط (بدون مسار مثل /Serah)
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': uploadMime_(p.mime, kind), Origin: uploadOrigin_(p.origin) },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() >= 300) throw new Error('تعذر بدء الرفع');
    return { uploadUrl: res.getHeaders()['Location'] || res.getHeaders()['location'] };
  },

  // ===== رحلة الأنبياء (المرحلة 3) =====
  // الأقسام الظاهرة بالترتيب؛ لو الجدول فاضي ترجع [] والموقع يستخدم بياناته الاحتياطية
  journey: () => rows_('Prophets').filter(r => truthy_(r.visible)).sort(bySort_).map(prophetOut_),

  // صفحة النبي: الطفل يرى العناصر الظاهرة والمعتمدة فقط؛ الأدمن تعاين الكل بـ preview
  prophet: (p, me) => {
    const pr = rows_('Prophets').find(r => r.prophet_id === p.id);
    const all = !!p.preview && RANK[me.role] >= RANK.admin;
    if (!pr || (!truthy_(pr.visible) && !all)) throw new Error('القسم غير موجود');
    const items = rows_('ProphetContent').filter(c => c.prophet_id === p.id && (all || (truthy_(c.visible) && truthy_(c.approved))))
      .sort(bySort_).map(contentOut_);
    return { prophet: prophetOut_(pr), items };
  },

  // إدارة الرحلة: كل الأقسام مع عدد العناصر والمنتظرة للاعتماد
  journeyAdmin: () => {
    const content = rows_('ProphetContent');
    return rows_('Prophets').sort(bySort_).map(r => Object.assign(prophetOut_(r), {
      visible: truthy_(r.visible),
      items: content.filter(c => c.prophet_id === r.prophet_id).length,
      pending: content.filter(c => c.prophet_id === r.prophet_id && !truthy_(c.approved)).length
    }));
  },

  // استيراد الأقسام الافتراضية من الموقع مرة واحدة (لو الجدول فاضي فقط)
  seedProphets: (p) => {
    if (rows_('Prophets').length) throw new Error('الأقسام موجودة بالفعل');
    const list = Array.isArray(p.list) ? p.list : [];
    if (!list.length || list.length > 60) throw new Error('بيانات غير صحيحة');
    list.forEach((x, i) => append_('Prophets', Object.assign(cleanProphet_(x), { prophet_id: slug_(x.prophet_id), sort: i, visible: true, updated_at: now_() })));
    return list.length;
  },

  // إضافة قسم (بدون prophet_id) أو تعديله
  saveProphet: (p) => {
    const f = cleanProphet_(p);
    if (!f.name) throw new Error('اكتب اسم النبي');
    if (!p.prophet_id) {
      const rows = rows_('Prophets');
      let id = slug_(p.new_id || ('p' + Utilities.getUuid().replace(/-/g, '').slice(0, 6)));
      if (rows.some(r => r.prophet_id === id)) id += Utilities.getUuid().replace(/-/g, '').slice(0, 4);
      append_('Prophets', Object.assign(f, { prophet_id: id, sort: rows.length, visible: p.visible === undefined ? true : !!p.visible, updated_at: now_() }));
      return id;
    }
    const patch = Object.assign(f, { updated_at: now_() });
    if (p.visible !== undefined) patch.visible = !!p.visible;
    if (!update_('Prophets', 'prophet_id', p.prophet_id, patch)) throw new Error('القسم غير موجود');
    return p.prophet_id;
  },

  deleteProphet: (p) => {
    remove_('ProphetContent', 'prophet_id', p.prophet_id);
    remove_('Prophets', 'prophet_id', p.prophet_id);
    return true;
  },

  reorderProphets: (p) => { reorder_('Prophets', 'prophet_id', p.ids); return true; },

  // إظهار/إخفاء عدة أنبياء مرة واحدة (ids فارغة أو all=true = كل الأقسام)
  setProphetsVisible: (p) => {
    const visible = p.visible === true || p.visible === 'true';
    const rows = rows_('Prophets');
    const ids = (p.all === true || p.all === 'true') ? rows.map(r => r.prophet_id) : (Array.isArray(p.ids) ? p.ids.map(String) : []);
    if (!ids.length) throw new Error('اختاري نبيًا واحدًا على الأقل');
    if (ids.length > 100) throw new Error('عدد كبير');
    const known = {}; rows.forEach(r => known[r.prophet_id] = 1);
    const ok = ids.filter(id => known[id]);
    updateWhere_('Prophets', r => ok.indexOf(String(r.prophet_id)) >= 0, () => ({ visible, updated_at: now_() }));
    return ok.length;
  },

  // عنصر في صفحة النبي: text نص، audio/image ملف على درايف (من startUpload)، youtube رابط فيديو
  // العنصر الجديد غير معتمد حتى تعتمده الأدمن (المراجعة الشرعية)
  saveContent: (p, me) => {
    const kind = String(p.kind || '');
    if (['text', 'audio', 'image', 'youtube'].indexOf(kind) < 0) throw new Error('نوع غير صحيح');
    const f = { kind, title: String(p.title || '').slice(0, 200), body: String(p.body || '').slice(0, 5000), file_id: '', url: '' };
    if (kind === 'text' && !f.body.trim()) throw new Error('اكتب النص');
    if (kind === 'audio' || kind === 'image') {
      f.file_id = String(p.file_id || ''); if (!f.file_id) throw new Error('ارفع الملف أولًا');
      const old = p.item_id ? rows_('ProphetContent').find(c => c.item_id === p.item_id) : null;
      if (!old || String(old.file_id) !== f.file_id) { platformFile_(f.file_id); if (kind === 'audio') f.file_id = playableAudio_(f.file_id); share_(f.file_id); }
    }
    if (kind === 'youtube') { const v = youtubeId_(p.url); if (!v) throw new Error('رابط يوتيوب غير صحيح'); f.url = v; }
    if (p.item_id) {
      if (!update_('ProphetContent', 'item_id', p.item_id, f)) throw new Error('العنصر غير موجود');
      return p.item_id;
    }
    if (!rows_('Prophets').some(r => r.prophet_id === p.prophet_id)) throw new Error('القسم غير موجود');
    const sort = rows_('ProphetContent').filter(c => c.prophet_id === p.prophet_id).length;
    const item = append_('ProphetContent', Object.assign(f, { item_id: id_('c'), prophet_id: p.prophet_id, sort, visible: true, approved: !!p.approved, created_by: me.user_id, created_at: now_() }));
    return item.item_id;
  },

  setContentFlags: (p) => {
    const patch = {};
    if (p.visible !== undefined) patch.visible = !!p.visible;
    if (p.approved !== undefined) patch.approved = !!p.approved;
    if (!update_('ProphetContent', 'item_id', p.item_id, patch)) throw new Error('العنصر غير موجود');
    return true;
  },

  deleteContent: (p) => { remove_('ProphetContent', 'item_id', p.item_id); return true; },

  reorderContent: (p) => { reorder_('ProphetContent', 'item_id', p.ids); return true; },

  // ===== تعديل المحاضرات وصورها (المرحلة 4) =====
  updateLecture: (p, me) => {
    const l = ownLecture_(me, p);
    const patch = {};
    if (p.title !== undefined) { const t = String(p.title).trim().slice(0, 120); if (!t) throw new Error('اكتبي عنوان المحاضرة'); patch.title = t; }
    if (p.date !== undefined) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.date))) throw new Error('تاريخ غير صحيح'); patch.date = String(p.date); }
    if (p.notes !== undefined) patch.notes = String(p.notes).slice(0, 1000);
    if (p.prophet_id !== undefined) patch.prophet_id = String(p.prophet_id || '').slice(0, 30);
    update_('Lectures', 'lecture_id', l.lecture_id, patch);
    return true;
  },

  // المسودة تحذفها المعلمة، والمنشورة تحذفها الأدمن فقط
  deleteLecture: (p, me) => {
    const l = ownLecture_(me, p);
    if (l.status === 'published' && RANK[me.role] < RANK.admin) throw new Error('المحاضرة المنشورة تحذفها الأدمن فقط');
    remove_('LectureImages', 'lecture_id', l.lecture_id);
    remove_('Lectures', 'lecture_id', l.lecture_id);
    return true;
  },

  addLectureImage: (p, me) => {
    const l = ownLecture_(me, p);
    if (!p.file_id) throw new Error('ارفعي الصورة أولًا');
    platformFile_(p.file_id);
    share_(p.file_id);
    const sort = rows_('LectureImages').filter(i => i.lecture_id === l.lecture_id).reduce((m, i) => Math.max(m, Number(i.sort) || 0), 0) + 1;
    return append_('LectureImages', { image_id: id_('I'), lecture_id: l.lecture_id, sort, file_id: String(p.file_id) }).image_id;
  },

  deleteLectureImage: (p, me) => {
    const img = rows_('LectureImages').find(i => i.image_id === p.image_id);
    if (!img) throw new Error('الصورة غير موجودة');
    ownLecture_(me, { lecture_id: img.lecture_id, class_id: p.class_id });
    remove_('LectureImages', 'image_id', p.image_id);
    return true;
  },

  reorderLectureImages: (p, me) => {
    const l = ownLecture_(me, p);
    const own = rows_('LectureImages').filter(i => i.lecture_id === l.lecture_id).map(i => i.image_id);
    if (!Array.isArray(p.ids) || p.ids.some(id => own.indexOf(id) < 0)) throw new Error('ترتيب غير صحيح');
    reorder_('LectureImages', 'image_id', p.ids);
    return true;
  },

  // تعديل اسم الطفل أو صورته الرمزية
  updateStudent: (p, me) => {
    const u = rows_('Users').find(x => x.user_id === p.user_id && x.class_id === cls_(me, p) && x.role === 'student');
    if (!u) throw new Error('الطالب غير موجود');
    const patch = {};
    if (p.name !== undefined) { const n = String(p.name).trim().slice(0, 40); if (!n) throw new Error('اكتبي اسم الطفل'); patch.name = n; }
    if (p.avatar !== undefined) patch.avatar = cleanAvatar_(p.avatar);
    if (p.gender !== undefined) patch.gender = cleanGender_(p.gender);
    update_('Users', 'user_id', u.user_id, patch);
    return true;
  },

  // ربط تيليجرام بدون كتابة: رمز لمرة واحدة صالح 15 دقيقة يُرسل للبوت مع زر Start
  tgLinkToken: (p, me) => {
    const tok = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    CacheService.getScriptCache().put('tglink:' + tok, me.user_id, 900);
    return { url: 'https://t.me/' + botUsername_() + '?start=' + tok };
  },

  // ===== إدارة المعلمات (الأدمن لفصلها، والمطوّر لكل الفصول) =====
  staff: (p, me) => {
    const classes = rows_('Classes');
    return rows_('Users').filter(u => u.role === 'teacher' || u.role === 'admin')
      .map(u => Object.assign(publicUser_(u, classes), { telegram: !!u.telegram_id }));
  },

  addTeacher: (p, me) => {
    const name = String(p.name || '').trim().slice(0, 40);
    const pin = normDigits_(p.pin);
    if (!name) throw new Error('اكتبي اسم المعلمة');
    if (!/^\d{6,}$/.test(pin)) throw new Error('رمز المعلمة 6 أرقام على الأقل');
    const role = p.role === 'admin' && me.role === 'superadmin' ? 'admin' : 'teacher';
    const class_id = String(p.class_id || cls_(me, p));
    if (!rows_('Classes').some(c => c.class_id === class_id)) throw new Error('الفصل غير موجود');
    // فحص الاسم والإضافة معًا تحت القفل (حتى لا يتكرر الاسم مع ولي أمر يسجّل في نفس اللحظة)
    const u = withLock_(() => { uniqueStaffName_(name, ''); return append_('Users', { user_id: id_('U'), role, name, class_id, avatar: '', pin_hash: hashPin_(pin), active: true, created_at: now_() }); });
    return { user_id: u.user_id };
  },

  // تعديل الاسم، الرمز، التفعيل، والدور (الدور للمطوّر فقط)
  updateTeacher: (p, me) => {
    const u = staffTarget_(me, p.user_id);
    const patch = {};
    if (p.name !== undefined) { const n = String(p.name).trim().slice(0, 40); if (!n) throw new Error('اكتبي اسم المعلمة'); uniqueStaffName_(n, u.user_id); patch.name = n; }
    if (p.pin !== undefined && String(p.pin) !== '') {
      const pin = normDigits_(p.pin);
      if (!/^\d{6,}$/.test(pin)) throw new Error('رمز المعلمة 6 أرقام على الأقل');
      patch.pin_hash = hashPin_(pin);
      const key = 'login:' + staffName_(u.name);
      clearAttempts_(key, rows_('LoginAttempts').find(r => String(r.key) === key));
    }
    if (p.active !== undefined) patch.active = p.active === true || p.active === 'true';
    if (p.role !== undefined) {
      if (me.role !== 'superadmin') throw new Error('تغيير الدور للمطوّر فقط');
      if (['teacher', 'admin'].indexOf(p.role) < 0) throw new Error('الدور: معلمة أو معلمة أدمن');
      patch.role = p.role;
    }
    if (p.class_id !== undefined && String(p.class_id) !== String(u.class_id)) {
      if (!rows_('Classes').some(c => c.class_id === p.class_id)) throw new Error('الفصل غير موجود');
      patch.class_id = p.class_id;
      // نُقلت لفصل آخر: لم تعد معلمة فصلها القديم
      rows_('Classes').filter(c => c.teacher_id === u.user_id).forEach(c => update_('Classes', 'class_id', c.class_id, { teacher_id: '' }));
    }
    update_('Users', 'user_id', u.user_id, patch);
    return true;
  },

  // الحذف نهائي للحساب فقط؛ محاضراتها تبقى في الفصل
  deleteTeacher: (p, me) => {
    const u = staffTarget_(me, p.user_id);
    remove_('Users', 'user_id', u.user_id);
    rows_('Classes').filter(c => c.teacher_id === u.user_id).forEach(c => update_('Classes', 'class_id', c.class_id, { teacher_id: '' }));
    return true;
  },

  // إصلاح التسجيلات القديمة: تحويل Ogg إلى WebM حتى تعمل على آيفون
  repairAudio: () => convertOldAudio_(),

  // تشغيل مضمون: الخلفية تقرأ جزءًا من ملف الصوت بصلاحية صاحب الدرايف وترسله للمتصفح (يُجمّع ويُشغّل)
  // يعمل حتى لو روابط درايف لا تعمل في المتصفح. مسموح فقط لملفات محاضرات فصل المستخدم أو محتوى الرحلة المعتمد
  audioChunk: (p, me) => {
    const id = String(p.id || '');
    if (!canHearAudio_(me, p, id)) throw new Error('التسجيل غير متاح');
    rate_('audio:' + me.user_id, 300, 3600);
    const start = Math.max(0, Number(p.start) || 0), end = start + AUDIO_CHUNK - 1;
    const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + start + '-' + end }, muteHttpExceptions: true });
    const code = r.getResponseCode();
    if (code === 416) return { data: '', total: start, type: '' };
    if (code !== 200 && code !== 206) throw new Error('تعذّر قراءة التسجيل (' + code + ')');
    const h = r.getHeaders(), range = String(h['Content-Range'] || h['content-range'] || '');
    const bytes = r.getContent();
    return { data: Utilities.base64Encode(bytes), total: Number((range.split('/')[1]) || bytes.length), type: String(h['Content-Type'] || h['content-type'] || 'audio/mpeg').split(';')[0] };
  },

  // فحص تشغيل الصوت لآخر المحاضرات: نوع الملف وحجمه ومشاركته، ورد رابط التنزيل المباشر ورابط Drive API كما يراه المتصفح
  audioCheck: () => {
    const key = prop_('DRIVE_API_KEY'), referer = siteOrigin_() + '/';
    const probe = (url) => {
      try {
        const r = UrlFetchApp.fetch(url, { headers: { Range: 'bytes=0-15', Referer: referer }, muteHttpExceptions: true, followRedirects: true });
        const h = r.getHeaders(), type = String(h['Content-Type'] || h['content-type'] || '');
        return { status: r.getResponseCode(), type, body: /text|json|html/.test(type) ? r.getContentText().slice(0, 160) : '' };
      } catch (e) { return { status: 0, type: '', body: String(e.message || e).slice(0, 160) }; }
    };
    return rows_('Lectures').slice(-5).reverse().map(l => {
      const out = { title: l.title, id: l.audio_file_id };
      try { const f = DriveApp.getFileById(l.audio_file_id); Object.assign(out, { mime: f.getMimeType(), size: f.getSize(), sharing: String(f.getSharingAccess()) }); }
      catch (e) { out.mime = 'خطأ: ' + String(e.message || e).slice(0, 80); }
      out.direct = probe('https://drive.usercontent.google.com/download?id=' + l.audio_file_id + '&export=download');
      out.api = key ? probe('https://www.googleapis.com/drive/v3/files/' + l.audio_file_id + '?alt=media&key=' + encodeURIComponent(key)) : { status: -1, type: '', body: 'DRIVE_API_KEY غير موجود' };
      return out;
    });
  },

  // إعدادات العرض: مفتاح Drive API (مقيّد بعنوان الموقع) لتشغيل الصوت بطريقة تدعم آيفون
  config: () => ({ driveKey: prop_('DRIVE_API_KEY') || '' }),

  // ===== كود الفصل (للمعلمات) =====
  classCode: (p, me) => {
    needTeacher_(me);
    const c = rows_('Classes').find(x => x.class_id === cls_(me, p));
    return { code: c ? String(c.join_code) : '' };
  },

  setClassCode: (p, me) => {
    needTeacher_(me);
    const code = normDigits_(p.code).toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{3,12}$/.test(code)) throw new Error('الكود من 3 إلى 12 حرفًا إنجليزيًا أو أرقام');
    if (rows_('Classes').some(c => String(c.join_code).toUpperCase() === code && c.class_id !== cls_(me, p))) throw new Error('هذا الكود مستخدم، اختاري غيره');
    update_('Classes', 'class_id', cls_(me, p), { join_code: code });
    return { code };
  },

  // ===== إدارة الطلاب (للمعلمات) =====
  students: (p, me) => {
    needTeacher_(me);
    const pts = {};
    rows_('Points').forEach(r => pts[r.user_id] = (pts[r.user_id] || 0) + Number(r.points));
    return rows_('Users').filter(u => u.class_id === cls_(me, p) && u.role === 'student' && u.active !== false)
      .map(u => ({ user_id: u.user_id, name: u.name, avatar: u.avatar, gender: genderOf_(u), points: pts[u.user_id] || 0, created_at: String(u.created_at || '') }));
  },

  addStudent: (p, me) => {
    needTeacher_(me);
    const name = String(p.name || '').trim().slice(0, 40);
    const pin = normDigits_(p.pin);
    if (!name) throw new Error('اكتبي اسم الطفل');
    if (!/^\d{4}$/.test(pin)) throw new Error('الرمز السري 4 أرقام');
    rate_('as:' + me.user_id, 60, 3600);
    const class_id = cls_(me, p);
    if (!class_id) throw new Error('اختاري الفصل أولًا');
    const u = append_('Users', { user_id: id_('U'), role: 'student', name, class_id, avatar: cleanAvatar_(p.avatar),
      pin_hash: hashPin_(pin), city: String(p.city || '').slice(0, 60), country: String(p.country || '').slice(0, 60), gender: cleanGender_(p.gender), active: true, created_at: now_() });
    notifyNewStudent_(me, class_id, name, cleanGender_(p.gender));
    return { user_id: u.user_id };
  },

  setStudentPin: (p, me) => {
    needTeacher_(me);
    const pin = normDigits_(p.pin);
    if (!/^\d{4}$/.test(pin)) throw new Error('الرمز السري 4 أرقام');
    const u = rows_('Users').find(x => x.user_id === p.user_id && x.class_id === cls_(me, p) && x.role === 'student');
    if (!u) throw new Error('الطالب غير موجود');
    update_('Users', 'user_id', u.user_id, { pin_hash: hashPin_(pin) });
    return true;
  },

  removeStudent: (p, me) => {
    needTeacher_(me);
    const u = rows_('Users').find(x => x.user_id === p.user_id && x.class_id === cls_(me, p) && x.role === 'student');
    if (!u) throw new Error('الطالب غير موجود');
    update_('Users', 'user_id', u.user_id, { active: false });
    return true;
  },

  changeMyPin: (p, me) => {
    needTeacher_(me);
    const u = rows_('Users').find(x => x.user_id === me.user_id);
    if (!u || u.pin_hash !== hashPin_(p.oldPin)) throw new Error('الرمز الحالي غير صحيح');
    const np = normDigits_(p.newPin);
    if (!/^\d{6,}$/.test(np)) throw new Error('الرمز الجديد 6 أرقام على الأقل');
    update_('Users', 'user_id', me.user_id, { pin_hash: hashPin_(np) });
    // تغيير الرمز يُنهي كل الجلسات القديمة؛ نرجع جلسة جديدة لهذا الجهاز
    const nu = Object.assign({}, u, { pin_hash: hashPin_(np) });
    return { token: makeToken_(nu), user: { user_id: nu.user_id, name: nu.name, role: nu.role, class_id: nu.class_id, avatar: nu.avatar } };
  },

  // بعد اكتمال الرفع من المتصفح: نسجل المحاضرة
  createLecture: (p, me) => {
    needTeacher_(me);
    const title = String(p.title || '').trim().slice(0, 120);
    if (!title) throw new Error('اكتبي عنوان المحاضرة');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(p.date || '')) ? String(p.date) : now_().slice(0, 10);
    if (!p.audio_file_id) throw new Error('ارفعي التسجيل أولًا');
    const l = append_('Lectures', { lecture_id: id_('L'), class_id: cls_(me, p), title, date,
      audio_file_id: playableAudio_(platformFile_(p.audio_file_id)), duration_sec: Number(p.duration_sec) || '', status: 'draft', created_by: me.user_id, created_at: now_() });
    share_(l.audio_file_id);
    return l;
  },

  // ===== الاختبارات والواجبات (المرحلة 7) =====
  // الاختبار يُنشأ مسودة وتنشره الأدمن بعد المراجعة الشرعية (مثل المحاضرات). الإجابة الصحيحة لا تُرسل للطفل قبل الحل،
  // والتصحيح هنا في الخلفية، والنجوم على أول محاولة فقط (المحاولات بعدها للتدريب)
  quizzes: (p, me) => {
    const isT = RANK[me.role] >= RANK.teacher;
    const qs = rows_('Questions'), res = rows_('Results');
    const pid = p.prophet_id ? prophetRef_(p.prophet_id) : '';
    return rows_('Quizzes').filter(z => z.class_id === cls_(me, p) && (isT || z.status === 'published') && (!pid || z.prophet_id === pid))
      .sort(byNewest_).map(z => {
        const o = quizOut_(z); o.count = qs.filter(q => q.quiz_id === z.quiz_id).length;
        if (isT) o.results = res.filter(r => r.quiz_id === z.quiz_id).length;
        else { const r = res.find(x => x.quiz_id === z.quiz_id && x.user_id === me.user_id); o.mine = r ? { score: Number(r.score), total: Number(r.total), stars: Number(r.stars) || 0 } : null; }
        return o;
      });
  },

  quiz: (p, me) => {
    const isT = RANK[me.role] >= RANK.teacher;
    const z = ownQuiz_(me, p);
    if (!isT && z.status !== 'published') throw new Error('الاختبار غير موجود');
    const out = { quiz: quizOut_(z), questions: quizQuestions_(z.quiz_id).map(q => questionOut_(q, isT)) };
    if (!isT) { const r = rows_('Results').find(x => x.quiz_id === z.quiz_id && x.user_id === me.user_id); out.mine = r ? { score: Number(r.score), total: Number(r.total), stars: Number(r.stars) || 0 } : null; }
    return out;
  },

  saveQuiz: (p, me) => {
    const title = String(p.title || '').trim().slice(0, 120);
    if (!title) throw new Error('اكتبي عنوان الاختبار');
    const list = Array.isArray(p.questions) ? p.questions : [];
    if (!list.length) throw new Error('أضيفي سؤالًا واحدًا على الأقل');
    if (list.length > 30) throw new Error('الحد الأقصى 30 سؤالًا');
    const old = p.quiz_id ? ownQuiz_(me, p) : null;
    let solved = false;
    if (old) {
      if (old.status === 'published' && RANK[me.role] < RANK.admin) throw new Error('الاختبار منشور — تعديله للأدمن فقط');
      solved = rows_('Results').some(r => r.quiz_id === old.quiz_id);
      // بعد أن حلّه أطفال: الأدمن فقط تصحّح الأسئلة (نفس عددها)، ثم يُعاد تصحيح نتائجهم ويصلهم إشعار
      if (solved && RANK[me.role] < RANK.admin) throw new Error('حلّه أطفال بالفعل — تصحيح الأسئلة للأدمن فقط');
    }
    const oldQs = old ? quizQuestions_(old.quiz_id) : [];
    if (solved && list.length !== oldQs.length) throw new Error('حلّه أطفال بالفعل: يمكن تصحيح الأسئلة فقط، بدون إضافة أو حذف أسئلة');
    const clean = list.map((q, i) => cleanQuestion_(q, i, oldQs));
    const f = { title, prophet_id: p.prophet_id ? prophetRef_(p.prophet_id) : '', lecture_id: p.lecture_id ? ownLecture_(me, p).lecture_id : '', updated_at: now_() };
    // اختبار موجود: الفحص والتعديل وإعادة التصحيح كلها تحت نفس قفل submitQuiz، حتى لا يحل طفل
    // بالأسئلة القديمة بين الفحص والتعديل (فتضيع إجاباته أو يحتفظ بنجوم المفتاح الخاطئ)
    if (old) return withLock_(() => {
      const nowSolved = rows_('Results').some(r => r.quiz_id === old.quiz_id);
      if (nowSolved) {
        if (RANK[me.role] < RANK.admin) throw new Error('حلّه أطفال بالفعل — تصحيح الأسئلة للأدمن فقط');
        const cur = quizQuestions_(old.quiz_id);
        if (cur.length !== clean.length) throw new Error('حلّه أطفال بالفعل: يمكن تصحيح الأسئلة فقط، بدون إضافة أو حذف أسئلة');
        const nOpts = (q) => ['opt_a', 'opt_b', 'opt_c', 'opt_d'].filter(k => String(q[k] === undefined ? '' : q[k]).trim()).length;
        clean.forEach((q, i) => { if (nOpts(q) !== nOpts(cur[i])) throw new Error('السؤال ' + (i + 1) + ': حلّه أطفال، فلا يُضاف اختيار ولا يُحذف — صحّحي نص الاختيار فقط'); });
        // نفس معرّفات الأسئلة (إجابات الأطفال محفوظة بها)، ثم إعادة التصحيح والإشعار
        // لا تغيير في الأسئلة نفسها (العنوان فقط مثلًا): لا إعادة تصحيح ولا إشعارات
        const KEYS = ['text', 'opt_a', 'opt_b', 'opt_c', 'opt_d', 'correct', 'image_file_id'];
        const changed = clean.some((q, i) => KEYS.some(k => String(q[k] === undefined ? '' : q[k]) !== String(cur[i][k] === undefined ? '' : cur[i][k])));
        update_('Quizzes', 'quiz_id', old.quiz_id, f);
        if (!changed) return old.quiz_id;
        clean.forEach((q, i) => update_('Questions', 'question_id', cur[i].question_id, q));
        regradeQuiz_(old.quiz_id, title);
        return old.quiz_id;
      }
      update_('Quizzes', 'quiz_id', old.quiz_id, f);
      remove_('Questions', 'quiz_id', old.quiz_id);
      clean.forEach(q => append_('Questions', Object.assign(q, { question_id: id_('q'), quiz_id: old.quiz_id })));
      return old.quiz_id;
    });
    const id = id_('Z');
    append_('Quizzes', Object.assign(f, { quiz_id: id, class_id: cls_(me, p), status: 'draft', created_by: me.user_id, created_at: now_() }));
    clean.forEach(q => append_('Questions', Object.assign(q, { question_id: id_('q'), quiz_id: id })));
    return id;
  },

  setQuizStatus: (p, me) => {
    if (['draft', 'published'].indexOf(p.status) < 0) throw new Error('حالة غير صحيحة');
    const z = ownQuiz_(me, p);
    if (p.status === 'published' && !quizQuestions_(z.quiz_id).length) throw new Error('الاختبار بلا أسئلة');
    update_('Quizzes', 'quiz_id', z.quiz_id, { status: p.status });
    // أول نشر فقط (إعادة النشر بعد المسودة لا ترسل إشعارًا جديدًا)
    if (p.status === 'published' && z.status !== 'published' && !CacheService.getScriptCache().get('ntq:' + z.quiz_id)) {
      CacheService.getScriptCache().put('ntq:' + z.quiz_id, '1', 6 * 3600);
      notifyClassTask_(z.class_id, 'quiz', z.title);
    }
    return true;
  },

  // المسودة تحذفها المعلمة، والمنشور تحذفه الأدمن فقط (النجوم التي أخذها الأطفال تبقى لهم)
  deleteQuiz: (p, me) => {
    const z = ownQuiz_(me, p);
    if (z.status === 'published' && RANK[me.role] < RANK.admin) throw new Error('الاختبار المنشور تحذفه الأدمن فقط');
    remove_('Questions', 'quiz_id', z.quiz_id);
    remove_('Results', 'quiz_id', z.quiz_id);
    remove_('Quizzes', 'quiz_id', z.quiz_id);
    return true;
  },

  submitQuiz: (p, me) => {
    const z = ownQuiz_(me, p);
    const kid = me.role === 'student';
    if (kid && z.status !== 'published') throw new Error('الاختبار غير موجود');
    rate_('quiz:' + me.user_id, 30, 600);
    const ans = p.answers && typeof p.answers === 'object' ? p.answers : {};
    const chosen = {};
    let score = 0, review = [], total = 0, stars = 0;
    const grade = () => {
      const qs = quizQuestions_(z.quiz_id);
      review = qs.map(q => {
        const a = Number(ans[q.question_id]), c = 'abcd'.indexOf(String(q.correct));
        const pick = Number.isInteger(a) && a >= 0 && a < 4 ? a : -1;
        if (pick >= 0) chosen[q.question_id] = pick;
        if (pick === c) score++;
        return { question_id: q.question_id, chosen: pick, correct: c, ok: pick === c };
      });
      total = qs.length; stars = total ? Math.round(QUIZ_STARS * score / total) : 0;
    };
    let first = false, best = null;
    // المعلمة تجرّب الاختبار بدون تسجيل نتيجة أو نجوم
    if (!kid) grade();
    else {
      // التصحيح داخل القفل: لو عدّلت الأدمن الأسئلة (saveQuiz بعد الحل) في نفس اللحظة لا تُحسب النتيجة بالمفتاح القديم بعد إعادة التصحيح
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try {
        grade();
        const prev = rows_('Results').find(r => r.quiz_id === z.quiz_id && r.user_id === me.user_id);
        if (prev) best = { score: Number(prev.score), total: Number(prev.total), stars: Number(prev.stars) || 0 };
        else {
          append_('Results', { quiz_id: z.quiz_id, user_id: me.user_id, score, total, at: now_(), answers: JSON.stringify(chosen), stars });
          if (stars) addPoints_(me.user_id, stars, 'اختبار: ' + String(z.title).slice(0, 60));
          first = true;
        }
      } finally { lock.releaseLock(); }
    }
    return { score, total, stars: first ? stars : 0, first, best, review };
  },

  // نتائج اختبار: كل طفل وإجاباته، ونسبة الصواب في كل سؤال
  quizResults: (p, me) => {
    const z = ownQuiz_(me, p);
    const qs = quizQuestions_(z.quiz_id);
    const res = rows_('Results').filter(r => r.quiz_id === z.quiz_id);
    const per = qs.map(() => ({ right: 0, answered: 0 }));
    const kids = rows_('Users').filter(u => u.class_id === z.class_id && u.role === 'student' && !inactive_(u)).map(k => {
      const r = res.find(x => x.user_id === k.user_id);
      const o = { user_id: k.user_id, name: k.name, avatar: k.avatar, done: !!r };
      if (!r) return o;
      let a = {}; try { a = JSON.parse(r.answers || '{}') || {}; } catch (e) {}
      o.answers = qs.map((q, i) => {
        const v = a[q.question_id] === undefined ? -1 : Number(a[q.question_id]);
        if (v >= 0) { per[i].answered++; if (v === 'abcd'.indexOf(String(q.correct))) per[i].right++; }
        return v;
      });
      return Object.assign(o, { score: Number(r.score), total: Number(r.total), stars: Number(r.stars) || 0, at: r.at });
    }).sort((a, b) => (b.done - a.done) || ((b.score || 0) - (a.score || 0)));
    return { quiz: quizOut_(z), questions: qs.map(q => questionOut_(q, true)), kids, per };
  },

  // الواجبات: المعلمة تنشرها مباشرة، والطفل يضع «أنجزت»، والمعلمة تعتمد فيأخذ نجومًا (مرة واحدة)
  assignments: (p, me) => {
    const isT = RANK[me.role] >= RANK.teacher;
    const subs = rows_('Submissions');
    const pid = p.prophet_id ? prophetRef_(p.prophet_id) : '';
    const users = isT ? rows_('Users') : [];
    const kids = users.filter(u => u.class_id === cls_(me, p) && u.role === 'student' && !inactive_(u)).length;
    const names = {}; users.forEach(u => names[u.user_id] = u.name);
    return rows_('Assignments').filter(a => a.class_id === cls_(me, p) && (!pid || a.prophet_id === pid)).sort(byNewest_).map(a => {
      const o = assignmentOut_(a), mine = subs.filter(s => s.assignment_id === a.assignment_id);
      if (isT) Object.assign(o, { kids, done: mine.filter(s => s.status === 'done').length, approved: mine.filter(s => s.status === 'approved').length,
        can_manage: canManageHw_(me, a), helpers: helpersOf_(a), created_by: a.created_by || '', created_by_name: names[a.created_by] || '' });
      else { const s = mine.find(x => x.user_id === me.user_id); o.status = s ? s.status : ''; }
      return o;
    });
  },

  saveAssignment: (p, me) => {
    const f = { title: String(p.title || '').trim().slice(0, 120), details: String(p.details || '').slice(0, 1500),
      due: String(p.due || ''), prophet_id: p.prophet_id ? prophetRef_(p.prophet_id) : '', lecture_id: p.lecture_id ? ownLecture_(me, p).lecture_id : '' };
    if (!f.title) throw new Error('اكتبي عنوان الواجب');
    if (f.due && !/^\d{4}-\d{2}-\d{2}$/.test(f.due)) throw new Error('تاريخ غير صحيح');
    if (p.assignment_id) {
      const a = manageAssignment_(me, p);
      // المشاركة تغيّرها صاحبة الواجب أو الأدمن فقط (لا المعلمة المشارَكة)
      if (p.helpers !== undefined && (a.created_by === me.user_id || RANK[me.role] >= RANK.admin)) f.helpers = cleanHelpers_(p.helpers, a.class_id, a.created_by);
      update_('Assignments', 'assignment_id', a.assignment_id, f); return a.assignment_id;
    }
    const id = id_('W'), cls = cls_(me, p);
    append_('Assignments', Object.assign(f, { assignment_id: id, class_id: cls, created_by: me.user_id, created_at: now_(), helpers: cleanHelpers_(p.helpers, cls, me.user_id) }));
    notifyClassTask_(cls, 'hw', f.title);
    return id;
  },

  // الحذف لصاحبة الواجب والأدمن فقط (المعلمة المشارَكة تتابع وتعتمد ولا تحذف)
  deleteAssignment: (p, me) => {
    const a = manageAssignment_(me, p);
    if (a.created_by && a.created_by !== me.user_id && RANK[me.role] < RANK.admin) throw new Error('حذف الواجب لصاحبته أو الأدمن فقط');
    remove_('Submissions', 'assignment_id', a.assignment_id);
    remove_('Assignments', 'assignment_id', a.assignment_id);
    return true;
  },

  markAssignment: (p, me) => {
    if (me.role !== 'student') throw new Error('للأطفال فقط');
    const a = ownAssignment_(me, p);
    rate_('mark:' + me.user_id, 60, 600); // تبديل «أنجزت» بلا حد = كتابات لا نهائية على الشيت
    const key = a.assignment_id + ':' + me.user_id;
    // قفل مع reviewAssignment: بدونه يكتب الطفل «done» (أو يحذف الصف) فوق «approved» بين قراءة المعلمة وكتابتها، فتعتمد مرة ثانية بنجوم جديدة
    return withLock_(() => {
      const s = rows_('Submissions').find(x => x.sub_id === key);
      if (s && s.status === 'approved') throw new Error('اعتمدته المعلمة بالفعل');
      if (p.done === false) { if (s) remove_('Submissions', 'sub_id', key); return ''; }
      if (s) update_('Submissions', 'sub_id', key, { status: 'done', at: now_() });
      else append_('Submissions', { sub_id: key, assignment_id: a.assignment_id, user_id: me.user_id, status: 'done', at: now_() });
      return 'done';
    });
  },

  // إشعارات الطفل غير المقروءة (أحدثها أولًا)؛ اللينك صفحة طفل بس (مع #عنصر أو ?c=شهادة)
  notices: (p, me) => rows_('Notices').filter(n => n.user_id === me.user_id && !truthy_(n.read))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 20).map(n => ({ notice_id: n.notice_id, text: n.text, at: n.at, url: NOTICE_URL.test(String(n.url || '')) ? String(n.url) : '' })),

  readNotice: (p, me) => {
    const n = rows_('Notices').find(x => x.notice_id === String(p.notice_id || '') && x.user_id === me.user_id);
    if (!n) throw new Error('الإشعار غير موجود');
    update_('Notices', 'notice_id', n.notice_id, { read: true });
    return true;
  },

  // معلمات الفصل (لمشاركة الواجب معهن)
  classTeachers: (p, me) => rows_('Users').filter(u => (u.role === 'teacher' || u.role === 'admin') && u.class_id === cls_(me, p) && u.user_id !== me.user_id && !inactive_(u))
    .map(u => ({ user_id: u.user_id, name: u.name, role: u.role })),

  assignmentStatus: (p, me) => {
    const a = manageAssignment_(me, p);
    const subs = rows_('Submissions').filter(s => s.assignment_id === a.assignment_id);
    const kids = rows_('Users').filter(u => u.class_id === a.class_id && u.role === 'student' && !inactive_(u)).map(k => {
      const s = subs.find(x => x.user_id === k.user_id);
      return { user_id: k.user_id, name: k.name, avatar: k.avatar, status: s ? s.status : '', at: s ? s.at : '' };
    });
    return { assignment: assignmentOut_(a), kids };
  },

  // approve=true يعتمد (ولو لم يضع الطفل «أنجزت»)، وfalse يرجعه للطفل ليعيده (ويسحب النجوم لو كان معتمدًا)
  reviewAssignment: (p, me) => {
    const a = manageAssignment_(me, p);
    const kid = rows_('Users').find(u => u.user_id === p.user_id && u.role === 'student' && u.class_id === a.class_id);
    if (!kid) throw new Error('الطالب غير موجود');
    const key = a.assignment_id + ':' + kid.user_id;
    const status = p.approve === true || p.approve === 'true' ? 'approved' : 'returned';
    // القراءة والكتابة والنجوم تحت قفل واحد: ضغطتا «اعتماد» متزامنتان كانتا تعطيان النجوم مرتين
    return withLock_(() => {
      const s = rows_('Submissions').find(x => x.sub_id === key);
      const was = s ? s.status : '';
      if (was === status) return status;
      const patch = { status, reviewed_by: me.user_id, reviewed_at: now_() };
      if (s) update_('Submissions', 'sub_id', key, patch);
      else append_('Submissions', Object.assign(patch, { sub_id: key, assignment_id: a.assignment_id, user_id: kid.user_id, at: now_() }));
      const reason = 'واجب: ' + String(a.title).slice(0, 60);
      if (status === 'approved') addPoints_(kid.user_id, ASSIGN_STARS, reason);
      else if (was === 'approved') addPoints_(kid.user_id, -ASSIGN_STARS, 'إلغاء اعتماد ' + reason);
      return status;
    });
  },

  // ===== سجل العمليات (المعلمة الأدمن تقرأ، والمطوّر) =====
  // الأدمن ترى عمليات فصلها فقط (منفّذها أو هدفها من فصلها)، والمطوّر يرى الكل
  auditLog: (p, me) => {
    const users = {}; rows_('Users').forEach(u => users[u.user_id] = u);
    const limit = Math.min(Number(p.limit) || 100, 500);
    let list = rows_('AuditLog');
    if (me.role !== 'superadmin') {
      const lec = {}; rows_('Lectures').forEach(l => lec[l.lecture_id] = l.class_id);
      const mine = (id) => !!id && ((users[id] && String(users[id].class_id) === String(me.class_id)) || lec[id] === me.class_id || id === me.class_id);
      list = list.filter(a => mine(a.user_id) || mine(a.target_id));
    }
    const nm = (id) => users[id] ? users[id].name : id;
    return list.slice(-limit).reverse().map(a => Object.assign({}, a, { name: nm(a.user_id), imp_name: a.imp_by ? nm(a.imp_by) : '' }));
  },

  // ===== المطوّر (superadmin) =====
  users: (p) => {
    const classes = rows_('Classes');
    return rows_('Users').filter(u => (!p.role || u.role === p.role) && (!p.class_id || u.class_id === p.class_id))
      .map(u => publicUser_(u, classes));
  },

  classes: () => {
    const users = rows_('Users'), lectures = rows_('Lectures');
    return rows_('Classes').map(c => ({ class_id: c.class_id, name: c.name, join_code: String(c.join_code),
      teacher: (users.find(u => u.user_id === c.teacher_id) || {}).name || '',
      kids: users.filter(u => u.class_id === c.class_id && u.role === 'student' && u.active !== false).length,
      lectures: lectures.filter(l => l.class_id === c.class_id).length,
      published: lectures.filter(l => l.class_id === c.class_id && l.status === 'published').length }));
  },

  // «عرض كـ»: توكن ساعتين لمستخدم آخر، للعرض فقط (أي حفظ يُرفض)
  viewAs: (p, me) => {
    const u = targetUser_(me, p.user_id);
    if (u.active === false) throw new Error('الحساب معطّل');
    return { token: makeToken_(u, 2 * 3600e3, me.user_id), user: { user_id: u.user_id, name: u.name, role: u.role, class_id: u.class_id, avatar: u.avatar, gender: genderOf_(u) } };
  },

  setRole: (p, me) => {
    const u = targetUser_(me, p.user_id);
    if (['teacher', 'admin'].indexOf(p.role) < 0) throw new Error('الدور: معلمة أو معلمة أدمن');
    if (u.role === 'student' || u.role === 'parent') throw new Error('لا يمكن تغيير دور طفل أو ولي أمر');
    update_('Users', 'user_id', u.user_id, { role: p.role });
    return true;
  },

  setUserActive: (p, me) => {
    const u = targetUser_(me, p.user_id);
    update_('Users', 'user_id', u.user_id, { active: p.active === true || p.active === 'true' });
    return true;
  },

  setUserPin: (p, me) => {
    const u = targetUser_(me, p.user_id);
    const pin = normDigits_(p.pin);
    if (u.role === 'student' ? !/^\d{4}$/.test(pin) : !/^\d{6,}$/.test(pin)) throw new Error(u.role === 'student' ? 'رمز الطفل 4 أرقام' : 'رمز المعلمة 6 أرقام على الأقل');
    update_('Users', 'user_id', u.user_id, { pin_hash: hashPin_(pin) });
    const key = 'login:' + (u.role === 'student' ? u.user_id : staffName_(u.name));
    clearAttempts_(key, rows_('LoginAttempts').find(r => String(r.key) === key));
    return true;
  },

  // صحة النظام: النسخة، عدد الصفوف، الإعدادات (موجودة أم لا فقط)، المشغّلات، حالة البوت، الحسابات المقفولة
  systemHealth: () => {
    const ss = ss_();
    const tables = Object.keys(SCHEMA).map(n => { const sh = ss.getSheetByName(n); return { name: n, rows: sh ? Math.max(0, sh.getLastRow() - 1) : -1 }; });
    const keys = ['BOT_TOKEN', 'HMAC_KEY', 'PIN_SALT', 'WEBHOOK_KEY', 'SITE_ORIGIN', 'ROOT_FOLDER', 'DRIVE_API_KEY'];
    const settings = keys.map(k => ({ key: k, set: !!prop_(k) }));
    const triggers = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
    let bot = null;
    try {
      if (prop_('BOT_TOKEN')) {
        const w = tg_('getWebhookInfo', {}).result || {};
        bot = { webhook: w.url ? w.url.replace(/^(https:\/\/[^/]+).*$/, '$1/…') : '', pending: w.pending_update_count || 0,
          lastError: w.last_error_message || '', lastErrorAt: w.last_error_date ? new Date(w.last_error_date * 1000).toISOString() : '',
          updates: w.allowed_updates || ['message'], sendError: prop_('TG_LAST_ERROR') || '' };
      }
    } catch (e) { bot = { error: String(e.message || e) }; }
    const locked = rows_('LoginAttempts').filter(a => a.locked_until && new Date(a.locked_until).getTime() > Date.now()).length;
    return { version: VERSION, tables, settings, triggers, bot, lockedAccounts: locked, now: now_(), backupLast: prop_('BACKUP_LAST') || '', backupError: prop_('BACKUP_ERROR') || '' };
  }
};

/* ============ منع التخمين ============
 * الدخول: 5 أخطاء على نفس الحساب ← قفل 10 دقائق، ومن 10 أخطاء ← 30 دقيقة. الدخول الصحيح يمسح العداد،
 * والعداد يبدأ من جديد بعد 24 ساعة. كود الفصل: لا قفل (حتى لا يُمنع كل الأطفال)، بل إبطاء بعد أخطاء كثيرة. */
function checkLock_(key) {
  const a = rows_('LoginAttempts').find(r => String(r.key) === key);
  if (a && a.locked_until && new Date(a.locked_until).getTime() > Date.now()) {
    const m = Math.ceil((new Date(a.locked_until).getTime() - Date.now()) / 60000);
    throw new Error('محاولات كثيرة خاطئة، حاول بعد ' + m + ' دقيقة');
  }
  return a;
}
function failAttempt_(key, a) {
  const fresh = !a || !a.first_at || Date.now() - new Date(a.first_at).getTime() > 864e5;
  const fails = (fresh ? 0 : Number(a.fails) || 0) + 1;
  const lockMin = fails >= 10 ? 30 : fails >= 5 ? 10 : 0;
  const row = { key, fails, first_at: fresh ? now_() : a.first_at, locked_until: lockMin ? new Date(Date.now() + lockMin * 60000).toISOString() : '' };
  if (a) update_('LoginAttempts', 'key', key, row); else append_('LoginAttempts', row);
  return lockMin;
}
function clearAttempts_(key, a) { if (a && Number(a.fails)) update_('LoginAttempts', 'key', key, { fails: 0, first_at: '', locked_until: '' }); }
function codeFail_(k) {
  const cache = CacheService.getScriptCache(), key = k || 'codeFails';
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 600);
  if (n > 20) Utilities.sleep(Math.min(5000, (n - 20) * 250));
}
// حد بسيط للطلبات لكل مستخدم (يحمي حصص UrlFetch وحجم الشيت من الاستنزاف)
function rate_(key, max, sec) {
  // نافذة ثابتة (رقم النافذة في المفتاح): put بيجدد مدة العدّاد مع كل طلب، فمن غيرها الطلبات المنتظمة
  // (نبضة الحضور كل دقيقة، المسجّل) كانت بتتراكم من غير ما تتصفر وتتقفل بعد فترة
  const cache = CacheService.getScriptCache(), k = 'rl:' + key + ':' + Math.floor(Date.now() / 1000 / sec);
  const n = Number(cache.get(k) || 0) + 1;
  cache.put(k, String(n), sec);
  if (n > max) throw new Error('طلبات كثيرة، حاول بعد قليل');
}
// ملف درايف يكتب معرّفه المستخدم: يجب أن يكون داخل مجلدات المنصة (رُفع من الموقع أو البوت)،
// وإلا يمكن ربط أي ملف خاص لصاحب الحساب (حتى شيت قاعدة البيانات) ثم مشاركته للعامة أو قراءته عبر audioChunk
function platformFile_(id) {
  const v = String(id || '');
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(v)) throw new Error('الملف غير صالح');
  // تلاوة الطفل خاصة به: لا تُستخدم في محاضرة أو صورة أو مرفق (وإلا تُشارك للعامة ويسمعها الفصل كله)
  if (rows_('Recitations').some(r => String(r.file_id) === v)) throw new Error('الملف غير صالح');
  if (rows_('Messages').some(m => m.audio && String(m.audio) === v)) throw new Error('الملف غير صالح');
  const folders = ['audio', 'images'].map(k => prop_('FOLDER_' + k)).filter(Boolean);
  let voice = false;
  try {
    const f = DriveApp.getFileById(v);
    voice = /^voice-/.test(f.getName ? String(f.getName()) : '');
    const it = f.getParents();
    while (!voice && it.hasNext()) if (folders.indexOf(it.next().getId()) >= 0) return v;
  } catch (e) {}
  if (voice) throw new Error('الملف غير صالح');
  throw new Error('الملف ليس من ملفات المنصة — ارفعيه من الموقع');
}
// نوع الملف في جلسة الرفع: صوت/صورة فقط، وإلا النوع الافتراضي
function uploadMime_(mime, kind) {
  const m = String(mime || '').toLowerCase();
  if (kind === 'images') return /^(image\/(jpeg|png|webp|gif|heic|heif)|application\/pdf)$/.test(m) ? m : 'image/jpeg';
  return /^(audio|video)\/[a-z0-9.+-]{1,40}$/.test(m) ? m : 'audio/mpeg';
}

function publicUser_(u, classes) {
  const c = classes && classes.find(x => x.class_id === u.class_id);
  return { user_id: u.user_id, role: u.role, name: u.name, class_id: u.class_id, class_name: c ? c.name : '', avatar: u.avatar,
    active: u.active !== false, last_login_at: u.last_login_at || '', created_at: u.created_at || '' };
}
// معلمة يمكن للمستخدم إدارتها: الأدمن ← معلمات فصلها فقط (لا الأدمن الأخرى)، المطوّر ← كل المعلمات والأدمن
function staffTarget_(me, user_id) {
  const u = rows_('Users').find(x => x.user_id === user_id && (x.role === 'teacher' || x.role === 'admin'));
  if (!u) throw new Error('المعلمة غير موجودة');
  if (u.user_id === me.user_id) throw new Error('لا يمكن تنفيذ هذا على حسابك');
  // الأدمن تدير المعلمات في كل الفصول (لا الأدمن الأخرى)، والمطوّر الكل
  if (me.role !== 'superadmin' && u.role !== 'teacher') throw new Error('ليس لديك صلاحية على هذا الحساب');
  return u;
}
// الدخول بالاسم، فلا يتكرر اسم بين المعلمات
function uniqueStaffName_(name, exceptId) {
  if (rows_('Users').some(u => u.role !== 'student' && u.user_id !== exceptId && staffName_(u.name) === staffName_(name))) throw new Error('يوجد حساب بنفس الاسم، اختاري اسمًا آخر');
}
function targetUser_(me, user_id) {
  const u = rows_('Users').find(x => x.user_id === user_id);
  if (!u) throw new Error('المستخدم غير موجود');
  if (u.user_id === me.user_id) throw new Error('لا يمكن تنفيذ هذا على حسابك');
  if (u.role === 'superadmin') throw new Error('لا يمكن تعديل حساب مطوّر آخر');
  return u;
}

// ===== أدوات رحلة الأنبياء =====
// أشكال المجسم المسموحة: القديمة + رموز الأنبياء المراجَعة (app/src/content/prophets-content.json)
const SYMBOLS = ['crescent', 'ark', 'staff', 'kaaba', 'whale', 'yusuf_dream', 'mushaf', 'dome', 'sword', 'book',
  'tree', 'star_high', 'wind_swirl', 'camel', 'moon_road', 'ram', 'star_tree', 'shirt', 'planets11_sun_moon', 'spring', 'scale', 'two_candles', 'hourglass', 'armor_rings', 'ant', 'single_light', 'star', 'mihrab', 'book_open', 'maidah'];
function truthy_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function bySort_(a, b) { return Number(a.sort) - Number(b.sort); }
function slug_(s) { const v = String(s || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30); if (!v) throw new Error('معرّف غير صحيح'); return v; }
function cleanProphet_(x) {
  const sym = String(x.symbol || '');
  return { name: String(x.name || '').trim().slice(0, 40), title: String(x.title || '').slice(0, 80), tag: String(x.tag || '').slice(0, 80),
    text: String(x.text || '').slice(0, 600), symbol: SYMBOLS.indexOf(sym) >= 0 ? sym : '', symbol_name: String(x.symbol_name || '').slice(0, 60) };
}
function prophetOut_(r) { return { prophet_id: r.prophet_id, name: r.name, title: r.title, tag: r.tag, text: r.text, symbol: r.symbol, symbol_name: r.symbol_name }; }
function contentOut_(c) { return { item_id: c.item_id, kind: c.kind, title: c.title, body: c.body, file_id: c.file_id, url: c.url, visible: truthy_(c.visible), approved: truthy_(c.approved) }; }
// معرّف فيديو يوتيوب من أي شكل للرابط (watch, youtu.be, shorts, embed, live) أو المعرّف نفسه
function youtubeId_(u) {
  const s = String(u || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}
function reorder_(name, keyCol, ids) {
  if (!Array.isArray(ids)) throw new Error('ترتيب غير صحيح');
  ids.forEach((id, i) => update_(name, keyCol, id, { sort: i }));
}
// محاضرة من فصل المعلمة (أو أي فصل للمطوّر)
function ownLecture_(me, p) {
  const l = rows_('Lectures').find(x => x.lecture_id === p.lecture_id && x.class_id === cls_(me, p));
  if (!l) throw new Error('المحاضرة غير موجودة');
  return l;
}
// الاقتراحات: المعلمة والأدمن يرون اقتراحات فصلهم فقط، والمطوّر الكل
// الأدمن والمطوّر يديران كل الفصول؛ المعلمة فصلها فقط
function sameClass_(me, cid) { return me.role === 'superadmin' || me.role === 'admin' || String(cid) === String(me.class_id); }
function classSuggestions_(me) {
  const all = rows_('Suggestions');
  if (me.role === 'superadmin' || me.role === 'admin') return all;
  // المعلمة: اقتراحات أطفال فصلها، واقتراحاتها هي (اقتراحات المعلمات الأخريات للإدارة فقط)
  const u = {}; rows_('Users').forEach(x => { u[x.user_id] = x; });
  return all.filter(s => s.from_user === me.user_id || (u[s.from_user] && u[s.from_user].role === 'student' && String(u[s.from_user].class_id) === String(me.class_id)));
}
// قسم حرج على الشيت (قراءة ثم كتابة) لا يتداخل مع طلب آخر
function withLock_(fn) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  // flush قبل فك القفل: من غيره الطلب اللي بعده ممكن يقرأ الجدول قبل ما الكتابة توصله (فالجهاز يتسجل مرتين ويوصله كل إشعار مرتين)
  try { const r = fn(); SpreadsheetApp.flush(); return r; } finally { lock.releaseLock(); }
}
function addPoints_(user_id, points, reason) { append_('Points', { user_id, points, reason, at: now_() }); }

// ===== أدوات الاختبارات والواجبات =====
const QUIZ_STARS = 20, ASSIGN_STARS = 15; // أقصى نجوم الاختبار (حسب الدرجة)، ونجوم الواجب المعتمد
function byNewest_(a, b) { return String(b.created_at).localeCompare(String(a.created_at)); }
// معرّف نبي (لا نشترط وجوده في الجدول: الرحلة قد تعمل ببياناتها الاحتياطية)
function prophetRef_(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30); }
// اختبار/واجب من فصل المستخدم (والمطوّر أي فصل)
function ownQuiz_(me, p) {
  const z = rows_('Quizzes').find(x => x.quiz_id === String(p.quiz_id || '') && sameClass_(me, x.class_id));
  if (!z) throw new Error('الاختبار غير موجود');
  return z;
}
function ownAssignment_(me, p) {
  const a = rows_('Assignments').find(x => x.assignment_id === String(p.assignment_id || '') && sameClass_(me, x.class_id));
  if (!a) throw new Error('الواجب غير موجود');
  return a;
}
// صاحبة الواجب، ومن شاركته معها، وأدمن الفصل، والمطوّر (الواجبات القديمة بلا صاحبة: كل معلمات الفصل)
function helpersOf_(a) { return String(a.helpers || '').split(',').map(x => x.trim()).filter(Boolean); }
function canManageHw_(me, a) {
  if (me.role === 'superadmin' || me.role === 'admin') return true;
  if (RANK[me.role] < RANK.teacher || a.class_id !== me.class_id) return false;
  return me.role === 'admin' || !a.created_by || a.created_by === me.user_id || helpersOf_(a).indexOf(me.user_id) >= 0;
}
function manageAssignment_(me, p) {
  const a = ownAssignment_(me, p);
  if (!canManageHw_(me, a)) throw new Error('هذا الواجب لمعلمة أخرى — اطلبي منها أن تشاركه معكِ');
  return a;
}
// معلمات من نفس الفصل فقط (لا طلاب ولا فصل آخر)
function cleanHelpers_(list, classId, owner) {
  const ids = (Array.isArray(list) ? list : []).map(String);
  const ok = {}; rows_('Users').forEach(u => { if ((u.role === 'teacher' || u.role === 'admin') && u.class_id === classId && u.user_id !== owner) ok[u.user_id] = 1; });
  return ids.filter((id, i) => ok[id] && ids.indexOf(id) === i).slice(0, 20).join(',');
}
// يحدّث كل الصفوف التي تحقق الشرط (للجداول بلا مفتاح فريد مثل Results)
function updateWhere_(name, pred, patchOf) {
  const sh = ss_().getSheetByName(name);
  const v = sh.getDataRange().getValues(), head = v[0];
  for (let i = 1; i < v.length; i++) {
    const o = {}; head.forEach((h, j) => o[h] = v[i][j]);
    if (!pred(o)) continue;
    const patch = patchOf(o); if (!patch) continue;
    Object.keys(patch).forEach(k => { const ci = head.indexOf(k); if (ci >= 0) sh.getRange(i + 1, ci + 1).setValue(cell_(patch[k])); });
  }
}
// بعد تصحيح سؤال في اختبار محلول: نعيد حساب درجة كل طفل ونجومه (الفرق فقط يُضاف أو يُخصم) ونرسل له إشعارًا
function regradeQuiz_(quizId, title) {
  const qs = quizQuestions_(quizId), total = qs.length;
  const t = String(title).slice(0, 60);
  const ar = (n) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const after = [];
  updateWhere_('Results', r => r.quiz_id === quizId, r => {
    let a = {}; try { a = JSON.parse(r.answers || '{}') || {}; } catch (e) {}
    const score = qs.filter(q => a[q.question_id] !== undefined && Number(a[q.question_id]) === 'abcd'.indexOf(String(q.correct))).length;
    const stars = total ? Math.round(QUIZ_STARS * score / total) : 0;
    after.push({ user_id: r.user_id, score, diff: stars - (Number(r.stars) || 0) });
    return { score, total, stars };
  });
  // النجوم والإشعارات بعد حفظ النتائج: لو توقف التنفيذ في المنتصف لا تُمنح نفس النجوم مرة ثانية عند الحفظ التالي
  after.forEach(x => {
    if (x.diff) addPoints_(x.user_id, x.diff, 'تصحيح اختبار: ' + t);
    const more = x.diff > 0 ? '، وزادت نجومك بـ' + ar(x.diff) : x.diff < 0 ? '، وتغيّرت نجومك بـ' + ar(-x.diff) + ' بسبب التصحيح' : '';
    append_('Notices', { notice_id: id_('N'), user_id: x.user_id, at: now_(), read: false,
      text: 'تم تعديل سؤال في اختبار «' + t + '» لأنه كان فيه خطأ من عندنا، مش منك. نتيجتك الآن ' + ar(x.score) + ' من ' + ar(total) + more + '.' });
  });
}
function cleanGender_(g) { return g === 'f' ? 'f' : 'm'; }
// شكل الطفل: «3d:اسم» كامل أو إيموجي واحد (حتى المركّب زي 🕊️ و👨‍👩‍👧). قبل كده كان بيتقص لـ 8 حروف فـ«3d:sparkles» بقت «3d:spark»
function cleanAvatar_(v) {
  const s = String(v || '').trim();
  if (/^3d:[a-z0-9-]{1,24}$/.test(s)) return s;
  const cps = Array.from(s).slice(0, 12).join('');
  return cps && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(cps) && !/[\p{L}\p{N}<>"'&]/u.test(cps) ? cps : '🌟';
}
function genderOf_(u) { return u && u.gender === 'f' ? 'f' : 'm'; }
function quizQuestions_(id) { return rows_('Questions').filter(q => q.quiz_id === id).sort(bySort_); }
function quizOut_(z) { return { quiz_id: z.quiz_id, title: z.title, status: z.status, prophet_id: z.prophet_id || '', lecture_id: z.lecture_id || '', created_at: z.created_at }; }
function assignmentOut_(a) { return { assignment_id: a.assignment_id, title: a.title, details: a.details, due: a.due ? day_(a.due) : '', prophet_id: a.prophet_id || '', lecture_id: a.lecture_id || '', created_at: a.created_at }; }
// السؤال للطفل بدون الإجابة الصحيحة، وللمعلمة معها
function questionOut_(q, withAnswer) {
  const o = { question_id: q.question_id, text: q.text, image_file_id: q.image_file_id || '',
    options: [q.opt_a, q.opt_b, q.opt_c, q.opt_d].map(x => String(x === undefined || x === null ? '' : x)).filter(Boolean) };
  if (withAnswer) o.correct = 'abcd'.indexOf(String(q.correct));
  return o;
}
// سؤال من المعلمة: options (2–4 نصوص) و correct رقم الإجابة الصحيحة فيها، وصورة اختيارية من ملفات المنصة
function cleanQuestion_(q, i, oldQs) {
  const n = 'السؤال ' + (i + 1) + ': ';
  q = q || {};
  const text = String(q.text || '').trim().slice(0, 300);
  if (!text) throw new Error(n + 'اكتبي نص السؤال');
  const ci = Number(q.correct), opts = [];
  let correct = '';
  (Array.isArray(q.options) ? q.options.slice(0, 4) : []).forEach((o, k) => {
    const v = String(o === undefined || o === null ? '' : o).trim().slice(0, 120);
    if (!v) return;
    if (k === ci) correct = 'abcd'[opts.length];
    opts.push(v);
  });
  if (opts.length < 2) throw new Error(n + 'اكتبي اختيارين على الأقل');
  if (!correct) throw new Error(n + 'اختاري الإجابة الصحيحة');
  const image = String(q.image_file_id || '');
  if (image && !oldQs.some(o => String(o.image_file_id) === image)) { platformFile_(image); share_(image); }
  return { text, opt_a: opts[0], opt_b: opts[1], opt_c: opts[2] || '', opt_d: opts[3] || '', correct, points: 1, image_file_id: image, sort: i };
}
function share_(fileId) { try { DriveApp.getFileById(fileId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {} }

/* ============ 5) بوت تيليجرام للمعلمات ============ */
function tg_(method, payload) {
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + prop_('BOT_TOKEN') + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}), muteHttpExceptions: true });
  const j = JSON.parse(r.getContentText());
  // آخر خطأ من تيليجرام يظهر في «صحة النظام» للمطوّر
  if (!j.ok && method !== 'deleteMessage') { try { props_().setProperty('TG_LAST_ERROR', now_() + ' ' + method + ': ' + (j.description || '')); } catch (e) {} }
  return j;
}
function say_(chat, text, extra) { tg_('sendMessage', Object.assign({ chat_id: chat, text }, extra || {})); }

function getState_(chat) {
  const r = rows_('BotState').find(x => String(x.chat_id) === String(chat));
  return r ? { state: r.state, data: r.data ? JSON.parse(r.data) : {} } : { state: 'idle', data: {} };
}
function setState_(chat, state, data) {
  const row = { chat_id: chat, state, data: JSON.stringify(data || {}), at: now_() };
  if (!update_('BotState', 'chat_id', chat, row)) append_('BotState', row);
}

function teacherByChat_(chat) {
  return rows_('Users').find(u => String(u.telegram_id) === String(chat) && RANK[u.role] >= RANK.teacher && u.active !== false);
}

/* البوت بالأزرار — المعلمة لا تكتب شيئًا (إلا عنوانًا مختلفًا لو أرادت).
 * أزرار لوحة المفاتيح (reply keyboard) ترسل نص الزر كرسالة عادية، فتعمل مع إعداد البوت الحالي
 * (allowed_updates: message) بدون أي تغيير في تيليجرام أو الوسيط. */
const BTN = {
  NEW: '🎙 محاضرة جديدة', MINE: '📋 محاضراتي', HELP: '❓ مساعدة', JOURNEY: '🕌 محتوى الرحلة', CANCEL: '✖ إلغاء',
  OTHER: '📝 موضوع آخر', USE: '✔ استخدمي العنوان', EDIT: '✏️ عنوان آخر', DONE_IMG: '✔ انتهيت من الصور', NO_IMG: 'بدون صور',
  SEND: '📤 إرسال للمراجعة', DONE: '✔ تم', DEL: '⌫ مسح', OK: '✔ تأكيد'
};
// الأنبياء الافتراضيون لو جدول Prophets فاضي (نفس ترتيب الرحلة)
const DEFAULT_PROPHETS = 'adam:آدم,idris:إدريس,noah:نوح,hud:هود,salih:صالح,ibrahim:إبراهيم,lut:لوط,ismail:إسماعيل,ishaq:إسحاق,yaqub:يعقوب,yusuf:يوسف,ayyub:أيوب,shuayb:شعيب,musa:موسى,harun:هارون,dhulkifl:ذو الكفل,dawud:داود,sulayman:سليمان,ilyas:إلياس,alyasa:اليسع,yunus:يونس,zakariya:زكريا,yahya:يحيى,isa:عيسى,muhammad:محمد ﷺ'
  .split(',').map(x => { const i = x.indexOf(':'); return { prophet_id: x.slice(0, i), name: x.slice(i + 1) }; });
const HELP_TEXT = 'طريقة الاستخدام 🌙\n' +
  '1) اضغطي «' + BTN.NEW + '» ثم أرسلي التسجيل الصوتي.\n' +
  '2) اختاري النبي من الأزرار، وسيُقترح العنوان تلقائيًا.\n' +
  '3) أرسلي الصور (أو «' + BTN.NO_IMG + '»)، ثم «' + BTN.SEND + '».\n' +
  'تُحفظ المحاضرة مسودةً، وتُنشر للأطفال بعد المراجعة.\n' +
  'ويمكنكِ في أي خطوة الضغط على «' + BTN.CANCEL + '».';

function kb_(rows) {
  return { reply_markup: { keyboard: rows.map(r => r.map(text => ({ text }))), resize_keyboard: true, one_time_keyboard: false, input_field_placeholder: 'اختاري من الأزرار 👇' } };
}
// زر «القائمة» بجانب خانة الكتابة في تيليجرام: أوامر تُضغط ولا تُكتب، ويعمل حتى لو اختفت الأزرار
const BOT_COMMANDS = [{ command: 'new', description: '🎙 محاضرة جديدة' }, { command: 'mine', description: '📋 محاضراتي' },
  { command: 'menu', description: '⌨️ إظهار الأزرار' }, { command: 'help', description: '❓ مساعدة' }, { command: 'cancel', description: '✖ إلغاء' }];
function ensureBotMenu_() {
  if (prop_('BOT_MENU_V') === '1') return;
  tg_('setMyCommands', { commands: BOT_COMMANDS });
  tg_('setChatMenuButton', { menu_button: { type: 'commands' } });
  props_().setProperty('BOT_MENU_V', '1');
}
function rowsOf_(list, n) { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; }
function menuKb_(t) {
  const rows = [[BTN.NEW], [BTN.MINE, BTN.HELP]];
  if (RANK[t.role] >= RANK.admin) rows.splice(1, 0, [BTN.JOURNEY]);
  return kb_(rows);
}
function prophetList_() {
  const rows = rows_('Prophets').filter(r => truthy_(r.visible)).sort(bySort_).map(r => ({ prophet_id: r.prophet_id, name: String(r.name) }));
  return rows.length ? rows : DEFAULT_PROPHETS;
}
function prophetKb_(list, other) {
  const rows = rowsOf_(list.map(p => p.name), 3);
  if (other) rows.push([BTN.OTHER]);
  rows.push([BTN.CANCEL]);
  return kb_(rows);
}
// اسم النبي مع اللقب الواجب: «ﷺ» لنبينا محمد، و«عليه السلام» لباقي الأنبياء
// «أ.» (أستاذة) قبل اسم المعلمة احترامًا، إلا لو بدأ الاسم بلقب أو كان الحساب للمطوّر
function teacherTitle_(u) { const n = String(u.name || '').trim(); if (!n || /^(أ|د|م)\s*[./]/.test(n)) return n; return (u.role === 'superadmin' ? 'م. ' : 'أ. ') + n; }
function honored_(p) { const n = String(p.name).replace(/\s*(ﷺ|عليه السلام)\s*$/, ''); return p.prophet_id === 'muhammad' ? n + ' ﷺ' : n + ' عليه السلام'; }
function suggestTitle_(p) { return p.prophet_id === 'muhammad' ? 'من سيرة سيدنا محمد ﷺ' : 'قصة سيدنا ' + honored_(p); }
// الموقع على https://imuntaha.com من الجذر. SITE_ORIGIN قد يُكتب بالمسار (الشكل القديم https://mrvoroo.github.io/Serah): نفصل الأصل عن رابط الموقع
function siteOrigin_() { const m = String(prop_('SITE_ORIGIN') || '').match(/^https?:\/\/[^/]+/); return m ? m[0] : 'https://imuntaha.com'; }
function siteUrl_() {
  if (prop_('SITE_URL')) return prop_('SITE_URL').replace(/\/$/, '');
  const s = String(prop_('SITE_ORIGIN') || '').replace(/\/$/, '');
  if (/^https?:\/\/[^/]+\/./.test(s)) return s;
  // عنوان GitHub Pages القديم كان تحت /Serah؛ الدومين الخاص من الجذر
  return /\.github\.io$/.test(siteOrigin_()) ? siteOrigin_() + '/Serah' : siteOrigin_();
}
// أصل الصفحة التي ترفع: الموقع نفسه أو التجربة المحلية فقط
function uploadOrigin_(o) {
  const v = String(o || '');
  return v === siteOrigin_() || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(v) ? v : siteOrigin_();
}
function botUsername_() {
  let u = prop_('BOT_USERNAME');
  if (!u) { try { const r = tg_('getMe', {}); if (r.ok) { u = r.result.username; props_().setProperty('BOT_USERNAME', u); } } catch (e) {} }
  return u || 'Serah_2026_bot';
}
// تنزيل ملف من تيليجرام إلى مجلد على درايف ومشاركته للعرض
function tgDownload_(file_id, folder, name) {
  const info = tg_('getFile', { file_id });
  if (!info.ok) return '';
  const blob = UrlFetchApp.fetch('https://api.telegram.org/file/bot' + prop_('BOT_TOKEN') + '/' + info.result.file_path).getBlob();
  // تيليجرام يرسل الملف بدون نوع (الرسائل الصوتية .oga)؛ بدون نوع صحيح لا يشغّله المتصفح من درايف
  const ext = String(info.result.file_path).split('.').pop().toLowerCase();
  const kind = folder === 'images' ? 'image/' : 'audio/', guess = MIME_BY_EXT[ext] || '';
  const type = guess.indexOf(kind) === 0 ? guess : (kind === 'image/' ? 'image/jpeg' : 'audio/ogg');
  blob.setContentType(type);
  blob.setName(name + '.' + (type === 'audio/ogg' ? 'ogg' : type === 'image/jpeg' ? 'jpg' : ext));
  const f = DriveApp.getFolderById(prop_('FOLDER_' + folder)).createFile(type === 'audio/ogg' ? webmBlob_(blob, name) : blob);
  share_(f.getId());
  return f.getId();
}
const MIME_BY_EXT = { oga: 'audio/ogg', ogg: 'audio/ogg', opus: 'audio/ogg', mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const AUDIO_CHUNK = 2.5 * 1024 * 1024;
// هل يحق للمستخدم سماع هذا الملف: تسجيل محاضرة في فصله (والطفل المنشورة فقط) أو صوت معتمد في صفحة نبي
function canHearAudio_(me, p, id) {
  if (!id) return false;
  const isT = RANK[me.role] >= RANK.teacher;
  if (me.role !== 'parent' && rows_('Lectures').some(l => l.audio_file_id === id && l.class_id === cls_(me, p) && (isT || l.status === 'published'))) return true;
  if (rows_('ProphetContent').some(c => c.kind === 'audio' && c.file_id === id && (isT || (truthy_(c.approved) && truthy_(c.visible))))) return true;
  // تسجيل صوتي مرفق بذكر أو دعاء أو حديث: للمعلمات، وللطفل لو مفتوح لفصله
  if (['AzkarRelease', 'DuaRelease', 'HadithRelease'].some(sh => rows_(sh).some(r => r.file_kind === 'audio' && String(r.file_id) === String(id) && (isT || (me.role === 'student' && classList_(r.classes).indexOf(String(me.class_id)) >= 0))))) return true;
  // رسالة صوتية من المنتهى: اللي وصلته الرسالة (وبدأت)، وصاحبها، والمطوّر
  const vm = rows_('Messages').find(m => m.audio && String(m.audio) === String(id));
  if (vm) return vm.by === me.user_id || me.role === 'superadmin' || (msgStarted_(vm) && msgFor_(vm, rows_('Users').find(u => u.user_id === me.user_id) || me));
  // تلاوة طفل: صاحبها، ومعلمات فصله، وولي أمره المربوط فقط (الملف غير مشارك للعامة)
  const rec = rows_('Recitations').find(r => String(r.file_id) === String(id));
  if (!rec) return false;
  if (rec.user_id === me.user_id) return true;
  if (isT) return sameClass_(me, rec.class_id);
  return me.role === 'parent' && rows_('ParentLinks').some(l => l.parent_id === me.user_id && l.kid_id === rec.user_id);
}
// Ogg/Opus ← WebM/Opus (نفس الصوت). لو فشل التحويل لأي سبب نحتفظ بالملف كما هو
function webmBlob_(blob, name) {
  try {
    const out = oggOpusToWebm_(Uint8Array.from(blob.getBytes()));
    return Utilities.newBlob(Array.from(out, b => (b > 127 ? b - 256 : b)), 'audio/webm', name + '.webm');
  } catch (e) { console.error('webm', e); return blob; }
}
function isOgg_(f) { return /ogg|opus/.test(f.getMimeType()) || /\.(ogg|oga|opus)$/i.test(f.getName()); }
// ملف صوت على درايف: لو Ogg نحفظ نسخة WebM ونرجع معرّفها، وإلا نفس المعرّف
function playableAudio_(id) {
  try {
    const f = DriveApp.getFileById(id);
    if (!isOgg_(f)) return id;
    const w = webmBlob_(f.getBlob(), String(f.getName()).replace(/\.[^.]+$/, ''));
    if (w.getContentType() !== 'audio/webm') return id;
    const copy = DriveApp.getFolderById(prop_('FOLDER_audio')).createFile(w);
    share_(copy.getId());
    return copy.getId();
  } catch (e) { console.error(e); return id; }
}
// مرة واحدة: كل تسجيلات المحاضرات وصفحات الأنبياء بصيغة Ogg تتحول WebM (الأصل باقٍ على درايف)
function convertOldAudio_() {
  let n = 0;
  rows_('Lectures').forEach(l => { if (!l.audio_file_id) return; const id = playableAudio_(l.audio_file_id); if (id !== l.audio_file_id) { update_('Lectures', 'lecture_id', l.lecture_id, { audio_file_id: id }); n++; } });
  rows_('ProphetContent').filter(c => c.kind === 'audio' && c.file_id).forEach(c => { const id = playableAudio_(c.file_id); if (id !== c.file_id) { update_('ProphetContent', 'item_id', c.item_id, { file_id: id }); n++; } });
  return n;
}
// نسخة من كل تسجيل محاضرة نوعه مجهول بالنوع الصحيح، وتحديث المحاضرة لتستخدمها (الأصل يبقى كما هو)
function fixAudioTypes_() {
  let fixed = 0;
  rows_('Lectures').forEach(l => {
    if (!l.audio_file_id) return;
    try {
      const f = DriveApp.getFileById(l.audio_file_id);
      if (/^audio\//.test(f.getMimeType())) return;
      const blob = f.getBlob().setContentType('audio/ogg');
      blob.setName(String(f.getName()).replace(/\.(oga|opus|bin)$/i, '') + '.ogg');
      const copy = DriveApp.getFolderById(prop_('FOLDER_audio')).createFile(blob);
      share_(copy.getId());
      update_('Lectures', 'lecture_id', l.lecture_id, { audio_file_id: copy.getId() });
      fixed++;
    } catch (e) { console.error(e); }
  });
  return fixed;
}
function audioOf_(m) { return m.voice || m.audio || (m.document && /audio/.test(m.document.mime_type || '') ? m.document : null); }

function onTelegram_(upd) {
  const m = upd.message; if (!m) return;
  if (m.chat.type && m.chat.type !== 'private') return; // البوت للمحادثات الخاصة فقط
  const chat = m.chat.id;
  // أوامر القائمة (/new@اسم_البوت) = نفس الأزرار
  const raw = (m.text || '').trim().replace(/^(\/\w+)@\w+/, '$1');
  const text = { '/new': BTN.NEW, '/mine': BTN.MINE, '/help': BTN.HELP, '/cancel': BTN.CANCEL, '/journey': BTN.JOURNEY }[raw] || raw;
  const st = getState_(chat);
  try { ensureBotMenu_(); } catch (e) { console.error(e); }

  // /start <رمز من الموقع> يربط مباشرة؛ غير ذلك نبدأ الربط بالأزرار.
  // (كود الفصل لم يعد يربط الحساب: الأطفال يعرفونه، فكان يسمح لأي أحد بربط نفسه كمعلمة)
  if (text.indexOf('/start') === 0) {
    const tok = text.split(/\s+/)[1] || '';
    const cache = CacheService.getScriptCache();
    const uid = /^[a-f0-9]{24}$/.test(tok) ? cache.get('tglink:' + tok) : null;
    const u = uid && rows_('Users').find(x => x.user_id === uid && RANK[x.role] >= RANK.teacher && x.active !== false);
    if (u) { cache.remove('tglink:' + tok); return linkChat_(chat, u); }
    if (teacherByChat_(chat)) { setState_(chat, 'idle', {}); return say_(chat, 'أهلًا وسهلًا بكِ مجددًا 🌷', menuKb_(teacherByChat_(chat))); }
    return startLink_(chat, 'السلام عليكم ورحمة الله وبركاته 🌙\nأهلًا وسهلًا بكِ في بوت منصة «رحلة مع الأنبياء».\nلربط حسابكِ تفضّلي باختيار فصلكِ:');
  }

  const t = teacherByChat_(chat);
  if (!t) return linkFlow_(chat, m, text, st);

  if (text === BTN.CANCEL) return cancel_(chat, t, st);
  if (tourBotPractice_(chat, t, m, st)) return;
  if (text === BTN.HELP) return say_(chat, HELP_TEXT, menuKb_(t));
  if (text === '/menu') return say_(chat, 'تفضّلي، الأزرار بالأسفل 👇', st.state === 'idle' ? menuKb_(t) : kb_([[BTN.CANCEL]]));
  if (text === BTN.MINE) return myLectures_(chat, t);
  if (text === BTN.NEW) { cleanup_(st); CacheService.getScriptCache().remove('tourtg:' + t.user_id); setState_(chat, 'await_audio', {}); return say_(chat, 'تفضّلي بإرسال تسجيل المحاضرة 🎙\n(رسالة صوتية أو ملف صوتي)', kb_([[BTN.CANCEL]])); }
  if (text === BTN.JOURNEY && RANK[t.role] >= RANK.admin) {
    const list = rows_('Prophets').filter(r => truthy_(r.visible)).sort(bySort_);
    if (!list.length) return say_(chat, 'يُرجى استيراد أقسام الرحلة من الموقع أولًا (رحلة الأنبياء ← استيراد).', menuKb_(t));
    cleanup_(st); setState_(chat, 'pc_prophet', {});
    return say_(chat, 'المحتوى عن أي نبي؟', prophetKb_(list.map(r => ({ prophet_id: r.prophet_id, name: String(r.name) })), false));
  }

  if (st.state === 'pc_content') {
    if (RANK[t.role] < RANK.admin) { setState_(chat, 'idle', {}); return say_(chat, 'محتوى الرحلة للمعلمة الأدمن فقط.', menuKb_(t)); }
    return prophetContent_(chat, t, m, text, st);
  }

  // تسجيل صوتي في أي وقت يبدأ محاضرة جديدة
  const file = audioOf_(m);
  if (file) {
    if (file.file_size && file.file_size > MAX_BOT_DOWNLOAD) {
      return say_(chat, 'عذرًا، حجم التسجيل أكبر من 20 ميجا فلا يستطيع البوت تنزيله 🙏\nيمكنكِ رفعه من صفحة الرفع في الموقع دون حدٍّ للحجم:\n' + siteUrl_() + '/teacher/login/?next=upload', menuKb_(t));
    }
    cleanup_(st);
    const audio = tgDownload_(file.file_id, 'audio', 'lecture_' + Date.now());
    if (!audio) return say_(chat, 'تعذّر تنزيل الملف، تفضّلي بالمحاولة مرة أخرى أو برفعه من صفحة الرفع.', menuKb_(t));
    setState_(chat, 'await_prophet', { lecture_id: id_('L'), audio_file_id: audio, duration: file.duration || '' });
    return say_(chat, 'وصل التسجيل بحمد الله ✔\nعن أي نبي تتحدث المحاضرة؟', prophetKb_(prophetList_(), true));
  }

  const d = st.data || {};
  switch (st.state) {
    case 'await_audio':
      return say_(chat, 'بانتظار تسجيل المحاضرة 🎙', kb_([[BTN.CANCEL]]));
    case 'await_prophet': {
      if (text === BTN.OTHER) { setState_(chat, 'await_title_text', d); return say_(chat, 'تفضّلي بكتابة عنوان المحاضرة ✍️', kb_([[BTN.CANCEL]])); }
      const p = prophetList_().find(x => x.name === text);
      if (!p) return say_(chat, 'تفضّلي باختيار النبي من الأزرار 👇', prophetKb_(prophetList_(), true));
      const title = suggestTitle_(p);
      setState_(chat, 'await_title_ok', Object.assign(d, { prophet_id: p.prophet_id, prophet_name: p.name, title }));
      return say_(chat, 'العنوان المقترح:\n«' + title + '»', kb_([[BTN.USE], [BTN.EDIT], [BTN.CANCEL]]));
    }
    case 'await_title_ok':
      if (text === BTN.USE) return askImages_(chat, d);
      if (text === BTN.EDIT) { setState_(chat, 'await_title_text', d); return say_(chat, 'تفضّلي بكتابة العنوان الذي تريدينه ✍️', kb_([[BTN.CANCEL]])); }
      return say_(chat, 'تفضّلي بالاختيار من الأزرار 👇', kb_([[BTN.USE], [BTN.EDIT], [BTN.CANCEL]]));
    case 'await_title_text':
      if (!text) return say_(chat, 'تفضّلي بكتابة العنوان في رسالة نصية ✍️', kb_([[BTN.CANCEL]]));
      return askImages_(chat, Object.assign(d, { title: text.slice(0, 120) }));
    case 'await_images':
      if (m.photo) {
        const best = m.photo[m.photo.length - 1];
        const fid = tgDownload_(best.file_id, 'images', 'img_' + d.lecture_id + '_' + Date.now());
        if (!fid) return say_(chat, 'تعذّر تنزيل إحدى الصور، تفضّلي بإعادة إرسالها.');
        append_('LectureImages', { image_id: id_('I'), lecture_id: d.lecture_id, sort: m.message_id, file_id: fid });
        setState_(chat, 'await_images', Object.assign(d, { n: (d.n || 0) + 1 }));
        return; // الألبوم يصل صورة صورة؛ لا نرد على كل واحدة
      }
      if (text === BTN.DONE_IMG || text === BTN.NO_IMG) {
        setState_(chat, 'await_confirm', d);
        const mins = Number(d.duration) ? Math.max(1, Math.round(Number(d.duration) / 60)) + ' دقيقة' : '—';
        return say_(chat, '📋 ملخص المحاضرة\nالعنوان: ' + d.title + '\nعن: ' + (d.prophet_name || 'موضوع آخر') + '\nالصور: ' + (d.n || 0) + '\nالمدة: ' + mins,
          kb_([[BTN.SEND], [BTN.CANCEL]]));
      }
      return say_(chat, 'أرسلي الصور، أو اضغطي «' + BTN.DONE_IMG + '» / «' + BTN.NO_IMG + '» 👇', kb_([[BTN.DONE_IMG], [BTN.NO_IMG], [BTN.CANCEL]]));
    case 'await_confirm':
      if (text === BTN.SEND) return submitLecture_(chat, t, d);
      return say_(chat, 'تفضّلي بالضغط على «' + BTN.SEND + '» أو «' + BTN.CANCEL + '» 👇', kb_([[BTN.SEND], [BTN.CANCEL]]));
    case 'pc_prophet': {
      const r = rows_('Prophets').find(x => String(x.name) === text && truthy_(x.visible));
      if (!r) return say_(chat, 'تفضّلي باختيار النبي من الأزرار 👇');
      setState_(chat, 'pc_content', { prophet_id: r.prophet_id, prophet_name: String(r.name), n: 0 });
      return say_(chat, 'تفضّلي بإرسال المحتوى عن سيدنا ' + honored_(r) + ': صوت أو صور أو نص أو رابط يوتيوب.\nيُحفظ كل عنصر «بانتظار الاعتماد»، وعند الانتهاء اضغطي «' + BTN.DONE + '».', kb_([[BTN.DONE], [BTN.CANCEL]]));
    }
  }
  return say_(chat, 'تفضّلي بالاختيار من الأزرار بالأسفل 👇', menuKb_(t));
}

function askImages_(chat, d) {
  setState_(chat, 'await_images', Object.assign(d, { n: d.n || 0 }));
  return say_(chat, 'أحسنتِ ✔ «' + d.title + '»\nأرسلي صور المحاضرة إن وُجدت (يمكن إرسالها ألبومًا)، ثم اضغطي «' + BTN.DONE_IMG + '».\nوإن لم تكن هناك صور فاضغطي «' + BTN.NO_IMG + '».',
    kb_([[BTN.DONE_IMG], [BTN.NO_IMG], [BTN.CANCEL]]));
}

function submitLecture_(chat, t, d) {
  const l = append_('Lectures', { lecture_id: d.lecture_id, class_id: cls_(t, {}), title: d.title, date: now_().slice(0, 10), audio_file_id: d.audio_file_id,
    duration_sec: d.duration, status: 'draft', created_by: t.user_id, created_at: now_(), prophet_id: d.prophet_id || '' });
  setState_(chat, 'idle', {});
  audit_(t, 'bot.createLecture', 'Lectures', l.lecture_id, { title: l.title, images: d.n || 0 });
  // إشعار الأدمن: محاضرة تنتظر المراجعة، مع زر يفتح صفحة المحاضرات
  rows_('Users').filter(u => RANK[u.role] >= RANK.admin && u.active !== false && u.telegram_id && String(u.telegram_id) !== String(chat)).forEach(a => {
    try {
      say_(a.telegram_id, '🆕 محاضرة جديدة بانتظار مراجعتكِ الكريمة\n«' + l.title + '»\nمن: ' + teacherTitle_(t),
        { reply_markup: { inline_keyboard: [[{ text: 'فتح للمراجعة', url: siteUrl_() + '/teacher/lectures/' }]] } });
    } catch (e) { console.error(e); }
  });
  return say_(chat, 'جزاكِ الله خيرًا ✨\nأُرسلت «' + l.title + '» للمراجعة، وهي محفوظة مسودةً حتى تُنشر للأطفال.', menuKb_(t));
}

// إلغاء أي خطوة: صور محاضرة لم تُرسل بعد تُحذف من الجدول
function cleanup_(st) {
  const d = st.data || {};
  if (d.lecture_id && ['await_prophet', 'await_title_ok', 'await_title_text', 'await_images', 'await_confirm'].indexOf(st.state) >= 0
      && !rows_('Lectures').some(l => l.lecture_id === d.lecture_id)) remove_('LectureImages', 'lecture_id', d.lecture_id);
}
function cancel_(chat, t, st) {
  cleanup_(st);
  setState_(chat, 'idle', {});
  return say_(chat, 'تم الإلغاء ✔', menuKb_(t));
}

function myLectures_(chat, t) {
  const list = rows_('Lectures').filter(l => l.created_by === t.user_id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5);
  const lines = list.map(l => (l.status === 'published' ? '✅ منشورة' : '📝 مسودة') + ' — ' + l.title);
  return say_(chat, list.length ? 'آخر محاضراتكِ:\n' + lines.join('\n') : 'لا توجد محاضرات بعد. اضغطي «' + BTN.NEW + '» لرفع أول محاضرة 🎙', menuKb_(t));
}

// محتوى صفحة النبي من البوت (للأدمن): كل رسالة عنصر جديد غير معتمد
function prophetContent_(chat, t, m, text, st) {
  const d = st.data || {};
  if (text === BTN.DONE) {
    setState_(chat, 'idle', {});
    return say_(chat, 'حُفظ ' + (d.n || 0) + ' عنصر عن سيدنا ' + honored_({ prophet_id: d.prophet_id, name: d.prophet_name }) + ' ✨\nيمكنكِ اعتمادها من الموقع: رحلة الأنبياء ← المحتوى.', menuKb_(t));
  }
  let item = null;
  const audio = audioOf_(m);
  if (audio) {
    if (audio.file_size && audio.file_size > MAX_BOT_DOWNLOAD) return say_(chat, 'عذرًا، الملف أكبر من 20 ميجا، يمكنكِ رفعه من صفحة المحتوى في الموقع.');
    const fid = tgDownload_(audio.file_id, 'audio', 'prophet_' + d.prophet_id + '_' + Date.now());
    if (fid) item = { kind: 'audio', file_id: fid, body: m.caption || '' };
  } else if (m.photo) {
    const fid = tgDownload_(m.photo[m.photo.length - 1].file_id, 'images', 'prophet_' + d.prophet_id + '_' + Date.now());
    if (fid) item = { kind: 'image', file_id: fid, body: m.caption || '' };
  } else if (text) {
    const link = (text.match(/https?:\/\/\S+/) || [''])[0];
    const yt = link && youtubeId_(link);
    item = yt ? { kind: 'youtube', url: yt, body: text.replace(link, '').trim() } : { kind: 'text', body: text.slice(0, 5000) };
  }
  if (!item) return say_(chat, 'أرسلي صوتًا أو صورة أو نصًّا أو رابط يوتيوب، أو اضغطي «' + BTN.DONE + '».');
  const sort = rows_('ProphetContent').filter(c => c.prophet_id === d.prophet_id).length;
  append_('ProphetContent', Object.assign({ item_id: id_('c'), prophet_id: d.prophet_id, title: '', body: '', file_id: '', url: '', sort, visible: true, approved: false, created_by: t.user_id, created_at: now_() }, item));
  setState_(chat, 'pc_content', Object.assign(d, { n: (d.n || 0) + 1 }));
  return say_(chat, '✔ حُفظ (' + { audio: 'صوت', image: 'صورة', youtube: 'فيديو', text: 'نص' }[item.kind] + ')');
}

/* ===== ربط حساب المعلمة من داخل البوت: الفصل ← اسمها ← رمزها بلوحة أرقام =====
 * الأرقام تُحذف من المحادثة فورًا، ويُطبق منع التخمين نفسه المستخدم في الموقع */
function startLink_(chat, msg) {
  const classes = rows_('Classes');
  setState_(chat, 'link_class', {});
  return say_(chat, msg, kb_(rowsOf_(classes.map(c => String(c.name)), 2)));
}
function linkChat_(chat, u) {
  rows_('Users').filter(x => String(x.telegram_id) === String(chat) && x.user_id !== u.user_id).forEach(x => update_('Users', 'user_id', x.user_id, { telegram_id: '' }));
  update_('Users', 'user_id', u.user_id, { telegram_id: chat });
  setState_(chat, 'idle', {});
  audit_(u, 'bot.link', 'Users', u.user_id);
  return say_(chat, 'أهلًا وسهلًا بكِ ' + teacherTitle_(u) + ' 🌷\nيسعدنا انضمامكِ، وقد رُبط حسابكِ بالبوت بنجاح.\nلرفع محاضرة اضغطي «' + BTN.NEW + '» ثم أرسلي التسجيل.', menuKb_(u));
}
const PIN_PAD = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], [BTN.DEL, '0', BTN.OK]];
function linkFlow_(chat, m, text, st) {
  const d = st.data || {};
  if (st.state === 'link_class') {
    const c = rows_('Classes').find(x => String(x.name) === text);
    if (!c) return startLink_(chat, 'تفضّلي باختيار فصلكِ من الأزرار 👇');
    const staff = rows_('Users').filter(u => u.class_id === c.class_id && RANK[u.role] >= RANK.teacher && u.active !== false);
    if (!staff.length) return startLink_(chat, 'لا توجد معلمات في هذا الفصل. اختاري فصلًا آخر:');
    setState_(chat, 'link_teacher', { class_id: c.class_id });
    return say_(chat, 'تفضّلي باختيار اسمكِ:', kb_(rowsOf_(staff.map(u => String(u.name)), 2)));
  }
  if (st.state === 'link_teacher') {
    const u = rows_('Users').find(x => x.class_id === d.class_id && String(x.name) === text && RANK[x.role] >= RANK.teacher && x.active !== false);
    if (!u) return startLink_(chat, 'اختاري فصلكِ من الأزرار 👇');
    const r = tg_('sendMessage', Object.assign({ chat_id: chat, text: 'تفضّلي بإدخال رمزكِ السري من الأزرار:\n' + dots_('') }, kb_(PIN_PAD)));
    pinCache_(chat, '');
    setState_(chat, 'link_pin', { user_id: u.user_id, mid: r && r.ok ? r.result.message_id : '' });
    return;
  }
  if (st.state === 'link_pin') {
    try { tg_('deleteMessage', { chat_id: chat, message_id: m.message_id }); } catch (e) {} // لا يبقى أي رقم في المحادثة
    const digit = normDigits_(text);
    // الأرقام في الذاكرة المؤقتة (10 دقائق) لا في شيت BotState حتى لا يُحفظ رمز المعلمة نصًا واضحًا
    let pin = pinCache_(chat);
    if (/^\d$/.test(digit) && pin.length < 12) pin += digit;
    else if (text === BTN.DEL) pin = pin.slice(0, -1);
    else if (text === BTN.OK) { pinCache_(chat, ''); return checkLinkPin_(chat, d, pin); }
    else { pinCache_(chat, ''); return startLink_(chat, 'اختاري فصلكِ من الأزرار 👇'); }
    pinCache_(chat, pin);
    if (d.mid) tg_('editMessageText', { chat_id: chat, message_id: d.mid, text: 'تفضّلي بإدخال رمزكِ السري من الأزرار:\n' + dots_(pin) });
    return;
  }
  return startLink_(chat, 'هذا البوت مخصص للمعلمات 🌙\nلربط حسابكِ تفضّلي باختيار فصلكِ:');
}
function pinCache_(chat, v) {
  const c = CacheService.getScriptCache(), k = 'tgpin:' + chat;
  if (v === undefined) return String(c.get(k) || '');
  if (v) c.put(k, v, 600); else c.remove(k);
  return v;
}
function dots_(pin) { return pin ? '●'.repeat(pin.length) : '○○○○○○'; }
function checkLinkPin_(chat, d, pin) {
  const u = rows_('Users').find(x => x.user_id === d.user_id);
  if (!u) return startLink_(chat, 'اختاري فصلكِ من الأزرار 👇');
  const key = 'login:' + staffName_(u.name);
  let a;
  try { a = checkLock_(key); } catch (e) { setState_(chat, 'link_class', {}); return say_(chat, String(e.message || e), kb_(rowsOf_(rows_('Classes').map(c => String(c.name)), 2))); }
  if (u.active === false || u.pin_hash !== hashPin_(pin)) {
    const lockMin = failAttempt_(key, a);
    setState_(chat, 'link_pin', { user_id: d.user_id, mid: d.mid });
    if (d.mid) tg_('editMessageText', { chat_id: chat, message_id: d.mid, text: 'تفضّلي بإدخال رمزكِ السري من الأزرار:\n' + dots_('') });
    return say_(chat, lockMin ? 'الرمز غير صحيح. محاولات كثيرة، تفضّلي بالانتظار ' + lockMin + ' دقيقة' : 'الرمز غير صحيح، تفضّلي بالمحاولة مرة أخرى');
  }
  clearAttempts_(key, a);
  return linkChat_(chat, u);
}

/** (غير مستخدمة — البوت يعمل بالاستعلام الدوري، انظر installPolling) */
function setWebhook() {
  const url = ScriptApp.getService().getUrl() + '?k=' + prop_('WEBHOOK_KEY');
  Logger.log(JSON.stringify(tg_('setWebhook', { url, allowed_updates: ['message'], drop_pending_updates: true })));
}

/** أنشئ أول فصل ومعلمة (عدّل القيم ثم شغّلها مرة واحدة) */
function seedFirstClass() {
  const teacherPin = '1234'; // غيّره فورًا
  const t = append_('Users', { user_id: id_('U'), role: 'admin', name: 'المعلمة', class_id: '', avatar: '', pin_hash: hashPin_(teacherPin), city: 'Riyadh', country: 'SA', active: true, created_at: now_() });
  const code = 'SERAH' + Math.floor(100 + Math.random() * 900);
  const c = append_('Classes', { class_id: id_('C'), name: 'الفصل الأول', teacher_id: t.user_id, join_code: code, created_at: now_() });
  update_('Users', 'user_id', t.user_id, { class_id: c.class_id });
  Logger.log('كود الفصل: ' + code + ' | رمز المعلمة المؤقت: ' + teacherPin);
}

/**
 * حساب المطوّر (م.احمد، superadmin). الرمز لا يُكتب في الكود أبدًا:
 * 1) Project Settings ← Script Properties ← أضف NEW_SUPER_PIN = رمزك (6 أرقام على الأقل)
 * 2) شغّل هذه الدالة من المحرر. تنشئ الحساب (أو تغيّر رمزه لو موجود) ثم تحذف NEW_SUPER_PIN تلقائيًا.
 */
function createSuperAdmin() {
  const pin = normDigits_(prop_('NEW_SUPER_PIN'));
  if (!/^\d{6,}$/.test(pin)) throw new Error('ضع NEW_SUPER_PIN في Script Properties (6 أرقام على الأقل) ثم شغّلها مرة أخرى');
  const NAME = 'احمد';
  ensureSheet_('Users'); ensureSheet_('AuditLog');
  const existing = rows_('Users').find(u => u.role === 'superadmin');
  let user_id;
  if (existing) {
    user_id = existing.user_id;
    update_('Users', 'user_id', user_id, { pin_hash: hashPin_(pin), active: true });
  } else {
    if (rows_('Users').some(u => u.role !== 'student' && staffName_(u.name) === staffName_(NAME))) throw new Error('يوجد حساب آخر بنفس الاسم');
    user_id = id_('U');
    append_('Users', { user_id, role: 'superadmin', name: NAME, class_id: '', avatar: '', pin_hash: hashPin_(pin), active: true, created_at: now_() });
  }
  props_().deleteProperty('NEW_SUPER_PIN');
  audit_({ user_id, role: 'superadmin' }, existing ? 'superadmin.resetPin' : 'superadmin.create', 'Users', user_id);
  Logger.log((existing ? 'تم تغيير رمز حساب ' : 'تم إنشاء حساب ') + NAME + ' ✔ — ادخل من صفحة دخول المعلمة بالاسم والرمز');
}

/* ============ 6) استلام رسائل البوت بالاستعلام الدوري ============
 * ويب هوك تيليجرام لا يتوافق مع Apps Script (يردّ بتحويل 302 فيعيد تيليجرام الإرسال بلا توقف)،
 * لذلك نسأل تيليجرام كل دقيقة عن الرسائل الجديدة. */
function pollTelegram() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const offset = Number(prop_('TG_OFFSET') || 0);
    const r = tg_('getUpdates', { offset: offset, timeout: 0, limit: 20, allowed_updates: ['message'] });
    if (!r.ok) return;
    r.result.forEach(upd => {
      props_().setProperty('TG_OFFSET', String(upd.update_id + 1)); // نسجّل قبل المعالجة لمنع التكرار
      try { onTelegram_(upd); } catch (e) { console.error(e); }
    });
  } finally { lock.releaseLock(); }
}

/** شغّلها مرة واحدة: تلغي الويب هوك وتنشئ مشغّلًا يعمل كل دقيقة */
function installPolling() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'pollTelegram').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('pollTelegram').timeBased().everyMinutes(1).create();
  Logger.log(JSON.stringify(tg_('deleteWebhook', { drop_pending_updates: true })));
}

/** يحذف مشغّل الاستعلام الدوري (يُستخدم بعد التحويل إلى ويب هوك عبر Cloudflare) */
function removePolling() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'pollTelegram').forEach(t => ScriptApp.deleteTrigger(t));
}

/** يضبط ويب هوك تيليجرام على عنوان الوسيط (Cloudflare Worker) */
function setRelayWebhook(relayUrl, secret) {
  Logger.log(JSON.stringify(tg_('setWebhook', { url: relayUrl, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true })));
}

/* ============ المرحلة 6: جدول الصلوات والإشعارات ============ */
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
// اليوم بصيغة رقمية yyyymmdd (الشيت يحوّل نص التاريخ لكائن Date، فنخزّنه رقمًا)
function dayNum_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) throw new Error('تاريخ غير صحيح');
  return Number(m[1] + m[2] + m[3]);
}
// كل صلوات المستخدم { yyyymmdd: [...] } من الذاكرة المؤقتة (٦ ساعات)، وإلا من الشيت مرة واحدة
function userPrayers_(user_id) {
  const c = CacheService.getScriptCache(), ck = 'plog:' + user_id + ':' + (c.get('plogv:' + user_id) || '0');
  try { const hit = c.get(ck); if (hit) return JSON.parse(hit); } catch (e) { /* نقرأ من الشيت */ }
  const m = {};
  rows_('PrayerLog').forEach(r => { if (r.user_id === user_id) m[String(Number(r.day))] = String(r.prayers || '').split(',').filter(x => PRAYERS.indexOf(x) >= 0); });
  try { c.put(ck, JSON.stringify(m), 6 * 3600); } catch (e) { console.error(e); }
  return m;
}
function dayOffset_(n) { const d = new Date(Date.now() + n * 864e5); return Number(d.toISOString().slice(0, 10).replace(/-/g, '')); }

// خوادم الإشعارات المعروفة فقط (حتى لا يُستغل الخادم لإرسال طلبات لأي عنوان)
const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;
// ask: «صليت الظهر؟» بعد الأذان بنصف ساعة (يفتح جدول الصلاة ليعلّم عليها)
const PUSH_KINDS = /^((p|pre|ask):(fajr|dhuhr|asr|maghrib|isha)|dhikr|duha|fri|am|pm)$/;
const PUSH_PRAYER = /^(p|pre|ask):/;
const PUSH_MAX_PLAN = 400;

Object.assign(POLICY, {
  prayerLog: { min: 'student', parent: 1 }, markPrayer: { min: 'student', write: 1, parent: 1 },
  pushConfig: { min: 'student', parent: 1 }, pushSubscribe: { min: 'student', write: 1, parent: 1 }, pushUnsubscribe: { min: 'student', write: 1, parent: 1 },
  pullNotices: { min: null }
});

Object.assign(ACTIONS, {
  // سجل صلوات الطفل في مدى أيام (حتى ٦٣ يومًا): { days: { 'yyyy-mm-dd': ['fajr', ...] } }
  prayerLog: (p, me) => {
    const from = dayNum_(p.from), to = dayNum_(p.to);
    const utc = (n) => Date.UTC(Math.floor(n / 1e4), Math.floor(n / 100) % 100 - 1, n % 100);
    if (to < from || (utc(to) - utc(from)) / 864e5 > 63) throw new Error('المدى كبير');
    const all = userPrayers_(me.user_id), days = {};
    Object.keys(all).forEach(k => {
      const d = Number(k);
      if (d < from || d > to) return;
      days[k.slice(0, 4) + '-' + k.slice(4, 6) + '-' + k.slice(6, 8)] = all[k];
    });
    return { days };
  },

  // الطفل أو المعلمة تعلّم أنها صلّت (أو يلغي): اليوم أو ما قبله حتى ٣٥ يومًا، ولا يوم في المستقبل (يوم سماح لفرق التوقيت)
  markPrayer: (p, me) => {
    const day = dayNum_(p.date), prayer = String(p.prayer || '');
    if (PRAYERS.indexOf(prayer) < 0) throw new Error('صلاة غير معروفة');
    if (day > dayOffset_(1) || day < dayOffset_(-35)) throw new Error('لا يمكن تعديل هذا اليوم');
    rate_('prayer:' + me.user_id, 120, 600);
    const done = p.done === true || p.done === 'true';
    return withLock_(() => {
      const key = me.user_id + ':' + day;
      const row = rows_('PrayerLog').find(r => r.key === key);
      const set = row ? String(row.prayers || '').split(',').filter(x => PRAYERS.indexOf(x) >= 0) : [];
      const i = set.indexOf(prayer);
      if (done && i < 0) set.push(prayer);
      if (!done && i >= 0) set.splice(i, 1);
      const prayers = PRAYERS.filter(x => set.indexOf(x) >= 0).join(',');
      // لإشعار «صليت؟»: تعليم صلاة اليوم يمنعه (لا صلاة أمس)، والإلغاء يرجّعه
      if (day >= dayOffset_(0)) { const ck = 'pm:' + me.user_id + ':' + prayer; try { if (done) CacheService.getScriptCache().put(ck, String(Math.floor(Date.now() / 1000)), 3 * 3600); else CacheService.getScriptCache().remove(ck); } catch (e) { console.error(e); } }
      if (row) update_('PrayerLog', 'key', key, { prayers, updated_at: now_() });
      else append_('PrayerLog', { key, user_id: me.user_id, day, prayers, updated_at: now_() });
      // نسخة السجل المخزّنة تُلغى بتغيير إصدارها (حتى قراءة متزامنة لا تخزّن نسخة قديمة)
      try { CacheService.getScriptCache().put('plogv:' + me.user_id, String(Date.now()), 21600); } catch (e) { console.error(e); }
      return prayers ? prayers.split(',') : [];
    });
  },

  pushConfig: () => ({ publicKey: vapid_().pub }),

  // تسجيل جهاز للإشعارات مع جدول مواعيده (يحسبه التطبيق من مواقيت الصلاة وتفضيلات الطفل)
  pushSubscribe: (p, me) => {
    const endpoint = String(p.endpoint || '');
    if (endpoint.length > 1000 || !PUSH_HOSTS.test(endpoint)) throw new Error('خدمة إشعارات غير مدعومة');
    rate_('psub:' + me.user_id, 30, 3600);
    const plan = cleanPlan_(p.plan), prefs = cleanPrefs_(p.prefs);
    // رقم ثابت للجهاز (يولّده التطبيق): لو نفس الجهاز اتسجل بعنوان جديد، القديم يتشال، فالإشعار ما يوصلش مرتين
    const device = /^[A-Za-z0-9_-]{8,64}$/.test(String(p.device || '')) ? String(p.device) : '';
    const host = (u) => String(u).split('/')[2] || '';
    if (me.role !== 'student') prefs.tasks = false; // إشعارات المهام للأطفال فقط
    if (me.role !== 'parent') prefs.digest = false; // الملخص الأسبوعي لأولياء الأمور فقط
    return withLock_(() => {
      // اشتراكات نفس الجهاز القديمة (نفس الرقم، أو قديمة من غير رقم على نفس خدمة الإشعارات)
      if (device) rows_('PushSubs').filter(s => s.user_id === me.user_id && s.endpoint !== endpoint
        && (s.device === device || (!s.device && host(s.endpoint) === host(endpoint)))).forEach(s => remove_('PushSubs', 'sub_id', s.sub_id));
      const same = rows_('PushSubs').filter(s => s.endpoint === endpoint), old = same.find(s => s.user_id === me.user_id) || same[0];
      // نفس العنوان متسجل أكتر من مرة: يفضل صف واحد
      same.forEach(s => { if (s !== old) remove_('PushSubs', 'sub_id', s.sub_id); });
      if (old) {
        if (old.user_id !== me.user_id) remove_('PushSubs', 'sub_id', old.sub_id); // نفس الجهاز لطفل آخر: يبدأ من جديد
        else { update_('PushSubs', 'sub_id', old.sub_id, { plan: JSON.stringify(plan), prefs: JSON.stringify(prefs), last_seen: now_(), fails: 0, device: device || old.device || '' }); pushWake_(plan); return { key: old.pull_key }; }
      }
      // حد للأجهزة لكل طفل (يُحذف الأقدم)
      const mine = rows_('PushSubs').filter(s => s.user_id === me.user_id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      while (mine.length >= 5) remove_('PushSubs', 'sub_id', mine.shift().sub_id);
      const key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      append_('PushSubs', { sub_id: id_('PS'), user_id: me.user_id, class_id: me.class_id || '', endpoint, pull_key: key,
        plan: JSON.stringify(plan), prefs: JSON.stringify(prefs), created_at: now_(), last_seen: now_(), fails: 0, device });
      pushWake_(plan);
      return { key };
    });
  },

  pushUnsubscribe: (p, me) => withLock_(() => {
    rows_('PushSubs').filter(x => x.endpoint === String(p.endpoint || '') && x.user_id === me.user_id).forEach(s => remove_('PushSubs', 'sub_id', s.sub_id));
    return true;
  }),

  // عامل الخدمة يسحب نص الإشعار بمفتاح خاص بالجهاز فقط (لا يحمل رمز دخول الطفل)
  pullNotices: (p) => {
    const key = String(p.key || '');
    if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('مفتاح غير صالح');
    rate_('pull:' + key.slice(0, 12), 60, 3600);
    const s = rows_('PushSubs').find(x => x.pull_key === key);
    if (!s) throw new Error('الجهاز غير مسجّل');
    const cache = CacheService.getScriptCache(), ck = 'pq:' + s.sub_id;
    const items = JSON.parse(cache.get(ck) || '[]');
    cache.remove(ck);
    return { items };
  }
});

function cleanPlan_(plan) {
  if (!Array.isArray(plan)) return [];
  const now = Math.floor(Date.now() / 1000), out = [];
  plan.slice(0, PUSH_MAX_PLAN * 2).forEach(e => {
    if (!Array.isArray(e)) return;
    const ts = Math.floor(Number(e[0])), kind = String(e[1] || ''), idx = Math.max(0, Math.min(99, Math.floor(Number(e[2]) || 0)));
    if (!isFinite(ts) || ts < now - 86400 || ts > now + 16 * 86400 || !PUSH_KINDS.test(kind)) return;
    out.push([ts, kind, idx]);
  });
  out.sort((a, b) => a[0] - b[0]);
  // تنبيهات الصلاة: واحد لكل نوع كل ١٢ ساعة، و«قبل الصلاة» لازم يسبق أذانها بـ٨–١٢ دقيقة
  const prayers = [], lastKind = {};
  out.forEach(e => {
    if (!PUSH_PRAYER.test(e[1]) || e[0] - (lastKind[e[1]] || -Infinity) < 12 * 3600) return;
    if (/^pre:/.test(e[1]) && !out.some(x => x[1] === 'p:' + e[1].slice(4) && x[0] - e[0] >= 480 && x[0] - e[0] <= 720)) return;
    lastKind[e[1]] = e[0]; prayers.push(e);
  });
  // باقي التذكيرات متوزعة: بينها ٤٥ دقيقة على الأقل، وبعيدة عن أي تنبيه صلاة بـ٢٠ دقيقة، وحد يومي
  const kept = prayers.slice(), perDay = {};
  let last = -Infinity;
  out.forEach(e => {
    if (PUSH_PRAYER.test(e[1])) return;
    const day = Math.floor(e[0] / 86400);
    if (e[0] - last < 2700 || (perDay[day] || 0) >= 8 || prayers.some(x => Math.abs(x[0] - e[0]) < 1200)) return;
    last = e[0]; perDay[day] = (perDay[day] || 0) + 1; kept.push(e);
  });
  kept.sort((a, b) => a[0] - b[0]);
  return kept.slice(0, PUSH_MAX_PLAN);
}
function cleanPrefs_(v) { const o = v && typeof v === 'object' ? v : {}; return { tasks: o.tasks !== false && o.tasks !== 'false', digest: o.digest !== false && o.digest !== 'false' }; }

// يضيف رسالة لطابور الجهاز (يسحبها عامل الخدمة عند وصول الإشعار)
function queuePush_(sub_id, item) {
  const cache = CacheService.getScriptCache(), ck = 'pq:' + sub_id;
  const items = JSON.parse(cache.get(ck) || '[]');
  items.push(item);
  cache.put(ck, JSON.stringify(items.slice(-10)), 6 * 3600);
}

// اختبار أو واجب جديد: إشعار لأطفال الفصل الذين فعّلوا إشعارات المهام (يُرسل في الدورة التالية)
function notifyClassTask_(class_id, kind, title) {
  try {
    const cache = CacheService.getScriptCache(), rk = 'ntf:' + class_id, n = Number(cache.get(rk) || 0) + 1;
    cache.put(rk, String(n), 3600);
    if (n > 10) return;
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const subs = rows_('PushSubs').filter(s => { const u = users[s.user_id]; return u && !inactive_(u) && u.role === 'student' && String(u.class_id) === String(class_id) && JSON.parse(s.prefs || '{}').tasks !== false; });
    const due = JSON.parse(cache.get('push:due') || '[]');
    subs.forEach(s => {
      queuePush_(s.sub_id, kind === 'quiz' ? { kind: 'quiz', title: 'اختبار جديد ✨', body: String(title).slice(0, 80), url: '/kid/tasks/' }
        : { kind: 'hw', title: 'واجب جديد 📝', body: String(title).slice(0, 80), url: '/kid/tasks/' });
      if (due.indexOf(s.sub_id) < 0) due.push(s.sub_id);
    });
    cache.put('push:due', JSON.stringify(due.slice(-500)), 6 * 3600);
  } catch (e) { console.error(e); }
}

// أقرب موعد قادم في جدول جهاز: المشغّل يصحى له بدل ما يقرأ الجداول كل دقيقة
function pushWake_(plan) {
  // أي موعد لم يُرسل بعد (حتى لو فات قبل ثوانٍ من الاشتراك) يصحّي المشغّل
  const after = Number(prop_('PUSH_LAST') || 0), nx = (plan || []).find(e => e[0] > after);
  if (!nx) return;
  const cur = Number(prop_('PUSH_NEXT') || 0);
  if (!cur || nx[0] < cur) props_().setProperty('PUSH_NEXT', String(nx[0]));
}

/** مشغّل كل دقيقة: يرسل الإشعارات التي حان وقتها (أذان الصلاة يوصل في دقيقته تقريبًا).
 * أغلب الدقائق مفيش حاجة: يخرج فورًا من غير ما يقرأ الجداول (توفيرًا لحصة جوجل المجانية). */
function pushTick() {
  const now = Math.floor(Date.now() / 1000);
  const cache0 = CacheService.getScriptCache();
  const next = Number(prop_('PUSH_NEXT') || 0);
  const pushDue = !next || now >= next || !!cache0.get('push:due');
  if (!pushDue && !prop_('LIVE_ON')) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    try { autoEndLive_(); } catch (e) { console.error(e); }
    if (!pushDue) return; // صحيان للمحاضرة فقط
    let msgNext = 0;
    try { msgNext = schedPush_(now); } catch (e) { console.error(e); }
    props_().setProperty('PUSH_NEXT', String(now + 300)); // لو الدورة فشلت: نعيد بعد ٥ دقائق مش كل دقيقة
    const last = Number(prop_('PUSH_LAST') || now - 300);
    props_().setProperty('PUSH_LAST', String(now));
    const cache = CacheService.getScriptCache();
    const due = JSON.parse(cache.get('push:due') || '[]'); cache.remove('push:due');
    const send = [], users = {};
    let soonest = now + 6 * 3600; // لو مفيش مواعيد: نصحى كل ٦ ساعات للاطمئنان
    rows_('Users').forEach(u => { users[u.user_id] = u; });
    rows_('PushSubs').forEach(s => {
      if (inactive_(users[s.user_id]) || Number(s.fails || 0) >= 5) { remove_('PushSubs', 'sub_id', s.sub_id); return; }
      let plan = [];
      try { plan = JSON.parse(s.plan || '[]'); } catch (e) {}
      const nx = plan.find(e => e[0] > now);
      if (nx && nx[0] < soonest) soonest = nx[0];
      // لا نرسل إلا آخر موعد فات منذ الدورة السابقة (حتى لا تتراكم الإشعارات لو توقف المشغّل)
      const hits = plan.filter(e => e[0] > Math.max(last, now - 1800) && e[0] <= now);
      let hit = hits.length ? hits[hits.length - 1] : null;
      if (hit && /^ask:/.test(hit[1]) && markedSince_(s.user_id, hit[1].slice(4), hit[0] - 1800)) hit = null; // علّم عليها خلاص
      // تذكير الأذكار للطفل فقط لو فصله فُتح له ذكر واحد على الأقل
      if (hit && /^(am|pm)$/.test(hit[1]) && users[s.user_id].role === 'student' && !releasedClasses_()[String(users[s.user_id].class_id)]) hit = null;
      if (hit) queuePush_(s.sub_id, { kind: hit[1], idx: hit[2], ts: hit[0] }); // ts: الجهاز يعرف الموعد فما يكررهوش
      if (hit || due.indexOf(s.sub_id) >= 0) send.push(s);
    });
    if (msgNext && msgNext < soonest) soonest = Math.max(now + 30, msgNext);
    props_().setProperty('PUSH_NEXT', String(soonest));
    if (!send.length) return;
    sendPush_(send).forEach(({ sub, code }) => {
      if (code === 404 || code === 410) remove_('PushSubs', 'endpoint', sub.endpoint); // الجهاز ألغى الاشتراك
      else if (code >= 400) update_('PushSubs', 'sub_id', sub.sub_id, { fails: Number(sub.fails || 0) + 1 });
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

// هل علّم صاحب الجهاز على هذه الصلاة بعد أذانها؟ (لا يُعلَّم على صلاة قبل وقتها، فالتعديل بعد الأذان يعني أنه صلّاها)
// markPrayer يكتب وقت التعليم في الذاكرة المؤقتة (٣ ساعات)، فلا نقرأ سجل الصلوات كله في كل دورة
function markedSince_(user_id, prayer, sinceSec) {
  const at = Number(CacheService.getScriptCache().get('pm:' + user_id + ':' + prayer) || 0);
  return at >= sinceSec;
}

function installPushTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'pushTick').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('pushTick').timeBased().everyMinutes(1).create();
}

// يرسل إشعارًا واحدًا لكل جهاز حتى لو متسجل أكتر من مرة بنفس العنوان (الطابور بيتملي لكل صف، فأي مفتاح مع الجهاز يلاقي النص)
function sendPush_(subs) {
  const seen = {}, one = subs.filter(s => !seen[s.endpoint] && (seen[s.endpoint] = 1));
  return UrlFetchApp.fetchAll(one.map(s => pushRequest_(s.endpoint))).map((r, i) => ({ sub: one[i], code: r.getResponseCode() }));
}

// إشعار بلا محتوى (لا يحتاج تشفيرًا): عامل الخدمة يسحب النص بمفتاح الجهاز
function pushRequest_(endpoint) {
  const aud = endpoint.match(/^https:\/\/[^/]+/)[0];
  return { url: endpoint, method: 'post', muteHttpExceptions: true, payload: '',
    headers: { Authorization: 'vapid t=' + vapidJwt_(aud) + ', k=' + vapid_().pub, TTL: '3600', Urgency: 'high' } };
}

/* ===== VAPID (ES256 على منحنى P-256) بدون مكتبات: Apps Script لا يوفر توقيع ECDSA =====
 * المفتاح الخاص يُولَّد هنا ويُحفظ في Script Properties فقط، ولا يخرج من الخادم. */
// محلل Apps Script يرفض صيغة 0n، فنعرّف ثوابت BigInt بالدالة
const B0_ = BigInt(0), B1_ = BigInt(1), B2_ = BigInt(2), B3_ = BigInt(3), B4_ = BigInt(4), B8_ = BigInt(8);
const P256 = {
  p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
  n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
  G: [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')]
};
function ecMod_(a, m) { const r = a % m; return r < B0_ ? r + m : r; }
function ecInv_(a, m) { // معكوس ضربي بخوارزمية إقليدس الموسّعة
  let [r0, r1, s0, s1] = [ecMod_(a, m), m, B1_, B0_];
  while (r1 !== B0_) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
  return ecMod_(s0, m);
}
// إحداثيات جاكوبي: بلا معكوس في كل خطوة (أسرع بكثير في Apps Script)
function ecDbl_(P) {
  const p = P256.p; if (!P || P[1] === B0_) return null;
  const [X, Y, Z] = P, YY = Y * Y % p, S = B4_ * X * YY % p, ZZ = Z * Z % p;
  const M = ecMod_(B3_ * (X - ZZ) * (X + ZZ), p); // a = -3
  const X3 = ecMod_(M * M - B2_ * S, p);
  return [X3, ecMod_(M * (S - X3) - B8_ * YY * YY, p), B2_ * Y * Z % p];
}
function ecAdd_(P, Q) {
  const p = P256.p; if (!P) return Q; if (!Q) return P;
  const Z1Z1 = P[2] * P[2] % p, Z2Z2 = Q[2] * Q[2] % p;
  const U1 = P[0] * Z2Z2 % p, U2 = Q[0] * Z1Z1 % p, S1 = P[1] * Q[2] % p * Z2Z2 % p, S2 = Q[1] * P[2] % p * Z1Z1 % p;
  if (U1 === U2) return S1 === S2 ? ecDbl_(P) : null;
  const H = ecMod_(U2 - U1, p), R = ecMod_(S2 - S1, p), HH = H * H % p, HHH = H * HH % p, V = U1 * HH % p;
  const X3 = ecMod_(R * R - HHH - B2_ * V, p);
  return [X3, ecMod_(R * (V - X3) - S1 * HHH, p), P[2] * Q[2] % p * H % p];
}
function ecMul_(k, A) {
  let R = null, Q = [A[0], A[1], B1_];
  while (k > B0_) { if (k & B1_) R = ecAdd_(R, Q); Q = ecDbl_(Q); k >>= B1_; }
  if (!R) throw new Error('ec');
  const zi = ecInv_(R[2], P256.p), zi2 = zi * zi % P256.p;
  return [R[0] * zi2 % P256.p, R[1] * zi2 % P256.p * zi % P256.p];
}
function bytesToBig_(b) { let h = '0x'; b.forEach(x => { h += ((x & 255) + 256).toString(16).slice(1); }); return BigInt(h === '0x' ? '0' : h); }
function bigToBytes_(v, len) { let h = v.toString(16); while (h.length < len * 2) h = '0' + h; const out = []; for (let i = 0; i < len * 2; i += 2) out.push(parseInt(h.substr(i, 2), 16)); return out; }
function signedBytes_(a) { return a.map(x => (x > 127 ? x - 256 : x)); }

function vapid_() {
  if (!prop_('VAPID_D') || !prop_('VAPID_PUB')) withLock_(() => { if (!prop_('VAPID_D') || !prop_('VAPID_PUB')) genVapid_(); });
  return { d: BigInt('0x' + prop_('VAPID_D')), pub: prop_('VAPID_PUB') };
}
// يُستدعى والقفل محجوز (من migrate_ أو vapid_)
function genVapid_() {
  let d, pub;
  {
    const seed = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now());
    const k = ecMod_(bytesToBig_(seed), P256.n - B1_) + B1_;
    const Q = ecMul_(k, P256.G);
    d = k.toString(16);
    pub = Utilities.base64EncodeWebSafe(signedBytes_([4].concat(bigToBytes_(Q[0], 32), bigToBytes_(Q[1], 32)))).replace(/=+$/, '');
    props_().setProperties({ VAPID_D: d, VAPID_PUB: pub }); // كتابة واحدة: المفتاحان معًا دائمًا
  }
}

function es256_(msg) {
  const { d } = vapid_(), n = P256.n;
  const h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, msg);
  const e = bytesToBig_(h);
  const dKey = signedBytes_(bigToBytes_(d, 32));
  for (let ctr = 0; ctr < 100; ctr++) {
    // nonce حتمي: HMAC بالمفتاح الخاص على بصمة الرسالة (لا يحتاج مولّد أرقام عشوائية آمن)
    const k = bytesToBig_(Utilities.computeHmacSha256Signature(signedBytes_(h.map(x => x & 255).concat([ctr])), dKey));
    if (k === B0_ || k >= n) continue;
    const r = ecMod_(ecMul_(k, P256.G)[0], n);
    if (r === B0_) continue;
    const s = ecMod_(ecInv_(k, n) * ecMod_(e + r * d, n), n);
    if (s === B0_) continue;
    return Utilities.base64EncodeWebSafe(signedBytes_(bigToBytes_(r, 32).concat(bigToBytes_(s, 32)))).replace(/=+$/, '');
  }
  throw new Error('sign');
}

function vapidJwt_(aud) {
  const cache = CacheService.getScriptCache(), ck = 'vjwt:' + aud;
  const hit = cache.get(ck); if (hit) return hit;
  const b64 = (o) => Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, '');
  const body = b64({ typ: 'JWT', alg: 'ES256' }) + '.' + b64({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: siteUrl_() + '/' });
  const jwt = body + '.' + es256_(body);
  cache.put(ck, jwt, 6 * 3600);
  return jwt;
}


/* ============ المرحلة 9: المحاضرات المباشرة (سيرفر Jitsi خاص بالمنصة) ============
 * الأدمن تحدد مواعيد أسبوعية، والمعلمة تضغط «ابدئي المحاضرة» فتُنشأ غرفة عشوائية ويصل للأطفال إشعار فوري.
 * الدخول بتوكن JWT يوقّعه الخادم (JITSI_SECRET في Script Properties) فلا يدخل الغرفة إلا أطفال الفصل ومعلماته.
 * الحضور: صفحة الطفل ترسل نبضة كل دقيقة أثناء وجوده في المحاضرة، ويُحسب «حاضر/حضر جزءًا» عند الإنهاء.
 * التسجيل: صوت المعلمة من متصفحها يُرفع لدرايف أثناء المحاضرة، ويصبح محاضرة «مسودة» تعتمدها الأدمن. */
const LIVE_PRESENT_PTS = 15, LIVE_PARTIAL_PTS = 5, LIVE_MAX_SEC = 4 * 3600;

Object.assign(POLICY, {
  liveState: { min: 'student' }, liveJoin: { min: 'student' }, liveBeat: { min: 'student', write: 1 },
  liveStart: { min: 'teacher', write: 1, audit: 1 }, liveEnd: { min: 'teacher', write: 1, audit: 1 }, liveAttach: { min: 'teacher', write: 1, audit: 1 },
  liveAttendance: { min: 'teacher' }, liveSetAttend: { min: 'teacher', write: 1, audit: 1 },
  liveSlotSave: { min: 'admin', write: 1, audit: 1 }, liveSlotDelete: { min: 'admin', write: 1, audit: 1 },
  liveRec: { min: 'teacher', write: 1, audit: 1 }, liveNudge: { min: 'teacher', write: 1 },
  // مسجّل سيرفر المحاضرات: بدون حساب، بتوقيع بالسر المشترك (recAuth_)
  recRooms: { min: null }, recBeat: { min: null }, recUpload: { min: null }, recDone: { min: null }, recNote: { min: null },
  livePending: { min: 'teacher' }
});

function liveCfg_() { const d = String(prop_('JITSI_DOMAIN') || '').trim().toLowerCase(); return /^[a-z0-9.-]{3,100}$/.test(d) ? d : ''; }
function liveNow_(class_id) { return rows_('LiveSessions').find(s => s.class_id === class_id && s.status === 'live') || null; }
function liveOut_(s, users) {
  const u = users && users[s.started_by];
  return { live_id: s.live_id, title: s.title, status: s.status, started_at: s.started_at, ended_at: s.ended_at || '', lecture_id: s.lecture_id || '', teacher: u ? teacherTitle_(u) : '' };
}
// حالة التسجيل من السيرفر: none = لسه ما بدأش، on = شغال، paused = متوقف مؤقتًا، done = خلص (بيترفع مسودة)
// (محاضرات قديمة من غير القيمة دي = شغال، زي ما كانت)
function recState_(s) { const v = String(s.rec_state || ''); return ['none', 'on', 'paused', 'done'].indexOf(v) >= 0 ? v : 'on'; }
function slotOut_(s) { return { slot_id: s.slot_id, title: s.title, week_min: Number(s.week_min), minutes: Number(s.minutes) || 60, tz: s.tz || 'Asia/Riyadh' }; }
function cleanTz_(v) { const t = String(v || ''); return /^[A-Za-z]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(t) && t.length <= 40 ? t : 'Asia/Riyadh'; }
function ownLive_(me, p) {
  const s = rows_('LiveSessions').find(x => x.live_id === String(p.live_id || '') && sameClass_(me, x.class_id));
  if (!s) throw new Error('المحاضرة غير موجودة');
  return s;
}
// توكن دخول الغرفة (HS256) بالصيغة التي يقرؤها Jitsi (prosody token auth)
function jitsiJwt_(room, me, who) {
  const secret = prop_('JITSI_SECRET');
  if (!secret || String(secret).length < 32 || !liveCfg_()) throw new Error('سيرفر المحاضرات لم يُجهَّز بعد');
  const now = Math.floor(Date.now() / 1000), mod = !who && me.role !== 'student', u = who ? { name: who.name } : rows_('Users').find(x => x.user_id === me.user_id) || { name: '', role: me.role };
  // UTF-8 صراحةً: بدونها Apps Script يحوّل الحروف العربية لـ «?» فتظهر الأسماء في المحاضرة «؟؟؟»
  const b64 = (o) => Utilities.base64EncodeWebSafe(JSON.stringify(o), Utilities.Charset.UTF_8).replace(/=+$/, '');
  const body = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({
    aud: 'jitsi', iss: prop_('JITSI_APP') || 'muntaha', sub: liveCfg_(), room, nbf: now - 60, exp: now + (mod || who ? LIVE_MAX_SEC : 1800), // الطفل: توكن ٣٠ دقيقة (يُفحص عند الدخول فقط) حتى لا يُستعمل بعد انتهاء المحاضرة
   
    moderator: mod, context: { user: { id: who ? who.id : me.user_id, name: mod ? teacherTitle_(u) : String(u.name || ''), moderator: mod, affiliation: mod ? 'owner' : 'member' } }
  });
  return body + '.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, secret)).replace(/=+$/, '');
}
// إشعار فوري (بدون انتظار مشغّل الخمس دقائق) لأطفال الفصل
function pushClassNow_(class_id, item) {
  try {
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const subs = rows_('PushSubs').filter(s => { const u = users[s.user_id]; return u && !inactive_(u) && u.role === 'student' && String(u.class_id) === String(class_id); });
    if (!subs.length) return;
    subs.forEach(s => queuePush_(s.sub_id, item));
    sendPush_(subs);
  } catch (e) { console.error(e); }
}
// ينهي الجلسة ويحسب الحضور والنجوم (يُستدعى والقفل محجوز)
function closeLive_(s, at) {
  const end = at || new Date(), len = Math.max(60, (end - new Date(s.started_at)) / 1000);
  update_('LiveSessions', 'live_id', s.live_id, { status: 'ended', ended_at: end.toISOString() });
  rows_('LiveAttend').filter(a => a.live_id === s.live_id && !truthy_(a.override)).forEach(a => {
    const sec = Number(a.seconds) || 0, st = sec >= len * 0.5 ? 'present' : sec >= 60 ? 'partial' : 'absent';
    // محاضرة أقل من ١٠ دقائق (بدء خاطئ أو تجربة): الحضور يتسجل بدون نجوم
    const pts = len < 600 ? 0 : st === 'present' ? LIVE_PRESENT_PTS : st === 'partial' ? LIVE_PARTIAL_PTS : 0;
    update_('LiveAttend', 'key', a.key, { status: st, points: pts });
    if (pts) addPoints_(a.user_id, pts, 'حضور محاضرة مباشرة');
  });
}
// تسجيل المعلمة يصبح محاضرة «مسودة» تراجعها الأدمن وتنشرها
function liveLecture_(s0, me, fileId, dur) {
  const f = platformFile_(fileId);
  return withLock_(() => {
  const s = rows_('LiveSessions').find(x => x.live_id === s0.live_id);
  if (s.lecture_id) return s.lecture_id; // ضغطتان متزامنتان لا تنشئان مسودتين
  const l = append_('Lectures', { lecture_id: id_('L'), class_id: s.class_id, title: String(s.title).slice(0, 120), date: String(s.started_at).slice(0, 10),
    audio_file_id: playableAudio_(f), duration_sec: Math.max(0, Math.min(LIVE_MAX_SEC, Math.floor(Number(dur) || 0))) || '',
    status: 'draft', notes: 'تسجيل محاضرة مباشرة', created_by: me.user_id, created_at: now_() });
  share_(l.audio_file_id);
  update_('LiveSessions', 'live_id', s.live_id, { lecture_id: l.lecture_id });
  return l.lecture_id;
  });
}

Object.assign(ACTIONS, {
  // حالة المحاضرات للفصل: الجارية الآن والمواعيد الأسبوعية، وللمعلمات آخر المحاضرات
  liveState: (p, me) => {
    const c = cls_(me, p), users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const live = liveNow_(c);
    const klass = rows_('Classes').find(x => x.class_id === c);
    const out = { ready: !!(liveCfg_() && prop_('JITSI_SECRET')), domain: liveCfg_(), live: live ? liveOut_(live, users) : null, serverRec: prop_('REC_SERVER') === '1',
      class_id: c, class_name: klass ? String(klass.name || '') : '',
      slots: rows_('LiveSlots').filter(s => s.class_id === c).map(slotOut_).sort((a, b) => a.week_min - b.week_min) };
    if (RANK[me.role] >= RANK.teacher) {
      // التسجيل من السيرفر شغال لو المسجّل بعت نبضة في آخر دقيقتين
      if (live) { out.recOn = !!live.rec_at && Date.now() - new Date(live.rec_at).getTime() < 120000; out.live.rec_state = recState_(live); }
      const att = rows_('LiveAttend');
      out.recent = rows_('LiveSessions').filter(s => s.class_id === c && s.status === 'ended').sort((a, b) => String(b.started_at).localeCompare(String(a.started_at))).slice(0, 20)
        .map(s => Object.assign(liveOut_(s, users), { present: att.filter(a => a.live_id === s.live_id && a.status === 'present').length, partial: att.filter(a => a.live_id === s.live_id && a.status === 'partial').length }));
    } else if (live) {
      const a = att_(live.live_id, me.user_id); out.mine = a ? Number(a.seconds) || 0 : 0;
    }
    return out;
  },

  // المعلمة تبدأ المحاضرة (لو فيه محاضرة جارية في الفصل ترجعها بدل إنشاء غرفة ثانية)
  liveStart: (p, me) => {
    if (!liveCfg_() || !prop_('JITSI_SECRET')) throw new Error('سيرفر المحاضرات لم يُجهَّز بعد');
    const c = cls_(me, p);
    if (!rows_('Classes').some(x => x.class_id === c)) throw new Error('الفصل غير موجود');
    const res = withLock_(() => {
      const cur = liveNow_(c);
      if (!cur) rate_('ls:' + c, 6, 3600); // ٦ محاضرات في الساعة كحد (كل بدء يرسل إشعارًا لكل الفصل)
      if (cur) return { s: cur, fresh: false };
      const title = String(p.title || '').trim().slice(0, 120) || 'محاضرة مباشرة';
      const room = 'muntaha' + Utilities.getUuid().replace(/-/g, '').slice(0, 20);
      props_().setProperty('LIVE_ON', '1');
      // التسجيل من السيرفر: يبدأ مع المحاضرة لو المعلمة اختارت كده (rec)، وإلا تبدأه بزرار
      return { s: append_('LiveSessions', { live_id: id_('V'), class_id: c, title, room, status: 'live', started_at: now_(), ended_at: '', started_by: me.user_id, lecture_id: '', teacher_seen: now_(), rec_state: p.rec === false ? 'none' : 'on' }), fresh: true };
    });
    if (res.fresh) pushClassNow_(c, { kind: 'live', title: 'المحاضرة بدأت الآن 🎙️', body: res.s.title + ' — اضغط للدخول', url: '/kid/live/' });
    return { live_id: res.s.live_id, domain: liveCfg_(), room: res.s.room, jwt: jitsiJwt_(res.s.room, me), title: res.s.title, fresh: res.fresh, started_at: res.s.started_at, mine: res.s.started_by === me.user_id, rec_state: recState_(res.s) };
  },

  // دخول الغرفة: أطفال الفصل ومعلماته فقط، وأثناء المحاضرة فقط
  liveJoin: (p, me) => {
    const s = ownLive_(me, p);
    if (s.status !== 'live') throw new Error('المحاضرة انتهت');
    if (me.role === 'student') {
      rate_('lj:' + me.user_id, 30, 3600);
      if (!att_(s.live_id, me.user_id)) withLock_(() => { if (!att_(s.live_id, me.user_id)) append_('LiveAttend', { key: s.live_id + ':' + me.user_id, live_id: s.live_id, user_id: me.user_id, first_at: now_(), last_at: now_(), seconds: 0, status: '', points: 0, override: '' }); });
    }
    const out = { live_id: s.live_id, domain: liveCfg_(), room: s.room, jwt: jitsiJwt_(s.room, me), title: s.title, started_at: s.started_at, mine: s.started_by === me.user_id };
    if (me.role !== 'student') out.rec_state = recState_(s);
    return out;
  },

  // أزرار التسجيل للمعلمة: ابدئي / إيقاف مؤقت / استكمال / إنهاء التسجيل (المسجّل على السيرفر بيتبع الحالة خلال ثواني)
  // تسجيل واحد لكل محاضرة: بعد «إنهاء التسجيل» بيترفع مسودة والمحاضرة نفسها تكمل عادي
  liveRec: (p, me) => {
    const next = { start: 'on', pause: 'paused', resume: 'on', stop: 'done' }[String(p.op || '')];
    if (!next) throw new Error('عملية غير معروفة');
    return withLock_(() => {
      const s = ownLive_(me, p), cur = recState_(s);
      if (s.status !== 'live') throw new Error('المحاضرة انتهت');
      if (cur === 'done') throw new Error('التسجيل خلص خلاص، وهيوصل كمسودة');
      if (p.op === 'start' && cur !== 'none' || p.op === 'pause' && cur !== 'on' || p.op === 'resume' && cur !== 'paused' || p.op === 'stop' && cur === 'none') return { rec_state: cur };
      update_('LiveSessions', 'live_id', s.live_id, { rec_state: next });
      return { rec_state: next };
    });
  },

  // تنبيه طفل متأخر بإشعار «ادخل المحاضرة» (زرار واحد جنب اسمه)
  liveNudge: (p, me) => {
    const s = ownLive_(me, p);
    if (s.status !== 'live') throw new Error('المحاضرة انتهت');
    const kid = rows_('Users').find(u => u.user_id === String(p.user_id || '') && u.class_id === s.class_id && u.role === 'student' && !inactive_(u));
    if (!kid) throw new Error('الطفل غير موجود');
    try { rate_('ln:' + s.live_id + ':' + kid.user_id, 1, 120); } catch (e) { throw new Error('التنبيه اتبعت من شوية، جربي تاني بعد دقيقتين'); } // مرة كل دقيقتين لنفس الطفل
    rate_('lnt:' + me.user_id, 60, 3600);
    const subs = rows_('PushSubs').filter(x => x.user_id === kid.user_id);
    if (!subs.length) return { sent: false }; // الطفل ما فعّلش الإشعارات
    const girl = String(kid.gender || '') === 'f', first = String(kid.name || '').split(' ')[0];
    const item = { kind: 'live', title: (first ? first + '، ' : '') + 'المحاضرة شغالة دلوقتي 🎙️', body: s.title + ' — ' + (girl ? 'ادخلي' : 'ادخل') + ' بسرعة، المعلمة مستنياك', url: '/kid/live/' };
    try { subs.forEach(x => queuePush_(x.sub_id, item)); sendPush_(subs); } catch (e) { console.error(e); }
    return { sent: true };
  },

  // نبضة حضور كل دقيقة تقريبًا: تضيف الوقت الفعلي منذ النبضة السابقة (بحد ٩٠ ثانية حتى لا يُحسب الانقطاع)
  liveBeat: (p, me) => {
    const s = ownLive_(me, p);
    if (me.role !== 'student') {
      if (s.status === 'live') update_('LiveSessions', 'live_id', s.live_id, { teacher_seen: now_() });
      return s.status === 'live' ? { seconds: 0 } : { ended: true };
    }
    if (s.status !== 'live') return { ended: true };
    rate_('lb:' + me.user_id, 90, 3600);
    const key = s.live_id + ':' + me.user_id, a0 = att_(s.live_id, me.user_id);
    if (!a0) throw new Error('ادخل المحاضرة أولًا'); // الحضور لمن دخل الغرفة عبر liveJoin فقط
    if ((Date.now() - new Date(a0.last_at).getTime()) / 1000 < 40) return { seconds: Number(a0.seconds) || 0 }; // بدون قفل
    return withLock_(() => {
      const a = att_(s.live_id, me.user_id), gap = (Date.now() - new Date(a.last_at).getTime()) / 1000;
      if (gap < 40) return { seconds: Number(a.seconds) || 0 };
      const sec = Math.min(LIVE_MAX_SEC, (Number(a.seconds) || 0) + Math.round(Math.min(gap, 90)));
      update_('LiveAttend', 'key', key, { last_at: now_(), seconds: sec });
      return { seconds: sec };
    });
  },

  // إنهاء المحاضرة (أي معلمة في الفصل) مع ربط التسجيل إن وُجد
  liveEnd: (p, me) => {
    const s = ownLive_(me, p);
    const out = withLock_(() => {
      const cur = ownLive_(me, p);
      if (cur.status === 'live') closeLive_(cur);
      return { ended: true };
    });
    if (p.audio_file_id && !s.lecture_id) out.lecture_id = liveLecture_(s, me, p.audio_file_id, p.duration_sec);
    return out;
  },

  // ربط التسجيل بعد الإنهاء (لو اكتمل رفعه متأخرًا)
  liveAttach: (p, me) => {
    const s = ownLive_(me, p);
    if (s.status !== 'ended') throw new Error('المحاضرة لم تنتهِ بعد');
    if (s.lecture_id) return { lecture_id: s.lecture_id };
    return { lecture_id: liveLecture_(s, me, p.audio_file_id, p.duration_sec) };
  },

  // تسجيلات المحاضرات المباشرة اللي لسه ما وصلتش مسودة (لصفحة المحاضرات): بيتجهز / فيه مشكلة
  // آخر ٣ أيام بس، وأول ما المسودة توصل (lecture_id) بتختفي من هنا وتظهر في المسودات
  livePending: (p, me) => {
    const c = cls_(me, p), now = Date.now(), DAY = 86400000;
    return rows_('LiveSessions').filter(s => s.class_id === c && !s.lecture_id && recState_(s) !== 'none'
        && (s.status === 'ended' || recState_(s) === 'done') && now - new Date(s.ended_at || s.started_at).getTime() < 3 * DAY)
      .map(s => {
        const note = String(s.rec_note || ''), since = (now - new Date(s.ended_at || now).getTime()) / 60000;
        // المسجّل ما بعتش ولا نبضة = ما دخلش المحاضرة أصلًا
        const failed = /^(fail|noaudio)/.test(note) || (!s.rec_at && since > 5) || since > 90;
        const out = { live_id: s.live_id, title: s.title, started_at: s.started_at, ended_at: s.ended_at || '',
          state: failed ? 'failed' : 'processing', reason: /^noaudio/.test(note) ? 'noaudio' : !s.rec_at ? 'nojoin' : /^fail/.test(note) ? 'upload' : failed ? 'late' : '' };
        if (me.role === 'superadmin') out.note = note;
        return out;
      }).sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)));
  },

  // كشف الحضور: كل أطفال الفصل (من لم يدخل = غائب)
  liveAttendance: (p, me) => {
    const s = ownLive_(me, p), att = rows_('LiveAttend').filter(a => a.live_id === s.live_id);
    return rows_('Users').filter(u => u.class_id === s.class_id && u.role === 'student' && !inactive_(u)).map(u => {
      const a = att.find(x => x.user_id === u.user_id);
      return { user_id: u.user_id, name: u.name, avatar: u.avatar, seconds: a ? Number(a.seconds) || 0 : 0,
        status: a && a.status ? a.status : (s.status === 'live' ? (a && Date.now() - new Date(a.last_at).getTime() < 150000 ? 'here' : 'absent') : 'absent'), override: !!(a && truthy_(a.override)) };
    }).sort((x, y) => y.seconds - x.seconds);
  },

  // تعديل حالة طفل يدويًا بعد الإنهاء (النجوم تتعدل بالفرق)
  liveSetAttend: (p, me) => {
    const s = ownLive_(me, p);
    if (s.status !== 'ended') throw new Error('عدّلي الحضور بعد انتهاء المحاضرة');
    if (['present', 'partial', 'absent'].indexOf(p.status) < 0) throw new Error('حالة غير صحيحة');
    const kid = rows_('Users').find(u => u.user_id === String(p.user_id || '') && u.class_id === s.class_id && u.role === 'student');
    if (!kid) throw new Error('الطفل غير موجود');
    return withLock_(() => {
      const key = s.live_id + ':' + kid.user_id, a = att_(s.live_id, kid.user_id);
      const pts = p.status === 'present' ? LIVE_PRESENT_PTS : p.status === 'partial' ? LIVE_PARTIAL_PTS : 0, old = a ? Number(a.points) || 0 : 0;
      if (a) update_('LiveAttend', 'key', key, { status: p.status, points: pts, override: true });
      else append_('LiveAttend', { key, live_id: s.live_id, user_id: kid.user_id, first_at: '', last_at: '', seconds: 0, status: p.status, points: pts, override: true });
      if (pts !== old) addPoints_(kid.user_id, pts - old, 'تعديل حضور محاضرة مباشرة');
      return true;
    });
  },

  // مواعيد أسبوعية: week_min = الدقيقة من بداية الأسبوع (الأحد ٠٠:٠٠) بتوقيت منطقة tz — كل جهاز يحسب اللحظة ويعرضها بتوقيته
  liveSlotSave: (p, me) => {
    const c = cls_(me, p), wm = Math.floor(Number(p.week_min)), minutes = Math.floor(Number(p.minutes) || 60);
    const title = String(p.title || '').trim().slice(0, 80);
    if (!title) throw new Error('اكتبي عنوان المحاضرة');
    if (!(wm >= 0 && wm < 10080)) throw new Error('الموعد غير صحيح');
    if (!(minutes >= 15 && minutes <= 240)) throw new Error('المدة بين ١٥ و٢٤٠ دقيقة');
    const own = rows_('LiveSlots').filter(s => s.class_id === c);
    if (p.slot_id) {
      if (!own.some(s => s.slot_id === String(p.slot_id))) throw new Error('الموعد غير موجود');
      update_('LiveSlots', 'slot_id', String(p.slot_id), { title, week_min: wm, minutes, tz: cleanTz_(p.tz) });
      return true;
    }
    if (own.length >= 14) throw new Error('الحد ١٤ موعدًا في الأسبوع');
    append_('LiveSlots', { slot_id: id_('W'), class_id: c, title, week_min: wm, minutes, created_by: me.user_id, created_at: now_(), tz: cleanTz_(p.tz) });
    return true;
  },
  liveSlotDelete: (p, me) => {
    const c = cls_(me, p);
    if (!rows_('LiveSlots').some(s => s.slot_id === String(p.slot_id || '') && s.class_id === c)) throw new Error('الموعد غير موجود');
    remove_('LiveSlots', 'slot_id', String(p.slot_id));
    return true;
  }
});
function att_(live_id, user_id) { return rows_('LiveAttend').find(a => a.key === live_id + ':' + user_id) || null; }
// محاضرة نسيت المعلمة إنهاءها: تنتهي تلقائيًا بعد ٤ ساعات (يُستدعى من مشغّل الإشعارات)
// وتنتهي أيضًا بعد ١٥ دقيقة من آخر ظهور لصفحة المعلمة (أغلقت الجهاز بدون «إنهاء»)، ومدتها حتى آخر ظهور
function autoEndLive_() {
  if (!prop_('LIVE_ON')) return;
  const live = rows_('LiveSessions').filter(s => s.status === 'live');
  if (!live.length) { props_().deleteProperty('LIVE_ON'); return; }
  live.forEach(s => {
    const seen = new Date(s.teacher_seen || s.started_at).getTime(), age = Date.now() - new Date(s.started_at).getTime();
    if (Date.now() - seen > 15 * 60000) closeLive_(s, new Date(Math.max(seen, new Date(s.started_at).getTime() + 60000)));
    else if (age > LIVE_MAX_SEC * 1000) closeLive_(s);
  });
}

/* ============ 7) تحويل رسائل تيليجرام الصوتية (Ogg/Opus) إلى WebM/Opus ============
 * سفاري (آيفون) لا يشغّل Opus داخل Ogg إطلاقًا، لكنه يشغّله داخل WebM. نعيد تغليف نفس الصوت بدون إعادة ترميز:
 * نقرأ حزم Opus من صفحات Ogg ونكتبها كتلًا في ملف WebM (مع CodecPrivate = OpusHead وجدول Cues للتقديم). */
function oggOpusToWebm_(src) {
  // 1) حزم Ogg: كل صفحة = ترويسة 27 بايت + جدول أطوال + بيانات؛ الحزمة تستمر عبر المقاطع 255
  const packets = [];
  let cur = [], pos = 0;
  while (pos + 27 <= src.length) {
    if (src[pos] !== 0x4F || src[pos + 1] !== 0x67 || src[pos + 2] !== 0x67 || src[pos + 3] !== 0x53) throw new Error('ليس ملف Ogg');
    const nseg = src[pos + 26];
    let data = pos + 27 + nseg;
    for (let i = 0; i < nseg; i++) {
      const len = src[pos + 27 + i];
      cur.push(src.subarray(data, data + len));
      data += len;
      if (len < 255) { packets.push(concatBytes_(cur)); cur = []; }
    }
    pos = data;
  }
  if (packets.length < 3) throw new Error('ملف صوتي فارغ');
  const head = packets[0];
  if (String.fromCharCode.apply(null, Array.from(head.subarray(0, 8))) !== 'OpusHead') throw new Error('ليس Opus');
  const channels = head[9], preSkip = head[10] | (head[11] << 8);

  // 2) مدة كل حزمة من بايت TOC (بالـ 48 كيلوهرتز)
  const FRAME = [480, 960, 1920, 2880, 480, 960, 1920, 2880, 480, 960, 1920, 2880, 480, 960, 480, 960, 120, 240, 480, 960, 120, 240, 480, 960, 120, 240, 480, 960, 120, 240, 480, 960];
  const samplesOf = (p) => { if (!p.length) return 0; const c = p[0] & 3; return FRAME[p[0] >> 3] * (c === 0 ? 1 : c === 3 ? (p[1] & 0x3F) : 2); };

  // 3) الكتل: عنقود كل ~5 ثوانٍ (التوقيت داخل العنقود 16 بت)
  const clusters = [];
  let t = 0, cl = null;
  for (let i = 2; i < packets.length; i++) {
    const p = packets[i], ms = Math.round(t / 48);
    if (!cl || ms - cl.ms > 5000) { cl = { ms, blocks: [] }; clusters.push(cl); }
    const rel = ms - cl.ms;
    cl.blocks.push(ebml_(0xA3, concatBytes_([new Uint8Array([0x81, (rel >> 8) & 0xFF, rel & 0xFF, 0x80]), p])));
    t += samplesOf(p);
  }
  const durationMs = Math.max(0, (t - preSkip) / 48);
  const clusterBytes = clusters.map(c => ebml_(0x1F43B675, concatBytes_([ebmlUint_(0xE7, c.ms)].concat(c.blocks))));

  // 4) الترويسة والمسارات
  const header = ebml_(0x1A45DFA3, concatBytes_([ebmlUint_(0x4286, 1), ebmlUint_(0x42F7, 1), ebmlUint_(0x42F2, 4), ebmlUint_(0x42F3, 8),
    ebml_(0x4282, strBytes_('webm')), ebmlUint_(0x4287, 4), ebmlUint_(0x4285, 2)]));
  const info = ebml_(0x1549A966, concatBytes_([ebmlUint_(0x2AD7B1, 1000000), ebml_(0x4D80, strBytes_('serah')), ebml_(0x5741, strBytes_('serah')), ebmlFloat_(0x4489, durationMs)]));
  const tracks = ebml_(0x1654AE6B, ebml_(0xAE, concatBytes_([ebmlUint_(0xD7, 1), ebmlUint_(0x73C5, 1), ebmlUint_(0x83, 2), ebml_(0x86, strBytes_('A_OPUS')),
    ebml_(0x63A2, head), ebmlUint_(0x56AA, Math.round(preSkip * 1e9 / 48000)), ebmlUint_(0x56BB, 80000000),
    ebml_(0xE1, concatBytes_([ebmlFloat_(0xB5, 48000), ebmlUint_(0x9F, channels)]))])));

  // 5) جدول Cues قبل العناقيد (مواضعها بطول ثابت 8 بايت فيُحسب الحجم مرة واحدة)
  const cueFor = (c, at) => ebml_(0xBB, concatBytes_([ebmlUint_(0xB3, c.ms, 8), ebml_(0xB7, concatBytes_([ebmlUint_(0xF7, 1), ebmlUint_(0xF1, at, 8)]))]));
  const cuesSize = ebml_(0x1C53BB6B, concatBytes_(clusters.map(c => cueFor(c, 0)))).length;
  let at = info.length + tracks.length + cuesSize;
  const cues = ebml_(0x1C53BB6B, concatBytes_(clusters.map((c, i) => { const cue = cueFor(c, at); at += clusterBytes[i].length; return cue; })));
  return concatBytes_([header, ebml_(0x18538067, concatBytes_([info, tracks, cues].concat(clusterBytes)))]);
}
function concatBytes_(list) {
  let n = 0; list.forEach(a => n += a.length);
  const out = new Uint8Array(n); let o = 0;
  list.forEach(a => { out.set(a, o); o += a.length; });
  return out;
}
function strBytes_(s) { return Uint8Array.from(String(s).split('').map(c => c.charCodeAt(0))); }
// عنصر EBML: المعرّف + الحجم (8 بايت دائمًا للتبسيط) + البيانات
function ebml_(id, data) {
  const idBytes = []; for (let v = id; v > 0; v = Math.floor(v / 256)) idBytes.unshift(v & 0xFF);
  const size = new Uint8Array(8); let n = data.length;
  for (let i = 7; i > 0; i--) { size[i] = n & 0xFF; n = Math.floor(n / 256); }
  size[0] = 0x01;
  return concatBytes_([Uint8Array.from(idBytes), size, data]);
}
function ebmlUint_(id, v, width) {
  const b = []; let n = Math.round(v);
  do { b.unshift(n & 0xFF); n = Math.floor(n / 256); } while (n > 0);
  while (width && b.length < width) b.unshift(0);
  return ebml_(id, Uint8Array.from(b));
}
function ebmlFloat_(id, v) { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return ebml_(id, b); }

/* ============ محتوى الصلاة: فيديوهات يوتيوب وأذكار إضافية (الأدمن فقط تعدّل) ============ */
const SALAH_VIDEO_KEY = /^(how|vid):[a-z0-9_]{2,24}$/;
const MAX_EXTRA_AZKAR = 40;

Object.assign(POLICY, {
  salahExtras: { min: 'student', parent: 1 },
  saveSalahVideo: { min: 'admin', write: 1, audit: 1 },
  saveExtraZikr: { min: 'admin', write: 1, audit: 1 },
  setExtraZikrVisible: { min: 'admin', write: 1, audit: 1 },
  approveExtraZikr: { min: 'admin', write: 1, audit: 1 },
  deleteExtraZikr: { min: 'admin', write: 1, audit: 1 },
  reorderExtraAzkar: { min: 'admin', write: 1, audit: 1 }
});

function shown_(v) { return v !== false && String(v).toUpperCase() !== 'FALSE'; }
// قرار المطوّر: لا يُربط ذكر إضافي بصلاة معيّنة (يظهر بعد كل الصلوات)، ولا يظهر للأطفال حتى يُعتمد
function zikrOut_(z) {
  return { zikr_id: String(z.zikr_id), text: String(z.text || ''), count: Number(z.count) || 1, ref: String(z.ref || ''),
    virtue: String(z.virtue || ''), grade: String(z.grade || ''), visible: shown_(z.visible), approved: truthy_(z.approved),
    created_by: String(z.created_by || ''), updated_by: String(z.updated_by || z.created_by || ''), updated_at: String(z.updated_at || '') };
}
// إشعار للأدمن والمطوّر (عدا من أضاف) بأن هناك ذكرًا ينتظر المراجعة
function notifyZikrReview_(me, text) {
  try {
    // تجميع: إشعار واحد كل ٥ دقائق مهما كثرت التعديلات
    const c = CacheService.getScriptCache();
    if (c.get('zrev')) return;
    c.put('zrev', '1', 300);
    const staff = {}; rows_('Users').forEach(u => { if (!inactive_(u) && (u.role === 'admin' || u.role === 'superadmin') && u.user_id !== me.user_id) staff[u.user_id] = 1; });
    const subs = rows_('PushSubs').filter(s => staff[s.user_id]);
    if (!subs.length) return;
    const item = { kind: 'review', title: 'ذكر جديد ينتظر المراجعة', body: String(text).replace(/\s+/g, ' ').slice(0, 90), url: '/teacher/prayer-content/' };
    subs.forEach(s => queuePush_(s.sub_id, item));
    sendPush_(subs);
  } catch (e) { console.error(e); }
}
const ZIKR_ID = /^z[0-9a-f-]{8}$/;
// قراءة الأطفال مخزّنة دقيقة (حتى لا يُقرأ الشيت مع كل فتح لصفحة الصلاة)، وتُمسح مع أي تعديل
function salahWrite_(me) { rate_('salah:' + me.user_id, 60, 600); try { CacheService.getScriptCache().remove('salahx'); } catch (e) { console.error(e); } }
function salahPublic_() {
  const c = CacheService.getScriptCache(), hit = c.get('salahx');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* نقرأ من جديد */ } }
  const videos = {};
  rows_('SalahVideos').forEach(r => { const k = String(r.key), v = String(r.youtube_id || ''); if (SALAH_VIDEO_KEY.test(k) && /^[A-Za-z0-9_-]{11}$/.test(v)) videos[k] = v; });
  const out = { videos, azkar: sortedAzkar_().map(zikrOut_) };
  try { c.put('salahx', JSON.stringify(out), 60); } catch (e) { console.error(e); }
  return out;
}
function sortedAzkar_() {
  return rows_('ExtraAzkar').sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0) || String(a.created_at).localeCompare(String(b.created_at)));
}

Object.assign(ACTIONS, {
  // للطفل والمعلمة: روابط الفيديو والأذكار الإضافية الظاهرة (الأدمن ترى المخفية أيضًا مع all)
  salahExtras: (p, me) => {
    const d = salahPublic_();
    const admin = RANK[me.role] >= RANK.admin && (p.all === true || p.all === 'true');
    // الطفل والمعلمة يرون المعتمد الظاهر فقط، وبدون اسم من أضافه
    const azkar = admin ? d.azkar : d.azkar.filter(z => z.visible && z.approved).map(z => { const o = Object.assign({}, z); delete o.created_by; delete o.updated_by; delete o.updated_at; return o; });
    return { videos: d.videos, azkar };
  },

  // رابط فاضي = حذف الفيديو من هذا المكان
  saveSalahVideo: (p, me) => {
    const key = String(p.key || '');
    if (!SALAH_VIDEO_KEY.test(key)) throw new Error('مكان الفيديو غير معروف');
    const url = String(p.url || '').trim();
    const v = url ? youtubeId_(url) : '';
    if (url && !v) throw new Error('رابط يوتيوب غير صحيح');
    salahWrite_(me);
    return withLock_(() => {
      const old = rows_('SalahVideos').find(r => String(r.key) === key);
      if (!v) { if (old) remove_('SalahVideos', 'key', key); return ''; }
      if (old) update_('SalahVideos', 'key', key, { youtube_id: v, updated_by: me.user_id, updated_at: now_() });
      else {
        if (rows_('SalahVideos').length >= 80) throw new Error('عدد الفيديوهات كبير');
        append_('SalahVideos', { key, youtube_id: v, updated_by: me.user_id, updated_at: now_() });
      }
      return v;
    });
  },

  // ذكر إضافي (مراجعة الشيخ): النص والمصدر الكامل (كتاب ورقم) ودرجة صحيح/حسن مطلوبة، وتأكيد الأدمن أنه ثابت، والعدد ١..١٠٠
  saveExtraZikr: (p, me) => {
    const text = String(p.text || '').trim().slice(0, 1500), ref = String(p.ref || '').trim().slice(0, 200);
    if (!text) throw new Error('اكتبي نص الذكر');
    if (ref.length < 4 || !/[0-9٠-٩]/.test(ref)) throw new Error('اكتبي المصدر كاملًا: اسم الكتاب ورقم الحديث');
    const grade = String(p.grade || '');
    if (['صحيح', 'حسن'].indexOf(grade) < 0) throw new Error('اختاري درجة الحديث: صحيح أو حسن');
    if (p.confirmed !== true && p.confirmed !== 'true') throw new Error('أكّدي أن الذكر ثابت وأن نصه وعدده كما وردت');
    const count = Math.floor(Number(p.count));
    if (!(count >= 1 && count <= 100)) throw new Error('العدد من ١ إلى ١٠٠');
    // أي تعديل يُرجع الذكر لانتظار المراجعة
    const f = { text, ref, grade, count, virtue: String(p.virtue || '').trim().slice(0, 800), after: '', approved: false, approved_by: '', updated_by: me.user_id, updated_at: now_() };
    if (p.visible !== undefined) f.visible = p.visible === true || p.visible === 'true';
    if (p.zikr_id && !ZIKR_ID.test(String(p.zikr_id))) throw new Error('الذكر غير موجود');
    salahWrite_(me);
    const saved = withLock_(() => {
      let id = String(p.zikr_id || '');
      if (id) {
        if (!update_('ExtraAzkar', 'zikr_id', id, f)) throw new Error('الذكر غير موجود');
      } else {
        const all = rows_('ExtraAzkar');
        if (all.length >= MAX_EXTRA_AZKAR) throw new Error('وصلتِ للحد الأقصى من الأذكار الإضافية');
        id = append_('ExtraAzkar', Object.assign({ zikr_id: id_('z'), sort: all.length, visible: f.visible !== false, created_by: me.user_id, created_at: now_() }, f)).zikr_id;
      }
      return id;
    });
    notifyZikrReview_(me, text); // خارج القفل (طلبات الشبكة لا تعطّل باقي العمليات)
    return saved;
  },

  setExtraZikrVisible: (p, me) => withLock_(() => {
    salahWrite_(me);
    if (!ZIKR_ID.test(String(p.zikr_id || '')) || !update_('ExtraAzkar', 'zikr_id', String(p.zikr_id || ''), { visible: p.visible === true || p.visible === 'true', updated_at: now_() })) throw new Error('الذكر غير موجود');
    return true;
  }),

  // الاعتماد: أدمن غير التي أضافته أو عدّلته آخر مرة، أو المطوّر
  approveExtraZikr: (p, me) => withLock_(() => {
    const id = String(p.zikr_id || '');
    const z = ZIKR_ID.test(id) && rows_('ExtraAzkar').find(r => String(r.zikr_id) === id);
    if (!z) throw new Error('الذكر غير موجود');
    const ok = p.approved !== false && p.approved !== 'false';
    if (ok && me.role !== 'superadmin' && (String(z.created_by) === me.user_id || String(z.updated_by) === me.user_id)) throw new Error('يعتمده المطوّر أو أدمن أخرى (ليس من أضافته أو عدّلته)');
    // لا يُعتمد نص لم تره المراجِعة (تعدّل بعد فتح الصفحة)
    if (ok && p.seen !== undefined && String(p.seen) !== String(z.updated_at)) throw new Error('الذكر تعدّل — حدّثي الصفحة وراجعيه');
    salahWrite_(me);
    update_('ExtraAzkar', 'zikr_id', id, { approved: ok, approved_by: ok ? me.user_id : '', updated_at: now_() });
    return true;
  }),

  deleteExtraZikr: (p, me) => withLock_(() => {
    const id = String(p.zikr_id || '');
    if (!ZIKR_ID.test(id) || !rows_('ExtraAzkar').some(r => String(r.zikr_id) === id)) throw new Error('الذكر غير موجود');
    salahWrite_(me);
    remove_('ExtraAzkar', 'zikr_id', id);
    return true;
  }),

  // الترتيب لازم يشمل كل الأذكار مرة واحدة (حتى لا تتكرر قيم sort)
  reorderExtraAzkar: (p, me) => withLock_(() => {
    if (!Array.isArray(p.ids) || p.ids.length > MAX_EXTRA_AZKAR) throw new Error('ترتيب غير صحيح');
    const have = rows_('ExtraAzkar').map(r => String(r.zikr_id));
    const ids = p.ids.map(String).filter((id, i, a) => a.indexOf(id) === i && have.indexOf(id) >= 0);
    if (ids.length !== have.length) throw new Error('ترتيب غير صحيح — حدّثي الصفحة');
    salahWrite_(me);
    reorder_('ExtraAzkar', 'zikr_id', ids);
    return true;
  })
});
// تُمسح نسخة الأطفال المخزّنة بعد الكتابة أيضًا (قراءة بين المسح والكتابة كانت ستخزّن القديم دقيقة)
['saveSalahVideo', 'saveExtraZikr', 'setExtraZikrVisible', 'approveExtraZikr', 'deleteExtraZikr', 'reorderExtraAzkar'].forEach(k => {
  const f = ACTIONS[k];
  ACTIONS[k] = (p, me) => { try { return f(p, me); } finally { try { CacheService.getScriptCache().remove('salahx'); } catch (e) { console.error(e); } } };
});

/* ============ الفصول: الأدمن تنشئ الفصول وتعيّن معلمتها، والمعلمة تضيف طلاب فصلها ============ */
// معلمات الفصل (غير من أضافت الطالب) يصلهن إشعار بطالب جديد
function notifyNewStudent_(me, class_id, name, gender) {
  try {
    const staff = {}; rows_('Users').forEach(u => { if (!inactive_(u) && (u.role === 'teacher' || u.role === 'admin') && String(u.class_id) === String(class_id) && u.user_id !== me.user_id) staff[u.user_id] = 1; });
    const cls = rows_('Classes').find(c => String(c.class_id) === String(class_id));
    if (cls && cls.teacher_id && cls.teacher_id !== me.user_id) staff[cls.teacher_id] = 1;
    const subs = rows_('PushSubs').filter(s => staff[s.user_id]);
    if (!subs.length) return;
    const item = { kind: 'newkid', title: gender === 'f' ? 'طالبة جديدة في فصلكِ 🌟' : 'طالب جديد في فصلكِ 🌟', body: String(name).slice(0, 40) + (cls ? ' — ' + String(cls.name).slice(0, 30) : ''), url: '/teacher/students/' };
    subs.forEach(s => queuePush_(s.sub_id, item));
    sendPush_(subs);
  } catch (e) { console.error(e); }
}
function cleanClassName_(v) { const n = String(v || '').trim().replace(/\s+/g, ' ').slice(0, 40); if (!n) throw new Error('اكتبي اسم الفصل'); return n; }
function cleanJoinCode_(v, exceptId) {
  const code = normDigits_(v).toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9]{3,12}$/.test(code)) throw new Error('الكود من 3 إلى 12 حرفًا إنجليزيًا أو أرقام');
  if (rows_('Classes').some(c => String(c.join_code).toUpperCase() === code && c.class_id !== exceptId)) throw new Error('هذا الكود مستخدم، اختاري غيره');
  return code;
}
function newJoinCode_() {
  const used = {}; rows_('Classes').forEach(c => used[String(c.join_code).toUpperCase()] = 1);
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let t = 0; t < 50; t++) { let c = ''; for (let i = 0; i < 6; i++) c += A[Math.floor(Math.random() * A.length)]; if (!used[c]) return c; }
  throw new Error('تعذّر إنشاء كود');
}
// تعيين معلمة للفصل: تصبح معلمته الأساسية وفصلها هو هذا الفصل (الأدمن تعيّن المعلمات، والمطوّر أي حساب)
function assignTeacher_(me, class_id, teacher_id) {
  const t = rows_('Users').find(u => u.user_id === teacher_id && (u.role === 'teacher' || u.role === 'admin'));
  if (!t || t.active === false || String(t.active).toUpperCase() === 'FALSE') throw new Error('المعلمة غير موجودة');
  if (me.role !== 'superadmin' && t.role !== 'teacher' && t.user_id !== me.user_id) throw new Error('ليس لديك صلاحية على هذا الحساب');
  rows_('Classes').filter(c => c.teacher_id === t.user_id && c.class_id !== class_id).forEach(c => update_('Classes', 'class_id', c.class_id, { teacher_id: '' }));
  if (String(t.class_id) !== String(class_id)) update_('Users', 'user_id', t.user_id, { class_id });
  update_('Classes', 'class_id', class_id, { teacher_id: t.user_id });
}

Object.assign(ACTIONS, {
  classes: () => {
    const users = rows_('Users'), lectures = rows_('Lectures');
    return rows_('Classes').map(c => ({ class_id: c.class_id, name: c.name, join_code: String(c.join_code), teacher_id: String(c.teacher_id || ''),
      teacher: (users.find(u => u.user_id === c.teacher_id) || {}).name || '',
      teachers: users.filter(u => u.class_id === c.class_id && (u.role === 'teacher' || u.role === 'admin') && u.active !== false).map(u => ({ user_id: u.user_id, name: u.name, role: u.role })),
      kids: users.filter(u => u.class_id === c.class_id && u.role === 'student' && u.active !== false).length,
      lectures: lectures.filter(l => l.class_id === c.class_id).length,
      published: lectures.filter(l => l.class_id === c.class_id && l.status === 'published').length,
      created_at: String(c.created_at || '') }));
  },

  createClass: (p, me) => withLock_(() => {
    rate_('cls:' + me.user_id, 30, 3600);
    if (rows_('Classes').length >= 200) throw new Error('عدد الفصول كبير');
    const name = cleanClassName_(p.name);
    if (rows_('Classes').some(c => String(c.name).trim() === name)) throw new Error('يوجد فصل بنفس الاسم');
    const code = p.join_code ? cleanJoinCode_(p.join_code, '') : newJoinCode_();
    const c = append_('Classes', { class_id: id_('C'), name, teacher_id: '', join_code: code, created_at: now_() });
    if (p.teacher_id) assignTeacher_(me, c.class_id, String(p.teacher_id));
    return { class_id: c.class_id, join_code: code };
  }),

  updateClass: (p, me) => withLock_(() => {
    const c = rows_('Classes').find(x => x.class_id === String(p.class_id || ''));
    if (!c) throw new Error('الفصل غير موجود');
    const patch = {};
    if (p.name !== undefined) {
      const name = cleanClassName_(p.name);
      if (rows_('Classes').some(x => String(x.name).trim() === name && x.class_id !== c.class_id)) throw new Error('يوجد فصل بنفس الاسم');
      patch.name = name;
    }
    if (p.join_code !== undefined) patch.join_code = cleanJoinCode_(p.join_code, c.class_id);
    if (Object.keys(patch).length) update_('Classes', 'class_id', c.class_id, patch);
    if (p.teacher_id !== undefined) {
      if (String(p.teacher_id)) assignTeacher_(me, c.class_id, String(p.teacher_id));
      else update_('Classes', 'class_id', c.class_id, { teacher_id: '' });
    }
    return true;
  }),

  // حذف فصل فاضي فقط (بدون طلاب ولا معلمات ولا محاضرات) حتى لا يضيع شيء
  deleteClass: (p) => withLock_(() => {
    const id = String(p.class_id || '');
    if (!rows_('Classes').some(c => c.class_id === id)) throw new Error('الفصل غير موجود');
    if (rows_('Users').some(u => u.class_id === id && u.active !== false)) throw new Error('الفصل فيه طلاب أو معلمات — انقليهم أولًا');
    if (rows_('Lectures').some(l => l.class_id === id)) throw new Error('الفصل فيه محاضرات — لا يمكن حذفه');
    if (rows_('Users').some(u => u.class_id === id) || rows_('Quizzes').some(q => q.class_id === id) || rows_('Assignments').some(a => a.class_id === id) || rows_('LiveSlots').some(s => s.class_id === id))
      throw new Error('الفصل له بيانات قديمة (اختبارات أو واجبات أو مواعيد أو حسابات موقوفة) — لا يمكن حذفه');
    remove_('Classes', 'class_id', id);
    return true;
  })
});

/* ============ نسخة احتياطية أسبوعية من الشيت (كل جمعة ٣ فجرًا) — تُحفظ آخر ٨ نسخ في مجلد Backups ============ */
const BACKUP_KEEP = 8;
function backupFolder_() {
  const id = prop_('FOLDER_backups');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* المجلد اتحذف: ننشئ غيره */ } }
  const root = prop_('ROOT_FOLDER') ? DriveApp.getFolderById(prop_('ROOT_FOLDER')) : DriveApp.getRootFolder();
  const f = root.createFolder('Backups');
  try { f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) { console.error(e); } // النسخ فيها كل البيانات
  props_().setProperty('FOLDER_backups', f.getId());
  return f;
}
function weeklyBackup() {
  try {
    const folder = backupFolder_();
    DriveApp.getFileById(ss_().getId()).makeCopy('Muntaha backup ' + new Date().toISOString().slice(0, 16).replace('T', ' '), folder);
    // نحذف النسخ القديمة فقط (بالاسم)، لا أي ملف آخر في المجلد
    const files = [], it = folder.getFiles();
    while (it.hasNext()) { const f = it.next(); if (/^Muntaha backup /.test(f.getName())) files.push(f); }
    files.sort((a, b) => b.getDateCreated() - a.getDateCreated()).slice(BACKUP_KEEP).forEach(f => f.setTrashed(true));
    props_().setProperty('BACKUP_LAST', now_());
    props_().deleteProperty('BACKUP_ERROR');
    return prop_('BACKUP_LAST');
  } catch (e) {
    props_().setProperty('BACKUP_ERROR', String(e.message || e).slice(0, 300));
    throw e;
  }
}
function installBackupTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'weeklyBackup').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('weeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(3).create();
}
ACTIONS.backupNow = () => { rate_('backup', 6, 3600); return { last: weeklyBackup() }; };


/* ============ أذكار الصباح والمساء + النجوم ============ */
// نصوص الأذكار ثابتة في الموقع (morning-evening.json المراجَع)؛ هنا فقط: أي ذكر مفتوح لأي فصل، وملاحظته ومرفقه
const AZKAR_ID = /^[a-z0-9-]{2,40}$/;
const AZKAR_STARS = 2, GAME_STARS = 2, HADITH_STARS = 2, SURAH_STARS = 10;

Object.assign(POLICY, {
  azkarReleases: { min: 'admin' },
  saveAzkarRelease: { min: 'admin', write: 1, audit: 1 },
  kidAzkar: { min: 'student' },
  azkarDone: { min: 'student', write: 1 },
  kidAchievement: { min: 'teacher', write: 1, audit: 1 },
  deleteKidAchievement: { min: 'teacher', write: 1, audit: 1 },
  kidAchievements: { min: 'teacher' }
});

function classList_(v) { return String(v || '').split(',').map(x => x.trim()).filter(Boolean); }
function releaseOut_(r) {
  return { zikr_id: String(r.zikr_id), classes: classList_(r.classes), note: String(r.note || ''), file_id: String(r.file_id || ''),
    file_kind: String(r.file_kind || ''), file_name: String(r.file_name || ''), released_at: String(r.released_at || '') };
}
// كل الإطلاقات مخزّنة دقيقة (الأطفال يفتحون الصفحة كثيرًا)، وتُمسح مع أي تعديل
function azkarRows_() {
  const c = CacheService.getScriptCache(), hit = c.get('azr');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* نقرأ من جديد */ } }
  const out = rows_('AzkarRelease').map(releaseOut_);
  try { c.put('azr', JSON.stringify(out), 60); } catch (e) { console.error(e); }
  return out;
}
function releasedFor_(class_id) { return azkarRows_().filter(r => r.classes.indexOf(String(class_id)) >= 0); }
// الفصول التي فُتح لها ذكر واحد على الأقل (للإشعارات)
function releasedClasses_() { const m = {}; azkarRows_().forEach(r => r.classes.forEach(c => { m[c] = 1; })); return m; }

// الأيام المقبولة لنجوم الأذكار والأدعية: «اليوم» عند الطفل فقط (لا بكرة ولا أمس).
// ١) منطقة الجهاز الزمنية tz (نفس منطقة مواقيت الصلاة في التطبيق) ٢) وإلا خط طول مكان المواقيت lng
// ٣) وإلا اليوم بتوقيت جرينتش، ومعه اليوم المجاور فقط لو ممكن فعلًا في منطقة ما (من −١٢ إلى +١٤ ساعة).
// evening: أذكار المساء بعد منتصف الليل وقبل الخامسة تُحسب لليوم السابق (نفس logicalDay في التطبيق)
function zoneDay_(tz, ms) {
  try {
    const s = String(Utilities.formatDate(new Date(ms), tz, 'yyyyMMdd HH'));
    const m = /^(\d{8}) (\d{2})$/.exec(s);
    return m ? { day: Number(m[1]), hour: Number(m[2]) } : null;
  } catch (e) { return null; }
}
function kidDays_(p, evening) {
  const now = Date.now(), tz = String(p.tz || '');
  let z = null, back = null;
  if (/^[A-Za-z]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz) && tz.length <= 40) { z = zoneDay_(tz, now); back = z && zoneDay_(tz, now - 864e5); }
  const lng = Number(p.lng);
  if (!z && p.lng !== undefined && p.lng !== '' && isFinite(lng) && lng >= -180 && lng <= 180) {
    const off = Math.round(lng / 15) * 3600e3;
    z = zoneDay_('GMT', now + off); back = zoneDay_('GMT', now + off - 864e5);
  }
  if (z) return evening && z.hour < 5 && back ? [z.day, back.day] : [z.day];
  const h = new Date(now).getUTCHours(), out = [dayOffset_(0)];
  if (h >= 10) out.push(dayOffset_(1));            // مناطق شرق جرينتش دخلت اليوم التالي
  if (h < (evening ? 17 : 12)) out.push(dayOffset_(-1)); // مناطق غرب جرينتش لسه في اليوم السابق
  return out;
}

// نجوم لمرة واحدة لكل مفتاح (يُستدعى والقفل محجوز): يرجع false لو أُعطيت قبل كده
function awardOnce_(key, user_id, kind, ref, stars, reason, by) {
  if (rows_('StarLog').some(r => String(r.key) === key)) return false;
  append_('StarLog', { key, user_id, kind, ref: String(ref || '').slice(0, 80), stars, at: now_(), by: by || user_id });
  addPoints_(user_id, stars, reason);
  return true;
}

// إشعار «ذكر جديد» لأطفال الفصول التي فُتح لها (مرة كل ١٠ دقائق لكل فصل مهما كثر الفتح)
function notifyAzkarRelease_(classIds) {
  try {
    const c = CacheService.getScriptCache();
    const fresh = classIds.filter(id => !c.get('azn:' + id));
    if (!fresh.length) return;
    fresh.forEach(id => c.put('azn:' + id, '1', 600));
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const subs = rows_('PushSubs').filter(s => { const u = users[s.user_id]; return u && !inactive_(u) && u.role === 'student' && fresh.indexOf(String(u.class_id)) >= 0; });
    if (!subs.length) return;
    subs.forEach(s => queuePush_(s.sub_id, { kind: 'azn', idx: Math.floor(Math.random() * 3) }));
    sendPush_(subs);
  } catch (e) { console.error(e); }
}

// حفظ فتح عنصر (ذكر/دعاء/حديث) لفصول، مع ملاحظة ومرفق واحد — يرجع الصف والفصول المضافة حديثًا
function saveReleaseRow_(sheet, ck, itemId, p, me) {
    const id = String(itemId || '');
    if (!AZKAR_ID.test(id)) throw new Error(sheet === 'AzkarRelease' ? 'الذكر غير معروف' : 'العنصر غير معروف');
    const known = rows_('Classes').map(c => String(c.class_id));
    const want = (Array.isArray(p.classes) ? p.classes : classList_(p.classes)).map(String).filter((x, i, a) => known.indexOf(x) >= 0 && a.indexOf(x) === i);
    const kind = ['image', 'audio', 'file'].indexOf(String(p.file_kind || '')) >= 0 ? String(p.file_kind) : '';
    const file_id = p.file_id ? platformFile_(p.file_id) : '';
    if (file_id && !kind) throw new Error('نوع المرفق غير معروف');
    // نوع الملف الفعلي لازم يطابق النوع المختار (حتى لا يُشارَك تسجيل محاضرة غير منشورة على أنه صورة)
    if (file_id) {
      let mime = '';
      try { mime = String(DriveApp.getFileById(file_id).getMimeType() || ''); } catch (e) { /* يُرفض أدناه */ }
      const okMime = kind === 'image' ? /^image\//.test(mime) : kind === 'audio' ? /^(audio|video)\//.test(mime) : mime === 'application/pdf';
      if (!okMime) throw new Error('نوع المرفق لا يطابق الملف');
    }
    rate_('azr:' + me.user_id, 120, 600); // حد مشترك لكل لوحات الفتح
    const f = { classes: want.join(','), note: String(p.note || '').trim().slice(0, 600), file_id, file_kind: file_id ? kind : '',
      file_name: file_id ? String(p.file_name || '').slice(0, 80) : '', updated_by: me.user_id, updated_at: now_() };
    let added = [];
    withLock_(() => {
      const old = rows_(sheet).find(r => String(r.zikr_id) === id);
      const before = old ? classList_(old.classes) : [];
      added = want.filter(x => before.indexOf(x) < 0);
      // وقت الفتح يتجدد لما يُفتح لفصل جديد (يظهر «ذكر الأسبوع» للأحدث)
      if (added.length) f.released_at = now_();
      if (old) update_(sheet, 'zikr_id', id, f);
      else append_(sheet, Object.assign({ zikr_id: id, released_at: '' }, f));
    });
    try { CacheService.getScriptCache().remove(ck); } catch (e) { console.error(e); }
    if (file_id && kind !== 'audio') share_(file_id); // الصور والملفات تُعرض للأطفال من درايف
    return { row: releaseOut_(rows_(sheet).find(r => String(r.zikr_id) === id)), added };
}

Object.assign(ACTIONS, {
  azkarReleases: () => rows_('AzkarRelease').map(releaseOut_),

  // classes = الفصول المفتوح لها الذكر الآن (قائمة فاضية = مقفول للكل)، مع ملاحظة ومرفق واحد (صورة/صوت/PDF)
  saveAzkarRelease: (p, me) => {
    const r = saveReleaseRow_('AzkarRelease', 'azr', p.zikr_id, p, me);
    if (r.added.length) notifyAzkarRelease_(r.added);
    return r.row;
  },

  // الطفل: الأذكار المفتوحة لفصله (الأحدث أولًا)؛ المعلمة/الأدمن تعاين فصلًا
  kidAzkar: (p, me) => {
    const list = releasedFor_(cls_(me, p)).sort((a, b) => String(b.released_at).localeCompare(String(a.released_at)));
    return list.map(r => { const o = Object.assign({}, r); delete o.classes; return o; });
  },

  // الطفل أكمل أذكار الصباح (am) أو المساء (pm): نجمتان مرة واحدة لكل فترة في اليوم
  azkarDone: (p, me) => {
    if (me.role !== 'student') return { stars: 0 };
    const period = String(p.period || '');
    if (period !== 'am' && period !== 'pm') throw new Error('الفترة غير معروفة');
    const day = dayNum_(p.date);
    if (kidDays_(p, period === 'pm').indexOf(day) < 0) throw new Error('لا يمكن تسجيل هذا اليوم');
    if (!releasedFor_(me.class_id).length) throw new Error('لم تُفتح أذكار بعد');
    rate_('azd:' + me.user_id, 30, 3600);
    const reason = period === 'am' ? 'أذكار الصباح' : 'أذكار المساء';
    const first = withLock_(() => awardOnce_('az:' + me.user_id + ':' + day + ':' + period, me.user_id, 'azkar', period, AZKAR_STARS, reason));
    return { stars: first ? AZKAR_STARS : 0 };
  },

  // المعلمة تسجّل إنجازًا للطفل: حفظ حديث (نجمتان) أو إتمام سورة/جزء بشهادة (١٠ نجوم) — مرة لكل عنوان
  kidAchievement: (p, me) => {
    const kid = kidFor_(me, p.user_id);
    const kind = String(p.kind || '');
    if (kind !== 'hadith' && kind !== 'surah') throw new Error('نوع الإنجاز غير معروف');
    const title = String(p.title || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (title.length < 2) throw new Error(kind === 'surah' ? 'اكتبي اسم السورة أو الجزء' : 'اكتبي الحديث أو عنوانه');
    rate_('ach:' + me.user_id, 120, 3600);
    rate_('achk:' + kid.user_id, 10, 86400); // حد يومي لكل طفل
    const stars = kind === 'surah' ? SURAH_STARS : HADITH_STARS;
    const key = (kind === 'surah' ? 'su:' : 'hd:') + kid.user_id + ':' + normName_(title);
    const reason = (kind === 'surah' ? 'إتمام ' : 'حفظ حديث: ') + title;
    const ok = withLock_(() => awardOnce_(key, kid.user_id, kind, title, stars, reason, me.user_id));
    if (!ok) throw new Error('مسجّل قبل كده لهذا الطفل');
    if (kind === 'surah') certNotice_(kid, key, 'أتممت ' + title + ' — ما شاء الله! 🏅 طلعت لك شهادة و+' + arNum_(stars) + ' نجوم ⭐');
    else kidNotice_(kid, 'حفظت حديث «' + title + '» — ما شاء الله! +' + arNum_(stars) + ' نجوم ⭐');
    return { stars };
  },

  deleteKidAchievement: (p, me) => withLock_(() => {
    const r = rows_('StarLog').find(x => String(x.key) === String(p.key || '') && (x.kind === 'hadith' || x.kind === 'surah'));
    const kid = r && rows_('Users').find(u => u.user_id === r.user_id);
    if (!r || !kid || !sameClass_(me, kid.class_id)) throw new Error('الإنجاز غير موجود');
    remove_('StarLog', 'key', r.key);
    addPoints_(kid.user_id, -Number(r.stars || 0), 'إلغاء: ' + r.ref);
    return true;
  }),

  kidAchievements: (p, me) => achievementsOf_(kidFor_(me, p.user_id).user_id)
});
function achievementsOf_(user_id) {
  return rows_('StarLog').filter(r => r.user_id === user_id && (r.kind === 'hadith' || r.kind === 'surah'))
    .map(r => ({ key: String(r.key), kind: String(r.kind), title: String(r.ref), stars: Number(r.stars), at: String(r.at) }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/* ============ أولياء الأمور ============ */
// المعلمة تصدر لكل طفل كودًا (٨ حروف، ١٤ يومًا، لمرة واحدة)، وولي الأمر ينشئ حسابه به ثم يربط باقي أولاده بأكواد
const PARENT_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PARENT_CODE_DAYS = 14, MAX_PARENTS = 4, MAX_KIDS = 10;

Object.assign(POLICY, {
  parentCode: { min: 'teacher', write: 1, audit: 1 },
  parentLinks: { min: 'teacher' },
  unlinkParent: { min: 'teacher', write: 1, audit: 1 },
  parentRegister: { min: null },
  parentLink: { min: 'student', roles: ['parent'], write: 1 },
  parentKids: { min: 'student', roles: ['parent'] },
  parentKid: { min: 'student', roles: ['parent'] }
});

function codeHash_(code) { return sign_('pc|' + code).slice(0, 32); }
function cleanParentCode_(v) { return normDigits_(v).toUpperCase().replace(/[\s-]+/g, ''); }
function newParentCode_() {
  // من كل UUID نأخذ الجزء الأخير فقط (بعد خانتي الإصدار والنوع الثابتتين)
  const hex = [0, 1, 2].map(() => Utilities.getUuid().replace(/-/g, '').slice(20)).join('');
  let out = '';
  for (let i = 0; out.length < 8; i += 2) out += PARENT_CODE_CHARS[parseInt(hex.substr(i, 2), 16) % PARENT_CODE_CHARS.length];
  return out;
}
function kidFor_(me, user_id) {
  const kid = rows_('Users').find(u => u.user_id === String(user_id || '') && u.role === 'student' && !inactive_(u));
  if (!kid || !sameClass_(me, kid.class_id)) throw new Error('الطالب غير موجود');
  return kid;
}
function badParentCode_() {
  codeFail_('parentCodeFails');
  return new Error('الكود غير صحيح أو انتهت صلاحيته — يُرجى طلب كود جديد من المعلمة');
}
// يتحقق من الكود ويربطه (يُستدعى والقفل محجوز). check = تحقق فقط بدون استهلاك
function redeemParentCode_(code, parent_id, check) {
  const c = cleanParentCode_(code);
  if (!/^[A-Z2-9]{8}$/.test(c)) throw badParentCode_();
  const h = codeHash_(c), row = rows_('ParentCodes').find(r => String(r.code_hash) === h);
  const exp = row ? new Date(row.expires_at).getTime() : 0;
  if (!row || truthy_(row.revoked) || row.used_by || !(exp > Date.now())) throw badParentCode_();
  const kid = rows_('Users').find(u => u.user_id === row.kid_id && u.role === 'student' && !inactive_(u));
  if (!kid) throw badParentCode_();
  const links = rows_('ParentLinks');
  if (parent_id && links.some(l => l.parent_id === parent_id && l.kid_id === kid.user_id)) throw new Error('هذا الطفل مربوط بحسابك بالفعل');
  if (links.filter(l => l.kid_id === kid.user_id).length >= MAX_PARENTS) throw new Error('وصل عدد أولياء الأمور لهذا الطفل للحد الأقصى');
  if (parent_id && links.filter(l => l.parent_id === parent_id).length >= MAX_KIDS) throw new Error('وصلت للحد الأقصى من الأطفال');
  if (check) return kid;
  update_('ParentCodes', 'code_hash', h, { used_by: parent_id, used_at: now_() });
  append_('ParentLinks', { key: parent_id + ':' + kid.user_id, parent_id, kid_id: kid.user_id, created_at: now_(), created_by: row.created_by });
  return kid;
}
function parentKidsOf_(parent_id) {
  const ids = rows_('ParentLinks').filter(l => l.parent_id === parent_id).map(l => l.kid_id);
  const classes = rows_('Classes');
  return rows_('Users').filter(u => ids.indexOf(u.user_id) >= 0 && u.role === 'student' && !inactive_(u)).map(u => {
    const c = classes.find(x => x.class_id === u.class_id);
    return { user_id: u.user_id, name: u.name, avatar: u.avatar, gender: genderOf_(u), class_name: c ? c.name : '' };
  });
}
const WEAK_PIN = /^(\d)\1{5}$|^(\d\d)\2\2$|^(\d)\3(\d)\4(\d)\5$|^(012345|123456|234567|345678|456789|987654|876543|765432|654321|543210)$/;

Object.assign(ACTIONS, {
  // كود جديد يلغي أي كود سابق لم يُستخدم لنفس الطفل؛ الكود يظهر مرة واحدة فقط (المحفوظ بصمته)
  parentCode: (p, me) => {
    const kid = kidFor_(me, p.user_id);
    rate_('pc:' + me.user_id, 40, 3600);
    const code = newParentCode_(), expires_at = new Date(Date.now() + PARENT_CODE_DAYS * 864e5).toISOString();
    withLock_(() => {
      rows_('ParentCodes').filter(r => r.kid_id === kid.user_id && !r.used_by && !truthy_(r.revoked)).forEach(r => update_('ParentCodes', 'code_hash', r.code_hash, { revoked: true }));
      append_('ParentCodes', { code_hash: codeHash_(code), kid_id: kid.user_id, created_by: me.user_id, created_at: now_(), expires_at, used_by: '', used_at: '', revoked: false });
    });
    return { code, expires_at, name: kid.name };
  },

  parentLinks: (p, me) => {
    const kid = kidFor_(me, p.user_id);
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const parents = rows_('ParentLinks').filter(l => l.kid_id === kid.user_id && users[l.parent_id] && !inactive_(users[l.parent_id]))
      .map(l => ({ parent_id: l.parent_id, name: users[l.parent_id].name, gender: genderOf_(users[l.parent_id]), linked_at: String(l.created_at) }));
    const open = rows_('ParentCodes').find(r => r.kid_id === kid.user_id && !r.used_by && !truthy_(r.revoked) && new Date(r.expires_at).getTime() > Date.now());
    return { parents, code_expires_at: open ? String(open.expires_at) : '' };
  },

  unlinkParent: (p, me) => {
    const kid = kidFor_(me, p.user_id);
    return withLock_(() => {
      if (!remove_('ParentLinks', 'key', String(p.parent_id || '') + ':' + kid.user_id)) throw new Error('ولي الأمر غير مربوط بهذا الطفل');
      return true;
    });
  },

  // تسجيل ولي أمر جديد بالكود: اسم مميّز (للدخول) ورمز ٦ أرقام، والجنس للشخصية (أب/أم) والمخاطبة
  parentRegister: (p) => {
    const name = String(p.name || '').trim().replace(/\s+/g, ' ').slice(0, 40), pin = normDigits_(p.pin);
    if (name.length < 3) throw new Error('اكتب اسمًا من ٣ حروف على الأقل (مثال: أم زيد محمد)');
    if (!/^\d{6}$/.test(pin)) throw new Error('الرمز السري ٦ أرقام');
    if (WEAK_PIN.test(pin)) throw new Error('اختر رمزًا أصعب من ذلك');
    const gender = cleanGender_(p.gender);
    const u = withLock_(() => {
      // الحد العام يُحسب على المحاولات الفاشلة فقط (حتى لا يقفل أحدٌ التسجيل على الجميع بطلبات عشوائية)
      try { redeemParentCode_(p.code, '', true); uniqueStaffName_(name); } // الكود صالح قبل إنشاء الحساب
      catch (e) { rate_('pregfail', 300, 3600); throw e; }
      const nu = append_('Users', { user_id: id_('P'), role: 'parent', name, class_id: '', avatar: gender === 'f' ? 'mother' : 'father', pin_hash: hashPin_(pin),
        city: '', country: '', telegram_id: '', active: true, created_at: now_(), last_login_at: now_(), gender });
      try { redeemParentCode_(p.code, nu.user_id); } catch (e) { remove_('Users', 'user_id', nu.user_id); throw e; }
      return nu;
    });
    return { token: makeToken_(u), user: { user_id: u.user_id, name: u.name, role: 'parent', class_id: '', avatar: u.avatar, gender } };
  },

  parentLink: (p, me) => {
    rate_('plink:' + me.user_id, 20, 3600);
    const kid = withLock_(() => redeemParentCode_(p.code, me.user_id));
    return { user_id: kid.user_id, name: kid.name };
  },

  parentKids: (p, me) => parentKidsOf_(me.user_id),

  // متابعة طفل مربوط (للعرض فقط): النجوم والترتيب والمحاضرات والاختبارات والواجبات والصلوات والإنجازات
  parentKid: (p, me) => {
    const kid_id = String(p.kid_id || '');
    if (!rows_('ParentLinks').some(l => l.parent_id === me.user_id && l.kid_id === kid_id)) throw new Error('هذا الطفل غير مربوط بحسابك');
    const kid = rows_('Users').find(u => u.user_id === kid_id && u.role === 'student' && !inactive_(u));
    if (!kid) throw new Error('الطالب غير موجود');
    const pts = {};
    rows_('Points').forEach(r => { pts[r.user_id] = (pts[r.user_id] || 0) + Number(r.points); });
    const mates = rows_('Users').filter(u => u.class_id === kid.class_id && u.role === 'student' && !inactive_(u)).map(u => ({ id: u.user_id, p: pts[u.user_id] || 0 })).sort((a, b) => b.p - a.p);
    const published = rows_('Lectures').filter(l => l.class_id === kid.class_id && l.status === 'published').sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const att = {}; rows_('Attendance').forEach(a => { if (a.user_id === kid_id) att[a.lecture_id] = String(a.at); });
    const quizzes = {}; rows_('Quizzes').forEach(z => { quizzes[z.quiz_id] = z; });
    const results = rows_('Results').filter(r => r.user_id === kid_id && quizzes[r.quiz_id])
      .map(r => ({ title: String(quizzes[r.quiz_id].title), score: Number(r.score), total: Number(r.total), stars: Number(r.stars || 0), at: String(r.at) }))
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
    const subs = {}; rows_('Submissions').forEach(s => { if (s.user_id === kid_id) subs[s.assignment_id] = String(s.status); });
    const hw = rows_('Assignments').filter(a => a.class_id === kid.class_id).sort(byNewest_).slice(0, 20)
      .map(a => ({ title: String(a.title), due: a.due ? day_(a.due) : '', status: subs[a.assignment_id] || '' }));
    const prayers = userPrayers_(kid_id), days = {}, from = dayOffset_(-13);
    Object.keys(prayers).forEach(k => { if (Number(k) >= from) days[k.slice(0, 4) + '-' + k.slice(4, 6) + '-' + k.slice(6, 8)] = prayers[k]; });
    const azkar = rows_('StarLog').filter(r => r.user_id === kid_id && r.kind === 'azkar' && Number(String(r.key).split(':')[2]) >= from).length;
    const cls = rows_('Classes').find(c => c.class_id === kid.class_id);
    return {
      kid: { user_id: kid.user_id, name: kid.name, avatar: kid.avatar, gender: genderOf_(kid), class_name: cls ? cls.name : '' },
      points: pts[kid_id] || 0, rank: mates.findIndex(m => m.id === kid_id) + 1, total: mates.length,
      lectures: { published: published.length, attended: published.filter(l => att[l.lecture_id]).length,
        recent: published.slice(0, 6).map(l => ({ title: String(l.title), date: day_(l.date), attended: !!att[l.lecture_id] })) },
      quizzes: results, homework: hw, prayers: days, azkar14: azkar, achievements: achievementsOf_(kid_id)
    };
  }
});

/* ============ الألعاب ============ */
// كل الألعاب مفتوحة، وداخل كل لعبة ٣ مستويات بالترتيب. ألعاب الأنبياء تحتاج أنبياء ظاهرين في الرحلة بعدد المستوى
const GAMES = { asma: 0, akhlaq: 0, match: 1, order: 1, who: 1 }; // 1 = من أنبياء الرحلة
const GAME_NEED = [3, 5, 7], GAME_MIN_SEC = [8, 12, 16], GAME_PASS = 60;

Object.assign(POLICY, {
  games: { min: 'student' },
  gameStart: { min: 'student', write: 1 },
  gameDone: { min: 'student', write: 1 }
});

// عدد الأنبياء الظاهرين (جدول فاضي = الموقع يعرض بياناته الاحتياطية كلها)
function visibleProphets_() { const all = rows_('Prophets'); return all.length ? all.filter(r => truthy_(r.visible)).length : 25; }
function gameLevel_(p) {
  const game = String(p.game || ''), level = Math.floor(Number(p.level));
  if (!Object.prototype.hasOwnProperty.call(GAMES, game)) throw new Error('اللعبة غير معروفة');
  if (!(level >= 1 && level <= 3)) throw new Error('المستوى غير معروف');
  return { game, level };
}
function gameDoneKeys_(user_id) { const m = {}; rows_('GameProgress').forEach(r => { if (r.user_id === user_id) m[r.game + ':' + Number(r.level)] = r; }); return m; }

Object.assign(ACTIONS, {
  games: (p, me) => {
    const done = gameDoneKeys_(me.user_id);
    return { prophets: visibleProphets_(), need: GAME_NEED, stars: GAME_STARS,
      progress: Object.keys(done).map(k => ({ game: String(done[k].game), level: Number(done[k].level), best: Number(done[k].best) })) };
  },

  gameStart: (p, me) => {
    const { game, level } = gameLevel_(p);
    rate_('gs:' + me.user_id, 200, 3600);
    if (level > 1 && !gameDoneKeys_(me.user_id)[game + ':' + (level - 1)]) throw new Error('أكمل المستوى السابق أولًا');
    if (GAMES[game] && visibleProphets_() < GAME_NEED[level - 1]) throw new Error('يفتح هذا المستوى لما تقابل أنبياء أكثر في رحلتك');
    CacheService.getScriptCache().put('gst:' + me.user_id + ':' + game + ':' + level, String(Date.now()), 7200);
    return { ok: true };
  },

  // النتيجة ٠–١٠٠، والنجاح من ٦٠٪. لازم بدء مسجّل ووقت أدنى (لا نجوم بسكريبت)، والنجوم لأول نجاح فقط
  gameDone: (p, me) => {
    const { game, level } = gameLevel_(p);
    const score = Math.floor(Number(p.score));
    if (!(score >= 0 && score <= 100)) throw new Error('نتيجة غير صحيحة');
    const c = CacheService.getScriptCache(), ck = 'gst:' + me.user_id + ':' + game + ':' + level, at = Number(c.get(ck) || 0);
    if (!at) throw new Error('ابدأ المستوى من جديد');
    if (Date.now() - at < GAME_MIN_SEC[level - 1] * 1000) throw new Error('أسرع من اللازم — العب المستوى بهدوء');
    c.remove(ck);
    if (score < GAME_PASS) return { passed: false, stars: 0 };
    if (me.role !== 'student') return { passed: true, stars: 0 }; // المعلمة تجرّب فقط
    return withLock_(() => {
      const key = me.user_id + ':' + game + ':' + level, old = rows_('GameProgress').find(r => String(r.key) === key);
      if (old) { if (score > Number(old.best)) update_('GameProgress', 'key', key, { best: score }); return { passed: true, stars: 0 }; }
      append_('GameProgress', { key, user_id: me.user_id, game, level, best: score, stars: GAME_STARS, at: now_() });
      addPoints_(me.user_id, GAME_STARS, 'لعبة: ' + game + ' — المستوى ' + level);
      return { passed: true, stars: GAME_STARS };
    });
  }
});


/* ============ أدعية اليوم والليلة + الأحاديث القصيرة (فتح لكل فصل) ============ */
// النصوص ثابتة في الموقع (daily-duas.json و hadith-kids.json المراجَعان)؛ هنا فقط: أي عنصر مفتوح لأي فصل
const RELEASE_SHEETS = { dua: 'DuaRelease', hadith: 'HadithRelease' };
const DUA_STARS = 1;

Object.assign(POLICY, {
  releases: { min: 'admin' },
  saveRelease: { min: 'admin', write: 1, audit: 1 },
  kidReleases: { min: 'student' },
  duaDone: { min: 'student', write: 1 },
  myAchievements: { min: 'student' }
});

function releaseSheet_(kind) {
  const k = String(kind || '');
  if (!Object.prototype.hasOwnProperty.call(RELEASE_SHEETS, k)) throw new Error('النوع غير معروف');
  return RELEASE_SHEETS[k];
}
// كل الإطلاقات مخزّنة دقيقة، وتُمسح مع أي تعديل
function releaseRows_(sheet) {
  const c = CacheService.getScriptCache(), ck = 'rel:' + sheet, hit = c.get(ck);
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* نقرأ من جديد */ } }
  const out = rows_(sheet).map(releaseOut_);
  try { c.put(ck, JSON.stringify(out), 60); } catch (e) { console.error(e); }
  return out;
}
function releasedOf_(sheet, class_id) { return releaseRows_(sheet).filter(r => r.classes.indexOf(String(class_id)) >= 0); }

// إشعار «دعاء/حديث جديد» لأطفال الفصول المفتوح لها (مرة كل ١٠ دقائق لكل فصل)، بصيغة الولد أو البنت
function notifyRelease_(kind, classIds) {
  try {
    const c = CacheService.getScriptCache();
    const fresh = classIds.filter(id => !c.get('reln:' + kind + ':' + id));
    if (!fresh.length) return;
    fresh.forEach(id => c.put('reln:' + kind + ':' + id, '1', 600));
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const subs = rows_('PushSubs').filter(s => { const u = users[s.user_id]; return u && !inactive_(u) && u.role === 'student' && fresh.indexOf(String(u.class_id)) >= 0; });
    if (!subs.length) return;
    subs.forEach(s => {
      const f = genderOf_(users[s.user_id]) === 'f';
      queuePush_(s.sub_id, kind === 'dua'
        ? { kind: 'rel', title: f ? 'دعاء جديد ينتظركِ 🤲' : 'دعاء جديد ينتظرك 🤲', body: f ? 'افتحي أدعية اليوم وتعلّميه' : 'افتح أدعية اليوم وتعلّمه', url: '/kid/duas/' }
        : { kind: 'rel', title: f ? 'حديث جديد ينتظركِ 🌿' : 'حديث جديد ينتظرك 🌿', body: f ? 'افتحي الأحاديث واحفظيه' : 'افتح الأحاديث واحفظه', url: '/kid/hadith/' });
    });
    sendPush_(subs);
  } catch (e) { console.error(e); }
}

Object.assign(ACTIONS, {
  releases: (p) => rows_(releaseSheet_(p.kind)).map(releaseOut_),

  saveRelease: (p, me) => {
    const kind = String(p.kind || ''), sheet = releaseSheet_(kind);
    const r = saveReleaseRow_(sheet, 'rel:' + sheet, p.item_id, p, me);
    if (r.added.length) notifyRelease_(kind, r.added);
    return r.row;
  },

  // الطفل: المفتوح لفصله (الأحدث أولًا)؛ المعلمة/الأدمن تعاين فصلًا
  kidReleases: (p, me) => releasedOf_(releaseSheet_(p.kind), cls_(me, p))
    .sort((a, b) => String(b.released_at).localeCompare(String(a.released_at)))
    .map(r => { const o = Object.assign({}, r); delete o.classes; return o; }),

  // الطفل مرّ على كل الأدعية المفتوحة له: نجمة مرة واحدة في اليوم
  duaDone: (p, me) => {
    if (me.role !== 'student') return { stars: 0 };
    const day = dayNum_(p.date);
    if (kidDays_(p, false).indexOf(day) < 0) throw new Error('لا يمكن تسجيل هذا اليوم');
    if (!releasedOf_('DuaRelease', me.class_id).length) throw new Error('لم تُفتح أدعية بعد');
    rate_('dud:' + me.user_id, 30, 3600);
    const first = withLock_(() => awardOnce_('du:' + me.user_id + ':' + day, me.user_id, 'dua', String(day), DUA_STARS, 'أدعية اليوم'));
    return { stars: first ? DUA_STARS : 0 };
  },

  // الطفل: إنجازاته (الأحاديث والسور المسجّلة) ليعرف ما حفظه
  myAchievements: (p, me) => achievementsOf_(me.user_id)
});


// رسالة للطفل في صفحته الرئيسية؛ «ت» المخاطب تتحول لصيغة البنت (أتممتِ، حفظتِ، حفظكِ)
const NOTICE_URL = /^\/kid\/[a-z-]+\/(#[a-z0-9_-]{1,60}|\?c=[A-Z0-9]{1,12})?$/i;
function kidNotice_(kid, text, url) {
  try {
    const t = genderOf_(kid) === 'f' ? text.replace(/(^|! )أتممت /, '$1أتممتِ ').replace(/^حفظت /, 'حفظتِ ').replace(/حفظك /, 'حفظكِ ').replace(/ لك /g, ' لكِ ') : text;
    append_('Notices', { notice_id: id_('N'), user_id: kid.user_id, text: t, at: now_(), read: false, url: url || '' });
  } catch (e) { console.error(e); }
}
// إشعار شهادة جديدة: الضغط عليه بيفتح الشهادة نفسها في «شهاداتي»
function certNotice_(kid, key, text) { kidNotice_(kid, text, '/kid/certificates/?c=' + certCode_(kid.user_id, key)); }

/* ============ الملخص الأسبوعي لولي الأمر ============ */
Object.assign(POLICY, { parentDigest: { min: 'student', roles: ['parent'] } });

function arNum_(n) { return String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]); }
function sinceMs_(v) { const t = v instanceof Date ? v.getTime() : new Date(String(v || '')).getTime(); return isNaN(t) ? 0 : t; }
// طفل مربوط بولي الأمر (وإلا خطأ)
function linkedKid_(me, kid_id) {
  const id = String(kid_id || '');
  if (!rows_('ParentLinks').some(l => l.parent_id === me.user_id && l.kid_id === id)) throw new Error('هذا الطفل غير مربوط بحسابك');
  const kid = rows_('Users').find(u => u.user_id === id && u.role === 'student' && !inactive_(u));
  if (!kid) throw new Error('الطالب غير موجود');
  return kid;
}
// أرقام آخر ٧ أيام لطفل: الصلوات من ٣٥، والأذكار، والأدعية، والواجبات المعتمدة، والنجوم، والإنجازات
function digestFor_(kid_id) {
  const fromDay = dayOffset_(-6), fromMs = Date.now() - 7 * 864e5;
  const prayers = userPrayers_(kid_id);
  let prayed = 0; Object.keys(prayers).forEach(k => { if (Number(k) >= fromDay) prayed += prayers[k].length; });
  const log = rows_('StarLog').filter(r => r.user_id === kid_id);
  const azkar = log.filter(r => r.kind === 'azkar' && Number(String(r.key).split(':')[2]) >= fromDay).length;
  const duas = log.filter(r => r.kind === 'dua' && Number(String(r.key).split(':')[2]) >= fromDay).length;
  const achievements = log.filter(r => (r.kind === 'hadith' || r.kind === 'surah') && sinceMs_(r.at) >= fromMs).reverse().map(r => String(r.ref)).slice(0, 10); // الأحدث أولًا (الكارت والإشعار يعرضان أوله)
  const homework = rows_('Submissions').filter(s => s.user_id === kid_id && s.status === 'approved' && sinceMs_(s.reviewed_at) >= fromMs).length;
  let stars = 0; rows_('Points').forEach(r => { if (r.user_id === kid_id && sinceMs_(r.at) >= fromMs) stars += Number(r.points) || 0; });
  const recitations = rows_('Recitations').filter(r => r.user_id === kid_id && sinceMs_(r.created_at) >= fromMs).length;
  const deeds = rows_('FamilyDeeds').filter(r => r.kid_id === kid_id && Number(r.day) >= fromDay).length;
  return { prayers: prayed, prayers_total: 35, azkar, duas, homework, stars, recitations, deeds, achievements };
}
function digestItem_(kid, d) {
  const parts = ['🕌 الصلوات ' + arNum_(d.prayers) + ' من ٣٥', '☀️ الأذكار ' + arNum_(d.azkar) + ' مرة', '⭐ ' + arNum_(Math.max(0, d.stars)) + ' نجمة'];
  if (d.homework) parts.push('📝 ' + arNum_(d.homework) + ' واجب معتمد');
  if (d.achievements.length) parts.push('🏅 ' + d.achievements.slice(0, 2).join('، '));
  return { kind: 'wk', title: 'ملخص أسبوع ' + kid.name + ' 🌟', body: parts.join(' · ').slice(0, 220), url: '/parent/' };
}

/** مشغّل أسبوعي (الجمعة عصرًا): إشعار لكل ولي أمر بملخص أسبوع كل طفل مربوط (حد ٣) */
function weeklyDigest() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return 0;
  try {
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const links = rows_('ParentLinks'), memo = {}, send = [];
    rows_('PushSubs').forEach(s => {
      const u = users[s.user_id];
      if (!u || inactive_(u) || u.role !== 'parent') return;
      let prefs = {}; try { prefs = JSON.parse(s.prefs || '{}'); } catch (e) {}
      if (prefs.digest === false) return;
      const kids = links.filter(l => l.parent_id === u.user_id).map(l => users[l.kid_id]).filter(k => k && k.role === 'student' && !inactive_(k)).slice(0, 3); // عامل الخدمة يعرض آخر ٣ عناصر
      if (!kids.length) return;
      kids.forEach(k => queuePush_(s.sub_id, digestItem_(k, memo[k.user_id] || (memo[k.user_id] = digestFor_(k.user_id)))));
      send.push(s);
    });
    if (send.length) sendPush_(send);
    return send.length;
  } finally { lock.releaseLock(); }
}
function installDigestTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'weeklyDigest').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('weeklyDigest').timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(16).create();
}

Object.assign(ACTIONS, {
  parentDigest: (p, me) => { const kid = linkedKid_(me, p.kid_id); return Object.assign({ name: kid.name, gender: genderOf_(kid) }, digestFor_(kid.user_id)); }
});


/* ============ جزء عمّ (التلاوة والحديقة) ============ */
// [رقم السورة، الاسم، عدد الآيات] — نفس app/src/content/juz-amma.json (اختبار يتأكد من التطابق)
const JUZ_AMMA = [[78, 'النبأ', 40], [79, 'النازعات', 46], [80, 'عبس', 42], [81, 'التكوير', 29], [82, 'الانفطار', 19], [83, 'المطففين', 36],
  [84, 'الانشقاق', 25], [85, 'البروج', 22], [86, 'الطارق', 17], [87, 'الأعلى', 19], [88, 'الغاشية', 26], [89, 'الفجر', 30], [90, 'البلد', 20],
  [91, 'الشمس', 15], [92, 'الليل', 21], [93, 'الضحى', 11], [94, 'الشرح', 8], [95, 'التين', 8], [96, 'العلق', 19], [97, 'القدر', 5], [98, 'البينة', 8],
  [99, 'الزلزلة', 8], [100, 'العاديات', 11], [101, 'القارعة', 11], [102, 'التكاثر', 8], [103, 'العصر', 3], [104, 'الهمزة', 9], [105, 'الفيل', 5],
  [106, 'قريش', 4], [107, 'الماعون', 7], [108, 'الكوثر', 3], [109, 'الكافرون', 6], [110, 'النصر', 3], [111, 'المسد', 5], [112, 'الإخلاص', 4],
  [113, 'الفلق', 5], [114, 'الناس', 6]];
function surahOf_(v) {
  const n = Math.floor(Number(v)), s = JUZ_AMMA.find(x => x[0] === n);
  if (!s) throw new Error('السورة غير معروفة');
  return s;
}
// نفس مفتاح «إتمام سورة» اليدوي (kidAchievement) حتى لا تتكرر النجوم
function surahKey_(kid_id, name) { return 'su:' + kid_id + ':' + normName_('سورة ' + name); }
const JUZ_TITLE = 'جزء عمّ';
function juzKey_(kid_id) { return 'su:' + kid_id + ':' + normName_(JUZ_TITLE); }

/* ----- تسجيل التلاوة ----- */
// عناوين الأحاديث (من app/src/content/hadith-kids.json): العنوان اللي بيظهر للمعلمات والإشعار من هنا، مش من الطفل
const HADITH_TITLES = {"niyyah":"إنما الأعمال بالنيات","kalima":"الكلمة الطيبة صدقة","tabassum":"تبسّمك في وجه أخيك صدقة","yuhibbu":"يحب لأخيه ما يحب لنفسه","khayr":"فليقل خيرًا أو ليصمت","ghadab":"لا تغضب","tahur":"الطهور شطر الإيمان","muslim":"المسلم من سلم المسلمون من لسانه ويده","rahma":"من لا يَرحم لا يُرحم","quran":"خيركم من تعلّم القرآن وعلّمه","nasiha":"الدين النصيحة","yassiru":"يسّروا ولا تعسّروا","jamil":"إن الله جميل يحب الجمال","dalla":"من دلّ على خير","ittaqi":"اتق الله حيثما كنت"};
const REC_MAX_BYTES = 2.5 * 1024 * 1024, REC_MAX_SEC = 120, REC_PENDING = 3, REC_DAY = 6, RECITE_STARS = 2;
const REC_MIME = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/mpeg': 'mp3', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };

Object.assign(POLICY, {
  submitRecitation: { min: 'student', write: 1 },
  myRecitations: { min: 'student' },
  recitations: { min: 'teacher' },
  reviewRecitation: { min: 'teacher', write: 1, audit: 1 },
  deleteRecitation: { min: 'student', write: 1 }
});

// أول بايتات الملف لازم تكون صيغة صوت معروفة (لا يكفي النوع المكتوب): WebM/Ogg/MP4/MP3/AAC/WAV
function audioMagic_(b) {
  const u = (i) => (b[i] || 0) & 255, s = (i, t) => t.split('').every((c, k) => u(i + k) === c.charCodeAt(0));
  return (u(0) === 0x1A && u(1) === 0x45 && u(2) === 0xDF && u(3) === 0xA3) || s(0, 'OggS') || s(4, 'ftyp') || s(0, 'ID3')
    || (u(0) === 0xFF && (u(1) & 0xE0) === 0xE0) || (s(0, 'RIFF') && s(8, 'WAVE'));
}
// عدد آيات كل سورة (١١٤، المجموع ٦٢٣٦) وأسماؤها من غير تشكيل: لزرار «راجع مع الشيخ» في تقييم التلاوة
const AYAH_COUNT = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const SURAH_NAMES = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
const NOTE_MAX = 5000; // ملاحظة التقييم: الأخطاء كلها بالتفصيل (خانة الشيت آخرها ٥٠ ألف حرف)
function recOut_(r, users) {
  const s = JUZ_AMMA.find(x => x[0] === Number(r.surah)), u = users && users[r.user_id];
  const isH = String(r.kind || '') === 'hadith', title = String(r.title || '');
  return { rec_id: String(r.rec_id), user_id: String(r.user_id), name: u ? String(u.name) : '', avatar: u ? String(u.avatar || '') : '', surah: Number(r.surah), surah_name: s ? s[1] : '',
    kind: isH ? 'hadith' : 'surah', ref: String(r.ref || ''), title, label: isH ? 'حديث «' + title + '»' : 'سورة ' + (s ? s[1] : ''),
    file_id: String(r.file_id), duration_sec: Number(r.duration_sec) || 0, status: String(r.status), rating: Number(r.rating) || 0, note: String(r.note || ''),
    reviewed_at: String(r.reviewed_at || ''), created_at: String(r.created_at || ''), gender: u ? genderOf_(u) : 'm',
    q_surah: Number(r.q_surah) || 0, q_ayah: Number(r.q_ayah) || 0, q_name: SURAH_NAMES[(Number(r.q_surah) || 0) - 1] || '' };
}
function ownRec_(me, rec_id) {
  const r = rows_('Recitations').find(x => String(x.rec_id) === String(rec_id || ''));
  if (!r) throw new Error('التسجيل غير موجود');
  if (me.role === 'student' ? r.user_id !== me.user_id : !sameClass_(me, r.class_id)) throw new Error('التسجيل غير موجود');
  return r;
}

Object.assign(ACTIONS, {
  // الطفل يرسل تسجيله (Base64) — نوع صوت مسموح وبصمة صوت حقيقية، حجم ومدة محدودان، وحد يومي وحد للمنتظر
  submitRecitation: (p, me) => {
    if (me.role !== 'student') throw new Error('التسجيل للأطفال فقط');
    // تسجيل حديث: الحديث لازم يكون مفتوح لفصل الطفل، والعنوان للعرض بس (النص ثابت في الموقع)
    const isH = String(p.kind || '') === 'hadith';
    let s = [0, ''], ref = '', title = '';
    if (isH) {
      ref = String(p.ref || '').slice(0, 40);
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(ref) || !releasedOf_('HadithRelease', me.class_id).some(r => String(r.zikr_id) === ref)) throw new Error('الحديث غير متاح');
      title = Object.prototype.hasOwnProperty.call(HADITH_TITLES, ref) ? HADITH_TITLES[ref] : String(p.title || '').replace(/[^\u0600-\u06FF\s]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (title.length < 2) throw new Error('الحديث غير متاح');
    } else s = surahOf_(p.surah);
    const mime = String(p.mime || '').toLowerCase().split(';')[0].trim();
    if (!Object.prototype.hasOwnProperty.call(REC_MIME, mime)) throw new Error('نوع التسجيل غير مدعوم');
    const data = String(p.data || '');
    if (data.length > Math.ceil(REC_MAX_BYTES / 3) * 4 + 8) throw new Error('التسجيل أطول من المسموح — دقيقتان على الأكثر');
    if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(data)) throw new Error('التسجيل غير صالح');
    const dur = Math.round(Number(p.duration));
    if (!(dur >= 1 && dur <= REC_MAX_SEC)) throw new Error('التسجيل أطول من المسموح — دقيقتان على الأكثر');
    let bytes;
    try { bytes = Utilities.base64Decode(data.replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { throw new Error('التسجيل غير صالح'); }
    if (bytes.length < 800) throw new Error('التسجيل قصير جدًا');
    if (bytes.length > REC_MAX_BYTES) throw new Error('التسجيل أطول من المسموح — دقيقتان على الأكثر');
    if (!audioMagic_(bytes)) throw new Error('الملف ليس تسجيلًا صوتيًا');
    const out = withLock_(() => {
      // تسجيل الحديث من جديد بيحل مكان تسجيله اللي لسه مستني المعلمة
      const old = isH ? rows_('Recitations').find(r => r.user_id === me.user_id && r.status === 'pending' && String(r.kind) === 'hadith' && String(r.ref) === ref) : null;
      if (rows_('Recitations').filter(r => r.user_id === me.user_id && r.status === 'pending' && (!old || r.rec_id !== old.rec_id)).length >= REC_PENDING) throw new Error('عندك ٣ تسجيلات تنتظر المعلمة — بعد ما تسمعها تقدر ترسل غيرها');
      rate_('rec:' + me.user_id, REC_DAY, 86400); // الحد اليومي يُحسب على التسجيلات المقبولة فقط
      const folder = DriveApp.getFolderById(prop_('FOLDER_audio'));
      const f = folder.createFile(Utilities.newBlob(bytes, mime, (isH ? 'hadith-' + me.user_id + '-' + ref : 'tilawa-' + me.user_id + '-' + s[0]) + '-' + Date.now() + '.' + REC_MIME[mime]));
      if (old) { remove_('Recitations', 'rec_id', old.rec_id); try { DriveApp.getFileById(String(old.file_id)).setTrashed(true); } catch (e) { console.error(e); } }
      const row = append_('Recitations', { rec_id: id_('R'), user_id: me.user_id, class_id: me.class_id, surah: s[0], file_id: f.getId(), mime, duration_sec: dur,
        status: 'pending', rating: '', note: '', reviewed_by: '', reviewed_at: '', created_at: now_(), kind: isH ? 'hadith' : 'surah', ref, title });
      return recOut_(row);
    });
    const kid = rows_('Users').find(u => u.user_id === me.user_id) || me, f = genderOf_(kid) === 'f';
    staffNotify_(kid, 'rec', (isH ? (f ? 'سمّعت حديث «' : 'سمّع حديث «') + out.title + '»' : (f ? 'رفعت تلاوة سورة ' : 'رفع تلاوة سورة ') + out.surah_name), '/teacher/recitations/', out.rec_id);
    return out;
  },

  myRecitations: (p, me) => rows_('Recitations').filter(r => r.user_id === me.user_id).sort(byNewest_).slice(0, 30).map(r => recOut_(r)),

  // المعلمة: تلاوات فصلها (المنتظرة أولًا ثم الأحدث)
  recitations: (p, me) => {
    const cid = cls_(me, p), users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const keys = {}; rows_('StarLog').forEach(x => { if (x.kind === 'surah') keys[String(x.key)] = 1; });
    return rows_('Recitations').filter(r => String(r.class_id) === String(cid) && users[r.user_id] && !inactive_(users[r.user_id]))
      .sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || byNewest_(a, b)).slice(0, 100).map(r => {
        const o = recOut_(r, users);
        return Object.assign(o, { confirmed: o.kind === 'surah' && !!o.surah_name && !!keys[surahKey_(o.user_id, o.surah_name)] });
      });
  },

  // تقييم ١–٣ وملاحظة؛ أول مراجعة تعطي نجمتين مرة واحدة، وتصل للطفل رسالة
  reviewRecitation: (p, me) => {
    const rating = Math.floor(Number(p.rating));
    if (!(rating >= 1 && rating <= 3)) throw new Error('اختاري التقييم');
    // السطور الجديدة بتفضل (كل خطأ في سطر)، والمسافات الزايدة في آخر كل سطر بتتشال
    const note = String(p.note || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n{4,}/g, '\n\n\n').trim();
    if (note.length > NOTE_MAX) throw new Error('الملاحظة طويلة أوي (' + NOTE_MAX + ' حرف على الأكثر)');
    // زرار «راجع مع الشيخ»: سورة (١–١١٤) ومن آية (اختياري، في حدود السورة)
    const qs = Number(p.q_surah) || 0, qa = Number(p.q_ayah) || 0;
    if (qs && !(Number.isInteger(qs) && qs >= 1 && qs <= 114)) throw new Error('اختاري سورة صحيحة');
    if (qa && (!qs || !Number.isInteger(qa) || qa < 1 || qa > AYAH_COUNT[qs - 1])) throw new Error('رقم الآية مش موجود في السورة دي' + (qs ? ' (من ١ لـ ' + AYAH_COUNT[qs - 1] + ')' : ''));
    rate_('rrev:' + me.user_id, 200, 3600);
    return withLock_(() => {
      const r = ownRec_(me, p.rec_id), o = recOut_(r), isH = o.kind === 'hadith';
      if (qs && isH) throw new Error('زرار المراجعة للسور بس');
      const conf = p.confirm === true || p.confirm === 'true';
      if (conf && isH) throw new Error('تأكيد الحفظ للسور بس');
      update_('Recitations', 'rec_id', r.rec_id, { status: 'reviewed', rating, note, reviewed_by: me.user_id, reviewed_at: now_(), q_surah: qs || '', q_ayah: qs && qa ? qa : '' });
      const first = awardOnce_('rc:' + r.rec_id, r.user_id, 'recite', o.label, RECITE_STARS, isH ? 'تسميع ' + o.label : 'تلاوة ' + o.label, me.user_id);
      // الإشعار: أول سطر من الملاحظة بس (الملاحظة كاملة في صفحة التلاوة)، والضغط عليه بيفتح التلاوة نفسها
      const line = note.split('\n').find(l => l.trim()) || '', brief = line.length > 90 ? line.slice(0, 90).replace(/\s+\S*$/, '') + '…' : line;
      if (first) append_('Notices', { notice_id: id_('N'), user_id: r.user_id, text: (isH ? 'المعلمة سمعت تسميعك ل' + o.label : 'المعلمة سمعت تلاوتك لسورة ' + o.surah_name) + ' ' + '⭐'.repeat(rating) + (brief ? ' — ' + brief : ''), at: now_(), read: false,
        url: isH ? '/kid/hadith/#h-' + String(r.ref || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) : '/kid/recite/#rec-' + r.rec_id });
      // «أكّدي حفظ السورة»: نفس تأكيد «حفظ الطلاب» (١٠ نجوم وشهادة، وشهادة الجزء لو اكتمل)
      const c = conf ? confirmCore_(rows_('Users').find(u => u.user_id === r.user_id), surahOf_(r.surah), true, me) : { stars: 0, juz: false };
      return { stars: (first ? RECITE_STARS : 0) + c.stars, juz: c.juz };
    });
  },

  // الطفل يحذف تسجيله المنتظر فقط، والمعلمة أي تسجيل في فصلها
  deleteRecitation: (p, me) => withLock_(() => {
    if (me.role === 'parent') throw new Error('ليس لديك صلاحية');
    const r = ownRec_(me, p.rec_id);
    if (me.role === 'student' && r.status !== 'pending') throw new Error('سمعته المعلمة، لا يمكن حذفه');
    remove_('Recitations', 'rec_id', r.rec_id);
    try { DriveApp.getFileById(String(r.file_id)).setTrashed(true); } catch (e) { console.error(e); }
    return true;
  })
});

/* ----- حديقة الحفظ ----- */
Object.assign(POLICY, {
  garden: { min: 'student', parent: 1 },
  gardenReview: { min: 'student', write: 1 },
  confirmSurah: { min: 'teacher', write: 1, audit: 1 }
});

// صاحب الحديقة: الطفل نفسه، أو طفل في فصل المعلمة، أو طفل مربوط بولي الأمر
function gardenKid_(me, p) {
  if (me.role === 'student') return rows_('Users').find(u => u.user_id === me.user_id);
  if (me.role === 'parent') return linkedKid_(me, p.kid_id || p.user_id);
  return kidFor_(me, p.user_id);
}
function gardenOf_(kid_id) {
  const rows = {}; rows_('Garden').forEach(r => { if (r.user_id === kid_id) rows[Number(r.surah)] = r; });
  const keys = {}; rows_('StarLog').forEach(r => { if (r.user_id === kid_id && r.kind === 'surah') keys[String(r.key)] = 1; });
  const items = JUZ_AMMA.map(s => { const r = rows[s[0]]; return { surah: s[0], reviews: r ? Number(r.reviews) || 0 : 0, last_day: r ? Number(r.last_day) || 0 : 0, confirmed: !!keys[surahKey_(kid_id, s[1])] }; });
  return { items, juz: !!keys[juzKey_(kid_id)] };
}

Object.assign(ACTIONS, {
  garden: (p, me) => gardenOf_(gardenKid_(me, p).user_id),

  // مراجعة واحدة لكل سورة في اليوم (تكبر بها الشجرة)
  gardenReview: (p, me) => {
    if (me.role !== 'student') throw new Error('للأطفال فقط');
    const s = surahOf_(p.surah);
    let day = dayOffset_(0);
    if (p.date) { const d = dayNum_(p.date); if (d > dayOffset_(1) || d < dayOffset_(-1)) throw new Error('لا يمكن تسجيل هذا اليوم'); day = d; }
    rate_('gr:' + me.user_id, 40, 86400);
    return withLock_(() => {
      const key = me.user_id + ':' + s[0], r = rows_('Garden').find(x => String(x.key) === key);
      if (r && Number(r.last_day) === day) return { reviews: Number(r.reviews) || 0, already: true };
      const reviews = (r ? Number(r.reviews) || 0 : 0) + 1;
      if (r) update_('Garden', 'key', key, { reviews, last_day: day });
      else append_('Garden', { key, user_id: me.user_id, surah: s[0], reviews, last_day: day, confirmed_by: '', confirmed_at: '' });
      return { reviews, already: false };
    });
  },

  // المعلمة تؤكد حفظ سورة (١٠ نجوم بمفتاح «إتمام سورة») أو تلغيه؛ اكتمال الجزء شهادة و١٠ نجوم مرة واحدة
  confirmSurah: (p, me) => {
    const kid = kidFor_(me, p.user_id), s = surahOf_(p.surah), on = !(p.on === false || p.on === 'false');
    rate_('cs:' + me.user_id, 300, 3600);
    return withLock_(() => confirmCore_(kid, s, on, me));
  }
});

// تأكيد/إلغاء حفظ سورة (جوه القفل): من «حفظ الطلاب» أو من تقييم التلاوة
function confirmCore_(kid, s, on, me) {
      const key = surahKey_(kid.user_id, s[1]), gk = kid.user_id + ':' + s[0];
      const g = rows_('Garden').find(x => String(x.key) === gk);
      const patch = on ? { confirmed_by: me.user_id, confirmed_at: now_() } : { confirmed_by: '', confirmed_at: '' };
      if (g) update_('Garden', 'key', gk, patch);
      else if (on) append_('Garden', Object.assign({ key: gk, user_id: kid.user_id, surah: s[0], reviews: 0, last_day: '' }, patch));
      let stars = 0, juz = false;
      if (on) {
        if (awardOnce_(key, kid.user_id, 'surah', 'سورة ' + s[1], SURAH_STARS, 'حفظ سورة ' + s[1], me.user_id)) { stars += SURAH_STARS; certNotice_(kid, key, 'المعلمة أكدت حفظك لسورة ' + s[1] + ' 🏅 وطلعت لك شهادة — +١٠ نجوم ⭐'); }
        const have = {}; rows_('StarLog').forEach(r => { if (r.user_id === kid.user_id) have[String(r.key)] = 1; });
        if (JUZ_AMMA.every(x => have[surahKey_(kid.user_id, x[1])]) && awardOnce_(juzKey_(kid.user_id), kid.user_id, 'surah', JUZ_TITLE, SURAH_STARS, 'إتمام ' + JUZ_TITLE, me.user_id)) { stars += SURAH_STARS; juz = true; certNotice_(kid, juzKey_(kid.user_id), 'ما شاء الله! أتممت حفظ ' + JUZ_TITLE + ' كله 🏆 وطلعت لك شهادة — +١٠ نجوم ⭐'); }
      } else {
        // الإلغاء يسحب نجوم السورة، ونجوم الجزء لو كانت أُعطيت
        [key, juzKey_(kid.user_id)].forEach(k => {
          const r = rows_('StarLog').find(x => String(x.key) === k);
          if (r) { remove_('StarLog', 'key', k); addPoints_(kid.user_id, -Number(r.stars || 0), 'إلغاء: ' + r.ref); stars -= Number(r.stars || 0); }
        });
      }
      return { stars, juz };
}


/* ============ لوحة الأعمال الصالحة للأسرة ============ */
const DEEDS = { birr: 'بر الوالدين', help: 'مساعدة في البيت', sadaqa: 'صدقة', rahim: 'صلة الرحم', road: 'إماطة الأذى عن الطريق', truth: 'الصدق في الكلام', feed: 'إطعام الطعام', animal: 'الرحمة بالحيوان', room: 'ترتيب الغرفة', neighbor: 'الإحسان إلى الجار', smile: 'الابتسامة في وجوه الناس', share: 'مشاركة الألعاب' };
const DEED_DAY_MAX = 10, DEED_STARS_DAY = 3;

Object.assign(POLICY, {
  addDeed: { min: 'student', roles: ['parent'], write: 1 },
  deleteDeed: { min: 'student', roles: ['parent'], write: 1 },
  parentDeeds: { min: 'student', roles: ['parent'] },
  kidDeeds: { min: 'student' }
});

function deedsOut_(rows, me) {
  const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
  return rows.sort((a, b) => sinceMs_(b.at) - sinceMs_(a.at)).slice(0, 200).map(r => {
    const u = users[r.parent_id];
    return { deed_id: String(r.deed_id), deed: String(r.deed), note: String(r.note || ''), day: Number(r.day), stars: Number(r.stars) || 0, at: String(r.at),
      by: u ? String(u.name) : '', by_gender: u ? genderOf_(u) : 'm', mine: !!me && r.parent_id === me.user_id };
  });
}
function deedDay_(p) {
  if (!p.date) return dayOffset_(0);
  const d = dayNum_(p.date);
  if (d > dayOffset_(1) || d < dayOffset_(-1)) throw new Error('لا يمكن تسجيل هذا اليوم');
  return d;
}

Object.assign(ACTIONS, {
  // ولي الأمر يضع ملصق عمل صالح لطفله: نجمة لكل عمل حتى ٣ يوميًا، وحد ١٠ أعمال يوميًا
  addDeed: (p, me) => {
    const kid = linkedKid_(me, p.kid_id), deed = String(p.deed || '');
    if (!Object.prototype.hasOwnProperty.call(DEEDS, deed)) throw new Error('العمل غير معروف');
    const note = String(p.note || '').trim().replace(/\s+/g, ' ').slice(0, 120), day = deedDay_(p);
    rate_('deed:' + me.user_id, 60, 86400);
    return withLock_(() => {
      const today = rows_('FamilyDeeds').filter(r => r.kid_id === kid.user_id && Number(r.day) === day);
      if (today.length >= DEED_DAY_MAX) throw new Error('وصلتم للحد اليومي للأعمال — ما شاء الله، كمّلوا بكرة');
      const got = today.reduce((n, r) => n + (Number(r.stars) || 0), 0), stars = got < DEED_STARS_DAY ? 1 : 0;
      const row = append_('FamilyDeeds', { deed_id: id_('D'), parent_id: me.user_id, kid_id: kid.user_id, deed, note, day, stars, at: now_() });
      if (stars) addPoints_(kid.user_id, stars, 'عمل صالح: ' + DEEDS[deed]);
      return { deed_id: row.deed_id, stars };
    });
  },

  // صاحب الملصق فقط، وخلال ٢٤ ساعة (تُسحب نجمته)
  deleteDeed: (p, me) => withLock_(() => {
    const r = rows_('FamilyDeeds').find(x => String(x.deed_id) === String(p.deed_id || '') && x.parent_id === me.user_id);
    if (!r) throw new Error('الملصق غير موجود');
    if (Date.now() - sinceMs_(r.at) > 864e5) throw new Error('لا يمكن الحذف بعد يوم');
    remove_('FamilyDeeds', 'deed_id', r.deed_id);
    if (Number(r.stars)) addPoints_(r.kid_id, -Number(r.stars), 'إلغاء عمل صالح');
    return true;
  }),

  parentDeeds: (p, me) => { const kid = linkedKid_(me, p.kid_id), from = dayOffset_(-34); return deedsOut_(rows_('FamilyDeeds').filter(r => r.kid_id === kid.user_id && Number(r.day) >= from), me); },
  kidDeeds: (p, me) => { const from = dayOffset_(-34); return deedsOut_(rows_('FamilyDeeds').filter(r => r.kid_id === me.user_id && Number(r.day) >= from), null); }
});


/* ============ تحديات المواسم للفصل ============ */
const SEASONS = ['ramadan', 'dhulhijja', 'other'], CH_MAX_ACTIVE = 3, CH_STARS = 5, CH_MAX_DAYS = 60, CH_DAY_MAX = 20;

Object.assign(POLICY, {
  challenges: { min: 'student' },
  saveChallenge: { min: 'teacher', write: 1, audit: 1 },
  endChallenge: { min: 'teacher', write: 1, audit: 1 },
  deleteChallenge: { min: 'teacher', write: 1, audit: 1 },
  challengeLog: { min: 'student', write: 1 }
});

function dayUtc_(n) { return Date.UTC(Math.floor(n / 1e4), Math.floor(n / 100) % 100 - 1, n % 100); }
function isoDay_(n) { const s = String(n); return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8); }
function chOpen_(c) { return truthy_(c.active) && Number(c.ends) >= dayOffset_(-1); }
function ownChallenge_(me, ch_id) {
  const c = rows_('Challenges').find(x => String(x.ch_id) === String(ch_id || ''));
  if (!c || (me.role === 'student' ? String(c.class_id) !== String(me.class_id) : !sameClass_(me, c.class_id))) throw new Error('التحدي غير موجود');
  return c;
}
function chTotals_(ch_id) {
  const per = {}; let total = 0;
  rows_('ChallengeLog').forEach(r => { if (String(r.ch_id) === String(ch_id)) { const n = Number(r.count) || 0; per[r.user_id] = (per[r.user_id] || 0) + n; total += n; } });
  return { per, total };
}

Object.assign(ACTIONS, {
  // الفعّالة أولًا ثم المنتهية خلال ٣٠ يومًا، مع تقدّم الفصل ومساهمة الطفل
  challenges: (p, me) => {
    // «اليوم» بتاريخ جهاز الطفل (±١ يوم عن الخادم) حتى لا يختلف العداد بعد منتصف الليل المحلي
    let today = dayOffset_(0);
    if (p.date) { try { const d = dayNum_(p.date); if (d <= dayOffset_(1) && d >= dayOffset_(-1)) today = d; } catch (e) { /* اليوم حسب الخادم */ } }
    const cid = me.role === 'student' ? me.class_id : cls_(me, p), old = dayOffset_(-30);
    const logs = rows_('ChallengeLog');
    return rows_('Challenges').filter(c => String(c.class_id) === String(cid) && (chOpen_(c) || Number(c.ends) >= old))
      .sort((a, b) => (chOpen_(a) ? 0 : 1) - (chOpen_(b) ? 0 : 1) || Number(b.starts) - Number(a.starts)).slice(0, 10).map(c => {
        const mine = logs.filter(r => String(r.ch_id) === String(c.ch_id));
        const per = {}; let total = 0; mine.forEach(r => { const n = Number(r.count) || 0; per[r.user_id] = (per[r.user_id] || 0) + n; total += n; });
        const t = mine.find(r => r.user_id === me.user_id && Number(r.day) === today);
        return { ch_id: String(c.ch_id), title: String(c.title), season: String(c.season), unit: String(c.unit), goal: Number(c.goal), starts: isoDay_(Number(c.starts)), ends: isoDay_(Number(c.ends)),
          active: chOpen_(c), open: truthy_(c.active) && today >= Number(c.starts) && today <= Number(c.ends), total, kids: Object.keys(per).filter(k => per[k] > 0).length, mine_total: per[me.user_id] || 0, mine_today: t ? Number(t.count) || 0 : 0 };
      });
  },

  saveChallenge: (p, me) => {
    const cid = cls_(me, p);
    const title = String(p.title || '').trim().replace(/\s+/g, ' ').slice(0, 60), unit = String(p.unit || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    if (title.length < 3) throw new Error('اكتبي عنوان التحدي');
    if (!unit) throw new Error('اكتبي وحدة العدّ (مثل: صفحة، صدقة)');
    const season = SEASONS.indexOf(String(p.season)) >= 0 ? String(p.season) : 'other';
    const goal = Math.floor(Number(p.goal));
    if (!(goal >= 10 && goal <= 100000)) throw new Error('الهدف من ١٠ إلى ١٠٠٠٠٠');
    const starts = dayNum_(p.starts), ends = dayNum_(p.ends);
    if (ends < starts || (dayUtc_(ends) - dayUtc_(starts)) / 864e5 > CH_MAX_DAYS) throw new Error('مدة التحدي من يوم إلى ٦٠ يومًا');
    if (ends < dayOffset_(0)) throw new Error('تاريخ النهاية فات');
    rate_('chs:' + me.user_id, 60, 3600);
    return withLock_(() => {
      if (p.ch_id) {
        const c = ownChallenge_(me, p.ch_id);
        update_('Challenges', 'ch_id', c.ch_id, { title, season, unit, goal, starts, ends });
        return { ch_id: String(c.ch_id) };
      }
      if (rows_('Challenges').filter(c => String(c.class_id) === String(cid) && chOpen_(c)).length >= CH_MAX_ACTIVE) throw new Error('للفصل ٣ تحديات فعّالة — أنهي واحدًا أولًا');
      const row = append_('Challenges', { ch_id: id_('CH'), class_id: cid, title, season, unit, goal, starts, ends, active: true, created_by: me.user_id, created_at: now_() });
      return { ch_id: row.ch_id };
    });
  },

  endChallenge: (p, me) => withLock_(() => { const c = ownChallenge_(me, p.ch_id); update_('Challenges', 'ch_id', c.ch_id, { active: false }); return true; }),

  deleteChallenge: (p, me) => withLock_(() => {
    const c = ownChallenge_(me, p.ch_id);
    // سجل المساهمات يبقى (يُقرأ دائمًا بمعرّف التحدي)، فلا حذف صف صف تحت القفل
    remove_('Challenges', 'ch_id', c.ch_id);
    return true;
  }),

  // الطفل يسجّل مساهمته في يوم (تعديل في نفس اليوم)؛ لما الفصل يبلغ الهدف: ٥ نجوم لكل من ساهم، مرة واحدة
  challengeLog: (p, me) => {
    if (me.role !== 'student') throw new Error('للأطفال فقط');
    const count = Math.floor(Number(p.count));
    if (!(count >= 0 && count <= CH_DAY_MAX)) throw new Error('العدد من ٠ إلى ٢٠');
    const day = dayNum_(p.date);
    if (day > dayOffset_(1) || day < dayOffset_(-1)) throw new Error('لا يمكن تسجيل هذا اليوم');
    rate_('chl:' + me.user_id, 60, 3600);
    return withLock_(() => {
      const c = ownChallenge_(me, p.ch_id);
      if (!truthy_(c.active)) throw new Error('انتهى التحدي');
      if (day < Number(c.starts) || day > Number(c.ends)) throw new Error('التحدي لم يبدأ أو انتهى');
      const key = c.ch_id + ':' + me.user_id + ':' + day, r = rows_('ChallengeLog').find(x => String(x.key) === key);
      const was = r ? Number(r.count) || 0 : 0;
      if (r) update_('ChallengeLog', 'key', key, { count, at: now_() });
      else append_('ChallengeLog', { key, ch_id: c.ch_id, user_id: me.user_id, day, count, at: now_() });
      const t = chTotals_(c.ch_id);
      let stars = 0;
      // النجوم لحظة بلوغ الهدف فقط، لمن ساهم حتى تلك اللحظة (لا تُكسب بتسجيل ١ بعد اكتماله)
      if (t.total >= Number(c.goal) && t.total - count + was < Number(c.goal)) Object.keys(t.per).filter(u => t.per[u] > 0).forEach(u => {
        if (awardOnce_('chg:' + c.ch_id + ':' + u, u, 'challenge', String(c.title), CH_STARS, 'تحدي الفصل: ' + c.title, me.user_id) && u === me.user_id) stars = CH_STARS;
      });
      return { total: t.total, goal: Number(c.goal), mine_today: count, stars };
    });
  }
});


/* ============ الشهادات ============ */
// مراحل الرحلة: ٥ مراحل × ٥ أنبياء بالترتيب؛ تكتمل المرحلة بحضور محاضرة منشورة واحدة على الأقل لكل نبي فيها
const JOURNEY_STAGES = [
  ['المرحلة الأولى: من آدم إلى صالح عليهم السلام', ['adam', 'idris', 'noah', 'hud', 'salih']],
  ['المرحلة الثانية: من إبراهيم إلى يعقوب عليهم السلام', ['ibrahim', 'lut', 'ismail', 'ishaq', 'yaqub']],
  ['المرحلة الثالثة: من يوسف إلى هارون عليهم السلام', ['yusuf', 'ayyub', 'shuayb', 'musa', 'harun']],
  ['المرحلة الرابعة: من ذي الكفل إلى اليسع عليهم السلام', ['dhulkifl', 'dawud', 'sulayman', 'ilyas', 'alyasa']],
  ['المرحلة الخامسة: من يونس عليه السلام إلى محمد ﷺ', ['yunus', 'zakariya', 'yahya', 'isa', 'muhammad']]
];
Object.assign(POLICY, { certificates: { min: 'student', parent: 1 } });

// آخر حضور للطفل لكل نبي (محاضرات منشورة في فصله)
function journeySeen_(kid) {
  const lectures = {}; rows_('Lectures').forEach(l => { if (String(l.class_id) === String(kid.class_id) && l.status === 'published' && l.prophet_id) lectures[l.lecture_id] = String(l.prophet_id); });
  const seen = {}; rows_('Attendance').forEach(a => {
    const pid = a.user_id === kid.user_id && lectures[a.lecture_id];
    if (pid && (!seen[pid] || sinceMs_(a.at) > sinceMs_(seen[pid]))) seen[pid] = a.at;
  });
  return seen;
}
// بعد حضور جديد: مرحلة كانت ناقصة واكتملت دلوقتي ← إشعار بشهادتها
function stageNotice_(kid, before) {
  try {
    const now = journeySeen_(kid);
    JOURNEY_STAGES.forEach((st, i) => {
      if (st[1].every(pid => now[pid]) && !st[1].every(pid => before[pid])) certNotice_(kid, 'stage:' + i, 'ما شاء الله! أتممت ' + st[0] + ' 🚀 وطلعت لك شهادة');
    });
  } catch (e) { console.error(e); }
}
function certCode_(kid_id, key) { return sign_('cert|' + kid_id + '|' + key).replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase(); }

Object.assign(ACTIONS, {
  certificates: (p, me) => {
    const kid = gardenKid_(me, p);
    const items = rows_('StarLog').filter(r => r.user_id === kid.user_id && r.kind === 'surah').map(r => {
      const title = String(r.ref), juz = /جزء/.test(title);
      return { id: certCode_(kid.user_id, String(r.key)), kind: juz ? 'juz' : 'surah', title, at: String(r.at) };
    });
    const seen = journeySeen_(kid);
    JOURNEY_STAGES.forEach((st, i) => {
      if (!st[1].every(pid => seen[pid])) return;
      const last = st[1].map(pid => seen[pid]).sort((a, b) => sinceMs_(b) - sinceMs_(a))[0];
      items.push({ id: certCode_(kid.user_id, 'stage:' + i), kind: 'stage', title: st[0], at: last instanceof Date ? last.toISOString() : String(last) });
    });
    const cls = rows_('Classes').find(c => c.class_id === kid.class_id);
    const t = cls && rows_('Users').find(u => u.user_id === cls.teacher_id);
    return { kid: { name: String(kid.name), gender: genderOf_(kid), class_name: cls ? String(cls.name) : '' }, teacher: t ? teacherTitle_(t) : '',
      items: items.sort((a, b) => sinceMs_(b.at) - sinceMs_(a.at)) };
  }
});


/* ============ رحلة التعلّم ============ */
// تقدّم كل يوزر في الجولة الإرشادية، وتجربة تسجيل صوتي على البوت لا تُنشئ محاضرة ولا تُحفظ
const TOUR_ID = /^[a-z0-9_-]{1,24}$/;
function tourClean_(p) {
  const ids = (a) => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string' && TOUR_ID.test(x)).slice(0, 40);
  return { done: ids(p.done), skipped: ids(p.skipped), current: typeof p.current === 'string' && TOUR_ID.test(p.current) ? p.current : '', hidden: !!p.hidden, welcomed: !!p.welcomed, updated_at: Math.max(0, Math.min(Number(p.updated_at) || 0, 9e15)) };
}
Object.assign(POLICY, {
  tourGet: { min: 'student', parent: 1 },
  tourSave: { min: 'student', parent: 1, write: 1 },
  tourTg: { min: 'teacher', write: 1 }
});
Object.assign(ACTIONS, {
  tourGet: (p, me) => {
    const r = rows_('TourProgress').find(x => x.user_id === me.user_id);
    let progress = null;
    try { progress = r && r.data ? tourClean_(JSON.parse(r.data)) : null; } catch (e) { progress = null; }
    return { progress };
  },
  tourSave: (p, me) => {
    if (!p.progress || typeof p.progress !== 'object') throw new Error('بيانات غير صحيحة');
    rate_('tour:' + me.user_id, 120, 3600);
    const data = JSON.stringify(tourClean_(p.progress)).slice(0, 4000);
    return withLock_(() => {
      if (!update_('TourProgress', 'user_id', me.user_id, { data, updated_at: now_() })) append_('TourProgress', { user_id: me.user_id, data, updated_at: now_() });
      return { ok: true };
    });
  },
  tourTg: (p, me) => {
    const cache = CacheService.getScriptCache();
    rate_('tourtg:' + me.user_id, 200, 3600);
    if (p.start === true) { cache.put('tourtg:' + me.user_id, '1', 1800); cache.remove('tourtgdone:' + me.user_id); }
    if (p.stop === true) cache.remove('tourtg:' + me.user_id);
    const u = rows_('Users').find(x => x.user_id === me.user_id);
    return { linked: !!(u && u.telegram_id), practice: !!cache.get('tourtgdone:' + me.user_id) };
  }
});
// يُستدعى من onTelegram_: true لو التسجيل كان تجربة رحلة التعلّم واتعامل معه
function tourBotPractice_(chat, t, m, st) {
  // التجربة فقط والبوت فاضي (مش بعد «محاضرة جديدة» ولا في نص رفع حقيقي)
  if (!audioOf_(m) || st.state !== 'idle') return false;
  const cache = CacheService.getScriptCache();
  if (!cache.get('tourtg:' + t.user_id)) return false;
  cache.remove('tourtg:' + t.user_id);
  cache.put('tourtgdone:' + t.user_id, '1', 1800);
  setState_(chat, 'idle', {});
  say_(chat, 'تمام! ✅ ده كان تسجيل تجريبي من رحلة التعلّم، ومش هيتحفظ.\nفي الحقيقة كان هيترفع على المنصة وتختاري النبي والصور، ويوصل للمراجعة.', menuKb_(t));
  return true;
}


/* ============ تسجيل المحاضرات من السيرفر ============
 * مسجّل صغير على سيرفر المحاضرات بيدخل كل محاضرة جارية باسم «🎙️ التسجيل» ويسجل صوتها كله (المعلمة والأطفال)،
 * فالتسجيل ما يعتمدش على جهاز المعلمة (الآيفون كان ممكن يطلّع التسجيل صامت).
 * بعد انتهاء المحاضرة يرفع الملف (m4a) لدرايف مباشرة ويتحول لمحاضرة «مسودة» زي تسجيل المعلمة بالظبط.
 * التوقيع: HMAC-SHA256(JITSI_SECRET, action:ts:live_id) بالـ hex — السر نفسه ما يتبعتش، والطلب صالح ٥ دقائق بس. */
function recAuth_(action, p) {
  const secret = String(prop_('JITSI_SECRET') || ''), ts = Math.floor(Number(p.ts) || 0), now = Math.floor(Date.now() / 1000);
  if (secret.length < 32 || !liveCfg_() || Math.abs(now - ts) > 300) throw new Error('غير مصرح');
  const sig = Utilities.computeHmacSha256Signature(action + ':' + ts + ':' + String(p.live_id || ''), secret)
    .map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
  const got = String(p.sig || '');
  let diff = got.length ^ sig.length;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ got.charCodeAt(i % Math.max(1, got.length));
  if (diff) throw new Error('غير مصرح');
  rate_('rec:' + action, 1200, 3600); // المسجّل بيسأل كل ٦ ثواني وقت المحاضرة (عشان الإيقاف المؤقت يتنفذ بسرعة) = ٦٠٠ في الساعة بالكتير
}
function recLive_(p) {
  const s = rows_('LiveSessions').find(x => x.live_id === String(p.live_id || ''));
  if (!s) throw new Error('المحاضرة غير موجودة');
  return s;
}
const REC_ID = { id: 'rec', name: '🎙️ التسجيل' };

Object.assign(ACTIONS, {
  // المحاضرات الجارية الآن (لكل الفصول) + توكن دخول للمسجّل (مشارك عادي من غير صلاحيات)
  recRooms: (p) => {
    recAuth_('recRooms', p);
    // بس المحاضرات اللي التسجيل فيها شغال أو متوقف مؤقتًا (paused = المسجّل يفضل جوه ويوقف التسجيل)
    return { domain: liveCfg_(), rooms: rows_('LiveSessions').filter(s => s.status === 'live' && ['on', 'paused'].indexOf(recState_(s)) >= 0)
      .map(s => ({ live_id: s.live_id, room: s.room, title: s.title, started_at: s.started_at, paused: recState_(s) === 'paused', jwt: jitsiJwt_(s.room, { role: 'student' }, REC_ID) })) };
  },
  // المسجّل شغال (المعلمة تشوف «التسجيل شغال من السيرفر»)
  recBeat: (p) => {
    recAuth_('recBeat', p);
    const s = recLive_(p);
    const rec = s.status === 'live' && ['on', 'paused'].indexOf(recState_(s)) >= 0;
    if (rec) update_('LiveSessions', 'live_id', s.live_id, { rec_at: now_() });
    return { live: rec, paused: recState_(s) === 'paused' }; // live=false: المسجّل يقفل التسجيل ويرفعه
  },
  // رابط رفع مباشر لدرايف (فولدر التسجيلات) بعد انتهاء المحاضرة
  recUpload: (p) => {
    recAuth_('recUpload', p);
    const s = recLive_(p);
    if (s.lecture_id) return { done: true, lecture_id: s.lecture_id };
    const name = (String(s.title).slice(0, 80) + ' ' + String(s.started_at).slice(0, 10)).replace(/[\\/:*?"<>|]/g, ' ') + '.m4a';
    const res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
      method: 'post', contentType: 'application/json; charset=UTF-8', payload: JSON.stringify({ name, parents: [prop_('FOLDER_audio')] }),
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': 'audio/mp4' }, muteHttpExceptions: true
    });
    if (res.getResponseCode() >= 300) throw new Error('تعذر بدء الرفع');
    return { uploadUrl: res.getHeaders()['Location'] || res.getHeaders()['location'] };
  },
  // المسجّل بيبلّغ بمرحلته أو بالمشكلة (دخل / بيرفع / فشل الرفع / مفيش صوت) عشان المعلمة والمطوّر يشوفوا حالة التسجيل
  recNote: (p) => {
    recAuth_('recNote', p);
    const s = recLive_(p), note = String(p.note || '').replace(/[\r\n]+/g, ' ').slice(0, 200);
    if (!/^(joined|uploading|fail|noaudio)/.test(note)) throw new Error('غير صالح');
    update_('LiveSessions', 'live_id', s.live_id, { rec_note: note + ' @' + now_() });
    return true;
  },
  // الملف اترفع: يبقى محاضرة «مسودة» باسم المعلمة اللي بدأت المحاضرة (بعد ما المحاضرة تنتهي بس)
  recDone: (p) => {
    recAuth_('recDone', p);
    const s = recLive_(p);
    if (s.status !== 'ended' && recState_(s) !== 'done') throw new Error('المحاضرة لم تنتهِ بعد');
    if (s.lecture_id) return { lecture_id: s.lecture_id };
    return { lecture_id: liveLecture_(s, { user_id: s.started_by }, p.file_id, p.duration_sec) };
  }
});

/* ============ مصادر النجوم (لوحة المعلمة والأدمن والمطوّر) ============
 * كل نجمة متسجلة في Points بسببها (reason)، فبنصنّف السبب لمصدر واضح ونجمّع لكل طفل في الفصل. */
const STAR_CATS = [
  { id: 'prayer', label: 'تحفيز الصلاة', re: /^تحفيز على الصلاة/ },
  { id: 'games', label: 'الألعاب', re: /^لعبة/ },
  { id: 'live', label: 'المحاضرات المباشرة', re: /محاضرة مباشرة/ },
  { id: 'lectures', label: 'سماع المحاضرات', re: /^حضور محاضرة/ },
  { id: 'quizzes', label: 'الاختبارات', re: /اختبار/ },
  { id: 'homework', label: 'الواجبات', re: /واجب|اعتماد/ },
  { id: 'azkar', label: 'الأذكار', re: /^أذكار/ },
  { id: 'duas', label: 'الأدعية', re: /^أدعية/ },
  { id: 'hadith', label: 'الأحاديث', re: /حديث/ },
  { id: 'quran', label: 'القرآن (حفظ وتلاوة)', re: /سورة|إتمام|جزء/ },
  { id: 'challenges', label: 'التحديات', re: /^تحدي/ },
  { id: 'deeds', label: 'الأعمال الصالحة', re: /عمل صالح/ }
];
function starCat_(reason) { const r = String(reason || ''); const c = STAR_CATS.find(x => x.re.test(r)); return c ? c.id : 'other'; }

Object.assign(POLICY, { starsReport: { min: 'teacher' } });
Object.assign(ACTIONS, {
  // ملخص الفصل: لكل طفل مجموع نجومه من كل مصدر، ومجموع الفصل، وآخر النجوم. ومع user_id: سجل الطفل كامل
  starsReport: (p, me) => {
    const c = cls_(me, p), klass = rows_('Classes').find(x => x.class_id === c);
    const kids = rows_('Users').filter(u => u.class_id === c && u.role === 'student' && !inactive_(u));
    const ids = {}; kids.forEach(k => { ids[k.user_id] = k; });
    const rows = rows_('Points').filter(r => ids[r.user_id]);
    const cats = STAR_CATS.map(x => ({ id: x.id, label: x.label })).concat([{ id: 'other', label: 'أخرى' }]);
    if (p.user_id) {
      const kid = ids[String(p.user_id)];
      if (!kid) throw new Error('الطفل غير موجود');
      return { kid: { user_id: kid.user_id, name: kid.name, avatar: kid.avatar }, cats,
        log: rows.filter(r => r.user_id === kid.user_id).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 300)
          .map(r => ({ points: Number(r.points) || 0, reason: String(r.reason || ''), cat: starCat_(r.reason), at: r.at })) };
    }
    const totals = {}, per = {};
    rows.forEach(r => {
      const cat = starCat_(r.reason), n = Number(r.points) || 0;
      totals[cat] = (totals[cat] || 0) + n;
      const k = per[r.user_id] || (per[r.user_id] = { total: 0, by: {} });
      k.total += n; k.by[cat] = (k.by[cat] || 0) + n;
    });
    return { class_id: c, class_name: klass ? String(klass.name || '') : '', cats, totals,
      kids: kids.map(k => ({ user_id: k.user_id, name: k.name, avatar: k.avatar, total: (per[k.user_id] || {}).total || 0, by: (per[k.user_id] || {}).by || {} }))
        .sort((a, b) => b.total - a.total),
      recent: rows.slice(-30).reverse().map(r => ({ name: ids[r.user_id].name, avatar: ids[r.user_id].avatar, points: Number(r.points) || 0, reason: String(r.reason || ''), cat: starCat_(r.reason), at: r.at })) };
  }
});


/* ============ رسائل المنتهى + الإعلانات + الرد على الاقتراحات ============
 * المطوّر يبعت للكل أو لدور أو لفصل أو لشخص، والأدمن لفصلها بس. نوعين:
 *  - رسالة (kind=msg): تظهر سحابة تحت أيقونة الرسائل وتفضل في «رسائلي» (شات في الاتجاهين).
 *  - إعلان (kind=ann): يظهر على الشاشة كلها أول ما يدخل (تخطي بعد skip ثواني)، ويفضل في «لوحة الإعلانات» لحد ends_at.
 * الاتنين ممكن يكون فيهم لينك (يوتيوب/درايف/صورة تتعرض جوه المنصة)، ورسالة صوتية، وموعد إرسال (starts_at).
 * الإعلان كمان ممكن يكون فيه تصويت (poll) وزرار «ابدأ» لمكان في المنصة (cta)، ويتثبّت فوق.
 * الأزرار زي {الاسم} و{النجوم} بتتبدل بقيم كل مستخدم وقت ما يفتح الرسالة. */
Object.assign(POLICY, {
  sendMessage: { min: 'admin', write: 1, audit: 1 }, sentMessages: { min: 'admin' }, msgPreview: { min: 'admin' },
  msgRemind: { min: 'admin', write: 1 }, msgDelete: { min: 'admin', write: 1, audit: 1 }, annSet: { min: 'admin', write: 1, audit: 1 },
  annReshow: { min: 'admin', write: 1, audit: 1 },
  inbox: { min: 'student', parent: 1 }, msgRead: { min: 'student', write: 1, parent: 1 }, annBoard: { min: 'student', parent: 1 },
  msgReact: { min: 'student', write: 1, parent: 1 }, msgVote: { min: 'student', write: 1, parent: 1 },
  suggestReply: { min: 'admin', write: 1, audit: 1 }, mySuggestions: { min: 'student' },
  msgSend: { min: 'student', write: 1, parent: 1 }, convos: { min: 'admin' }, convo: { min: 'admin' },
  bulletinSet: { min: 'superadmin', write: 1, audit: 1 }, bulletinGet: { min: 'superadmin' }
});
const MSG_AUD = ['all', 'student', 'teacher', 'parent', 'class', 'user'];
const MSG_REACTS = ['jzk', 'insha', 'hamd', 'mashallah', 'heart'];
const ANN_SKIP = [0, 3, 5, 10];
const ANN_CTA = ['quran', 'azkar', 'prayer', 'journey', 'games', 'names', 'tasks', 'duas', 'hadith', 'lectures', 'stories'];
const MSG_VOICE_MAX = 2.5 * 1024 * 1024, MSG_VOICE_SEC = 120;
// الرسالة دي للمستخدم ده؟ (المعلمات = teacher و admin)
function msgFor_(m, u) {
  const a = String(m.audience);
  if (a === 'user') return String(m.user_id) === String(u.user_id);
  if (a === 'all') return u.role !== 'superadmin';
  if (a === 'student') return u.role === 'student';
  if (a === 'teacher') return u.role === 'teacher' || u.role === 'admin';
  if (a === 'parent') return u.role === 'parent';
  if (a === 'class') return u.role === 'student' && String(u.class_id) === String(m.class_id);
  return false;
}
// بدأت؟ (الرسايل المجدولة ما تظهرش قبل ميعادها) وخلصت؟ (الإعلان بمدة)
function msgStarted_(m, now) { return !Number(m.starts_at) || Number(m.starts_at) <= (now || Date.now()); }
function annActive_(m, now) { now = now || Date.now(); return m.kind === 'ann' && msgStarted_(m, now) && (!Number(m.ends_at) || Number(m.ends_at) > now); }
// اليوم بتوقيت الرياض yyyymmdd (المنصة في السعودية، مفيش توقيت صيفي)
function ksaDay_(offset) { const d = new Date(Date.now() + 3 * 3600e3 + (offset || 0) * 864e5); return Number(d.toISOString().slice(0, 10).replace(/-/g, '')); }

/* ----- الأزرار ({الاسم}، {النجوم}…): بتتحسب لكل مستخدم وقت ما يفتح، والجداول بتتقري مرة واحدة في الطلب ----- */
const MSG_VAR_RE = /\{(الاسم|النجوم|نجوم_الأسبوع|الترتيب|الفصل|المعلمة|صلوات_اليوم|أيام_المواظبة)\}/g;
function msgCtx_() {
  const c = {};
  return {
    users: () => c.users || (c.users = rows_('Users')),
    classes: () => c.classes || (c.classes = rows_('Classes')),
    pts: () => {
      if (c.pts) return c.pts;
      const wk = Date.now() - 7 * 864e5, m = {};
      rows_('Points').forEach(r => { const o = m[r.user_id] || (m[r.user_id] = { t: 0, w: 0 }); const n = Number(r.points) || 0; o.t += n; if (new Date(r.at).getTime() >= wk) o.w += n; });
      return (c.pts = m);
    }
  };
}
function prayerStreak_(user_id) {
  const all = userPrayers_(user_id);
  const full = (d) => (all[String(d)] || []).length >= 5;
  let i = full(ksaDay_(0)) ? 0 : -1, n = 0;
  while (n < 400 && full(ksaDay_(i))) { n++; i--; }
  return n;
}
function msgText_(body, u, ctx) {
  const s = String(body);
  if (s.indexOf('{') < 0) return s;
  ctx = ctx || msgCtx_();
  const kid = u.role === 'student', staff = u.role === 'teacher' || u.role === 'admin';
  const first = String(u.name || '').trim().split(/\s+/)[0] || '';
  return s.replace(MSG_VAR_RE, (_, k) => {
    if (k === 'الاسم') return staff ? 'أ. ' + first : first;
    if (!kid) return '';
    if (k === 'النجوم') return arNum_((ctx.pts()[u.user_id] || {}).t || 0);
    if (k === 'نجوم_الأسبوع') return arNum_((ctx.pts()[u.user_id] || {}).w || 0);
    if (k === 'الترتيب') {
      const p = ctx.pts(), mine = (p[u.user_id] || {}).t || 0;
      const kids = ctx.users().filter(x => x.role === 'student' && !inactive_(x) && String(x.class_id) === String(u.class_id));
      return arNum_(1 + kids.filter(x => ((p[x.user_id] || {}).t || 0) > mine).length);
    }
    const cls = ctx.classes().find(c => String(c.class_id) === String(u.class_id));
    if (k === 'الفصل') return cls ? String(cls.name) : '';
    if (k === 'المعلمة') { const t = cls && ctx.users().find(x => x.user_id === cls.teacher_id); return t ? teacherTitle_(t) : ''; }
    if (k === 'صلوات_اليوم') return arNum_((userPrayers_(u.user_id)[String(ksaDay_(0))] || []).length);
    if (k === 'أيام_المواظبة') return arNum_(prayerStreak_(u.user_id));
    return '';
  });
}
// نص الإشعار (واحد للكل): الأزرار بتتشال
function pushText_(s) { return String(s).replace(MSG_VAR_RE, '').replace(/\s+/g, ' ').trim().slice(0, 90); }

// رقم بيتغير مع أي رسالة جديدة: الأجهزة بتسأل كل دقيقة، ولو الرقم ما اتغيرش السيرفر يرد «مفيش جديد» من غير ما يفتح الجداول.
// الرسايل المجدولة: MSG_NEXT = أقرب ميعاد بداية/نهاية، ولما يعدّي الرقم بيتغير فالأجهزة تجيب الجديد
function msgVer_() {
  const c = CacheService.getScriptCache();
  const nx = Number(prop_('MSG_NEXT') || 0);
  if (nx && Date.now() >= nx) { annRemind_(); bumpMsgVer_(); const e = msgNextEdge_(); if (e) props_().setProperty('MSG_NEXT', String(e)); else props_().deleteProperty('MSG_NEXT'); }
  let v = c.get('msgver'); if (!v) { v = String(Date.now()); c.put('msgver', v, 21600); } return v;
}
// تذكير قبل الإعلان/التصويت المجدول بيوم: في جرس اللي عمله والمطوّر، وإشعار على الموبايل (لو اتعمل قبل ميعاده بيوم على الأقل)
function annRemAt_(m) { const t = Number(m.starts_at) || 0; return m.kind === 'ann' && t && sinceMs_(m.at) <= t - 864e5 ? t - 864e5 : 0; }
function annRemind_() {
  try {
    const now = Date.now(), done = JSON.parse(prop_('ANN_REM') || '[]');
    const due = rows_('Messages').filter(m => { const r = annRemAt_(m); return r && r <= now && Number(m.starts_at) > now && done.indexOf(m.msg_id) < 0; });
    if (!due.length) return;
    props_().setProperty('ANN_REM', JSON.stringify(done.concat(due.map(m => m.msg_id)).slice(-200)));
    const devs = rows_('Users').filter(u => !inactive_(u) && u.role === 'superadmin').map(u => u.user_id);
    due.forEach(m => {
      const to = devs.concat(m.by).filter((x, i, l) => x && l.indexOf(x) === i), text = 'بكرا هيطلع ' + (String(m.poll || '') ? 'التصويت' : 'الإعلان') + ' «' + String(m.title).slice(0, 60) + '» — راجعه لو محتاج تعديل';
      withLock_(() => to.forEach(uid => append_('StaffNotices', { sn_id: id_('SN'), user_id: uid, kind: 'rem', actor_id: '', class_id: '', text, url: '/teacher/send-message/', ref: m.msg_id, at: now_(), read: false })));
      to.forEach(snBump_);
      pushUsers_(to, { kind: 'review', title: '⏰ ' + text.slice(0, 70), body: 'اضغط وراجع الإعلانات المجدولة', url: '/teacher/send-message/' });
    });
  } catch (e) { console.error(e); }
}
function bumpMsgVer_() { CacheService.getScriptCache().put('msgver', String(Date.now()) + Math.floor(Math.random() * 1000), 21600); }
function msgNextEdge_() {
  const now = Date.now(); let nx = 0;
  rows_('Messages').forEach(m => [Number(m.starts_at), Number(m.ends_at), annRemAt_(m)].forEach(t => { if (t > now && (!nx || t < nx)) nx = t; }));
  return nx;
}
function msgWake_(t) { t = Number(t) || 0; if (!t || t <= Date.now()) return; const cur = Number(prop_('MSG_NEXT') || 0); if (!cur || t < cur) props_().setProperty('MSG_NEXT', String(t)); }

function pushUsers_(ids, item) {
  try {
    const set = {}; ids.forEach(i => { set[i] = 1; });
    const subs = rows_('PushSubs').filter(x => set[x.user_id]);
    if (!subs.length) return;
    subs.forEach(x => queuePush_(x.sub_id, item));
    sendPush_(subs);
  } catch (e) { console.error(e); }
}
// لينك: https بس، من غير مسافات ولا علامات HTML، و٥٠٠ حرف على الأكثر
function cleanLink_(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (s.length > 500 || !/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?(?:[/?#][^\s<>"'`\\]*)?$/.test(s)) throw new Error('اللينك لازم يبدأ بـ https:// ومن غير مسافات');
  return s;
}
// رسالة صوتية (Base64) من المطوّر/الأدمن: نوع صوت حقيقي، دقيقتين على الأكثر، والملف خاص (بيتسمع من المنصة بس)
function saveVoice_(v, me) {
  const mime = String(v.mime || '').toLowerCase().split(';')[0].trim();
  if (!Object.prototype.hasOwnProperty.call(REC_MIME, mime)) throw new Error('نوع التسجيل غير مدعوم');
  const data = String(v.data || '');
  if (data.length > Math.ceil(MSG_VOICE_MAX / 3) * 4 + 8 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(data)) throw new Error('التسجيل غير صالح أو أطول من دقيقتين');
  const dur = Math.round(Number(v.duration));
  if (!(dur >= 1 && dur <= MSG_VOICE_SEC)) throw new Error('الرسالة الصوتية دقيقتين على الأكثر');
  let bytes;
  try { bytes = Utilities.base64Decode(data.replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { throw new Error('التسجيل غير صالح'); }
  if (bytes.length < 800 || bytes.length > MSG_VOICE_MAX || !audioMagic_(bytes)) throw new Error('التسجيل غير صالح');
  rate_('voice:' + me.user_id, 30, 86400);
  const f = DriveApp.getFolderById(prop_('FOLDER_audio')).createFile(Utilities.newBlob(bytes, mime, 'voice-' + me.user_id + '-' + Date.now() + '.' + REC_MIME[mime]));
  return f.getId();
}
function pollOf_(m) { try { const p = JSON.parse(String(m.poll || '')); return p && Array.isArray(p.options) ? p : null; } catch (e) { return null; } }

function msgOut_(m, u, read, users, ctx, extra) {
  const mine = m.kind === 'user' && m.by === u.user_id, s = users && users[m.by];
  const o = { msg_id: m.msg_id, kind: m.kind, body: mine ? String(m.body) : msgText_(m.body, u, ctx), popup: !mine && truthy_(m.popup), at: m.at, ref: String(m.ref || ''),
    read: mine || !!read, mine, from: s ? teacherTitle_(s) : '', link: String(m.link || ''), audio: String(m.audio || ''), react: extra && extra.react ? extra.react : '' };
  if (m.kind === 'ann') {
    const poll = pollOf_(m);
    Object.assign(o, { title: msgText_(m.title, u, ctx), skip: Number(m.skip) || 0, pinned: truthy_(m.pinned), cta: String(m.cta || ''), ends_at: Number(m.ends_at) || 0, starts_at: Number(m.starts_at) || 0 });
    if (poll) {
      const voted = extra && extra.vote !== undefined ? extra.vote : -1;
      o.poll = { options: poll.options, mine: voted };
      // النتيجة: للي صوّت وللكادر
      if (voted >= 0 || (extra && extra.staff)) o.poll.counts = extra && extra.counts ? extra.counts : poll.options.map(() => 0);
    }
  }
  return o;
}
// شات المستخدم: الرسايل الجاية له (اللي بدأت) + اللي هو بعتها للمنتهى (من غير الإعلانات)
function threadOf_(u, all, now) { return all.filter(m => m.kind !== 'ann' && (m.kind === 'user' ? m.by === u.user_id : msgFor_(m, u) && m.by !== u.user_id && msgStarted_(m, now))); }
// مين من الكادر يشوف شات المستخدم ده: المطوّر الكل، والأدمن أطفال وكادر فصلها
function canSeeConvo_(me, u) { return me.role === 'superadmin' || (me.role === 'admin' && String(u.class_id) === String(me.class_id)); }
// رسالة/إعلان يقدر المستخدم يتفاعل معاه (وصله وبدأ)
function visibleMsg_(id, me) {
  const m = rows_('Messages').find(x => x.msg_id === String(id || ''));
  const u = rows_('Users').find(x => x.user_id === me.user_id) || me;
  if (!m || m.kind === 'user' || !msgStarted_(m) || !(msgFor_(m, u) || m.by === me.user_id || me.role === 'superadmin')) throw new Error('الرسالة غير موجودة');
  return m;
}
// الإعلانات اللي تخص المستخدم (أو كلها للمطوّر) بنتايج التصويت والتفاعل
function annsFor_(u, all, ctx, opts) {
  const now = Date.now(), sa = u.role === 'superadmin';
  const list = all.filter(m => annActive_(m, now) && (sa || (msgFor_(m, u) && m.by !== u.user_id) || (opts && opts.own && m.by === u.user_id)));
  if (!list.length) return [];
  const ids = {}; list.forEach(m => { ids[m.msg_id] = 1; });
  const read = {}, votes = {}, counts = {}, reacts = {};
  rows_('MsgReads').forEach(r => { if (r.user_id === u.user_id && ids[r.msg_id]) read[r.msg_id] = 1; });
  rows_('MsgVotes').forEach(v => { if (!ids[v.msg_id]) return; const c = counts[v.msg_id] || (counts[v.msg_id] = []); c[Number(v.choice)] = (c[Number(v.choice)] || 0) + 1; if (v.user_id === u.user_id) votes[v.msg_id] = Number(v.choice); });
  rows_('MsgReacts').forEach(r => { if (r.user_id === u.user_id && ids[r.msg_id]) reacts[r.msg_id] = String(r.react); });
  const users = {}; ctx.users().forEach(x => { users[x.user_id] = x; });
  const staff = RANK[u.role] >= RANK.admin;
  return list.map(m => {
    const poll = pollOf_(m), c = counts[m.msg_id] || [];
    // الكادر ما يتفرضش عليه إعلانه ولا إعلانات غيره (بيشوفها في اللوحة بس)
    const o = msgOut_(m, u, read[m.msg_id] || sa || m.by === u.user_id, users, ctx, { react: reacts[m.msg_id], vote: votes[m.msg_id], staff, counts: poll ? poll.options.map((_, i) => c[i] || 0) : null });
    o.own = m.by === u.user_id || sa;
    return o;
  }).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.at).localeCompare(String(a.at)));
}

/* ----- نشرة الجمعة: إعلان تلقائي لكل فصل صباح الجمعة (أبطال نجوم الأسبوع + الكهف والصلاة على النبي ﷺ) ----- */
const FRI_BODY = 'أبطال نجوم الأسبوع في {الفصل}:\n%TOP%\n\nالنهارده يوم الجمعة 🌙 متنساش سورة الكهف، والإكثار من الصلاة على النبي ﷺ.\nقال رسول الله ﷺ: «من قرأ سورة الكهف في يوم الجمعة أضاء له من النور ما بين الجمعتين» (رواه الحاكم والبيهقي، وصححه الألباني في صحيح الجامع ٦٤٧٠).';
function fridayBulletin_() {
  const k = new Date(Date.now() + 3 * 3600e3);
  if (k.getUTCDay() !== 5 || k.getUTCHours() < 6 || prop_('FRI_BULLETIN') === '0') return false;
  const day = ksaDay_(0), c = CacheService.getScriptCache();
  if (c.get('fri:' + day) || prop_('FRI_DONE') === String(day)) return false;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(0)) return false; // حد تاني بيعملها دلوقتي
  try {
    const ref = 'fri:' + day;
    if (rows_('Messages').some(m => m.ref === ref)) { props_().setProperty('FRI_DONE', String(day)); c.put('fri:' + day, '1', 86400); return false; }
    const users = rows_('Users').filter(u => !inactive_(u)), wk = Date.now() - 7 * 864e5, w = {};
    // نجوم تحفيز الصلاة ما تدخلش في الترتيب العلني (الصلاة مش مسابقة قدام الفصل)
    rows_('Points').forEach(r => { if (new Date(r.at).getTime() >= wk && !/^تحفيز على الصلاة/.test(String(r.reason))) w[r.user_id] = (w[r.user_id] || 0) + (Number(r.points) || 0); });
    // لحد السبت ٦ المغرب بتوقيت الرياض
    const ends = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1, 18) - 3 * 3600e3;
    let made = false;
    rows_('Classes').forEach(cl => {
      const kids = users.filter(u => u.role === 'student' && String(u.class_id) === String(cl.class_id));
      if (!kids.length) return;
      const top = kids.filter(u => (w[u.user_id] || 0) > 0).sort((a, b) => w[b.user_id] - w[a.user_id]).slice(0, 3);
      const medals = ['🥇', '🥈', '🥉'];
      const lines = top.length ? top.map((u, i) => medals[i] + ' ' + String(u.name).split(/\s+/)[0] + ' (' + arNum_(w[u.user_id]) + ' نجمة)').join('\n') : 'لسه السباق مفتوح… مين هيبقى بطل الأسبوع الجاي؟ 🌟';
      append_('Messages', { msg_id: id_('M'), kind: 'ann', audience: 'class', class_id: cl.class_id, user_id: '', body: FRI_BODY.replace('%TOP%', lines), popup: true, by: 'system', at: now_(), ref,
        title: 'النهارده الجمعة يا {الاسم}… خير يوم طلعت عليه الشمس 🌙', link: '', skip: 5, starts_at: '', ends_at: ends, pinned: true, poll: '', cta: 'quran', audio: '', pushed: '' });
      made = true;
    });
    if (made) { bumpMsgVer_(); msgWake_(ends); }
    props_().setProperty('FRI_DONE', String(day)); c.put('fri:' + day, '1', 86400);
    return made;
  } finally { lock.releaseLock(); }
}

Object.assign(ACTIONS, {
  // إرسال رسالة أو إعلان: audience = all|student|teacher|parent (المطوّر بس) أو class أو user
  sendMessage: (p, me) => {
    const kind = p.kind === 'ann' ? 'ann' : 'msg';
    const body = String(p.body || '').trim().slice(0, 1500);
    const title = kind === 'ann' ? String(p.title || '').trim().replace(/\s+/g, ' ').slice(0, 80) : '';
    const link = cleanLink_(p.link);
    if (kind === 'ann' && !title) throw new Error('اكتب عنوان الإعلان');
    const aud = String(p.audience || '');
    if (MSG_AUD.indexOf(aud) < 0) throw new Error('اختار مين تبعت له');
    const users = rows_('Users').filter(u => !inactive_(u));
    let class_id = '', user_id = '';
    if (aud === 'class') class_id = cls_(me, p);
    if (aud === 'user') {
      const u = users.find(x => x.user_id === String(p.user_id || ''));
      if (!u) throw new Error('المستخدم غير موجود');
      if (me.role !== 'superadmin' && String(u.class_id) !== String(me.class_id)) throw new Error('ليس لديك صلاحية');
      user_id = u.user_id;
    }
    // الأدمن: لفصلها أو لطفل/شخص في فصلها بس
    if (me.role !== 'superadmin' && ['class', 'user'].indexOf(aud) < 0) throw new Error('ليس لديك صلاحية');
    if (me.role !== 'superadmin' && aud === 'class' && String(class_id) !== String(me.class_id)) throw new Error('ليس لديك صلاحية');
    if (aud === 'class' && !class_id) throw new Error('اختار الفصل');
    // الموعد والمدة (ملّي ثانية): بداية لحد ٩٠ يوم قدام، ونهاية الإعلان لحد سنة
    const now = Date.now();
    let starts = Math.floor(Number(p.starts_at) || 0);
    if (starts && starts <= now + 60e3) starts = 0;
    if (starts > now + 90 * 864e5) throw new Error('الموعد بعيد أوي (٩٠ يوم على الأكثر)');
    const ends = kind === 'ann' ? Math.floor(Number(p.ends_at) || 0) : 0;
    if (ends && (ends <= Math.max(now, starts) + 60e3 || ends > now + 366 * 864e5)) throw new Error('ميعاد انتهاء الإعلان مش صحيح');
    let poll = '';
    if (kind === 'ann' && Array.isArray(p.poll) && p.poll.length) {
      const opts = p.poll.map(o => String(o || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean);
      if (opts.length < 2 || opts.length > 4) throw new Error('التصويت من ٢ لـ ٤ اختيارات');
      poll = JSON.stringify({ options: opts });
    }
    const cq = String(p.cta || ''), cta = kind !== 'ann' ? '' : ANN_CTA.indexOf(cq) >= 0 ? cq : /^story:SE[0-9a-f]{8}$/.test(cq) && rows_('StoryEpisodes').some(e => 'story:' + e.ep_id === cq) ? cq : '';
    const skip = kind === 'ann' ? (ANN_SKIP.indexOf(Number(p.skip)) >= 0 ? Number(p.skip) : 5) : 0;
    if (!STORY_ANN_INTERNAL) rate_('msg:' + me.user_id, 30, 3600);
    const hasVoice = !!(p.voice && p.voice.data);
    if (!body && !hasVoice && !(kind === 'ann' && (link || poll))) throw new Error(kind === 'ann' ? 'اكتب نص الإعلان أو حط لينك' : 'اكتب الرسالة أو سجّل رسالة صوتية');
    const audio = hasVoice ? saveVoice_(p.voice, me) : '';
    const push = p.push !== false;
    let m;
    try {
      m = append_('Messages', { msg_id: id_('M'), kind, audience: aud, class_id, user_id, body, popup: p.popup !== false, by: me.user_id, at: now_(), ref: '',
        title, link, skip, starts_at: starts || '', ends_at: ends || '', pinned: kind === 'ann' && p.pinned === true, poll, cta, audio, pushed: starts && push ? 'wait' : '' });
    } catch (e) { if (audio) { try { DriveApp.getFileById(audio).setTrashed(true); } catch (x) {} } throw e; }
    bumpMsgVer_(); msgWake_(starts); msgWake_(ends); msgWake_(annRemAt_(m));
    const to = users.filter(u => msgFor_(m, u) && u.user_id !== me.user_id);
    if (push && starts) pushWakeAt_(Math.ceil(starts / 1000));
    if (push && !starts && to.length) pushUsers_(to.map(u => u.user_id), msgPushItem_(m, me.user_id));
    return { msg_id: m.msg_id, sent: to.length, scheduled: !!starts };
  },

  // معاينة الرسالة عند طفل حقيقي (أو أول طفل في الفصل) قبل الإرسال
  msgPreview: (p, me) => {
    const users = rows_('Users').filter(u => !inactive_(u));
    let u = p.user_id ? users.find(x => x.user_id === String(p.user_id)) : null;
    if (u && me.role !== 'superadmin' && String(u.class_id) !== String(me.class_id)) u = null;
    if (!u) { const c = me.role === 'superadmin' ? (p.class_id ? cls_(me, p) : '') : String(me.class_id || ''); u = users.find(x => x.role === 'student' && (!c || String(x.class_id) === String(c))); }
    if (!u) return { name: '', body: String(p.body || ''), title: String(p.title || '') };
    const ctx = msgCtx_();
    return { name: String(u.name), body: msgText_(String(p.body || '').slice(0, 1500), u, ctx), title: msgText_(String(p.title || '').slice(0, 80), u, ctx) };
  },

  // الرسائل والإعلانات اللي بعتها (المطوّر يشوف الكل، والأدمن بتاعتها): كام واحد شافها، والتفاعل، ونتيجة التصويت
  sentMessages: (p, me) => {
    const users = rows_('Users').filter(u => !inactive_(u)), reads = rows_('MsgReads'), votes = rows_('MsgVotes'), reacts = rows_('MsgReacts'), classes = rows_('Classes');
    const named = {}; rows_('Users').forEach(u => { named[u.user_id] = u; });
    return rows_('Messages').filter(m => (m.kind === 'msg' || m.kind === 'ann') && (me.role === 'superadmin' || m.by === me.user_id)).slice(-60).reverse().map(m => {
      const to = users.filter(u => msgFor_(m, u) && u.user_id !== m.by);
      const toSet = {}; to.forEach(u => { toSet[u.user_id] = 1; });
      const seen = reads.filter(r => r.msg_id === m.msg_id && toSet[r.user_id]).length;
      const cls = m.class_id ? classes.find(c => c.class_id === m.class_id) : null, one = m.user_id ? users.find(u => u.user_id === m.user_id) : null;
      const rc = {}; reacts.forEach(r => { if (r.msg_id === m.msg_id) rc[r.react] = (rc[r.react] || 0) + 1; });
      const poll = pollOf_(m), pc = poll ? poll.options.map(() => 0) : null;
      if (pc) votes.forEach(v => { if (v.msg_id === m.msg_id && pc[Number(v.choice)] !== undefined) pc[Number(v.choice)]++; });
      return { msg_id: m.msg_id, kind: m.kind, title: String(m.title || ''), body: m.body, link: String(m.link || ''), audio: String(m.audio || ''), audience: m.audience,
        target: cls ? cls.name : one ? one.name : '', at: m.at, total: to.length, seen, reacts: rc, poll: poll ? { options: poll.options, counts: pc } : null,
        starts_at: Number(m.starts_at) || 0, ends_at: Number(m.ends_at) || 0, pinned: truthy_(m.pinned), cta: String(m.cta || ''),
        scheduled: !msgStarted_(m), active: m.kind === 'ann' ? annActive_(m) : true, auto: m.by === 'system', by: named[m.by] ? teacherTitle_(named[m.by]) : 'المنتهى' };
    });
  },

  // رسايلي + الإعلانات: الأحدث الأول، وغير المقروء عليه علامة
  inbox: (p, me) => {
    try { fridayBulletin_(); } catch (e) { console.error(e); }
    const ver = msgVer_();
    if (p.since && String(p.since) === ver) return { same: true, ver };
    const ctx = msgCtx_();
    const u = ctx.users().find(x => x.user_id === me.user_id) || { user_id: me.user_id, role: me.role, class_id: me.class_id, name: '' };
    const all = rows_('Messages'), now = Date.now();
    const thread = threadOf_(u, all, now).slice(-150);
    const ids = {}; thread.forEach(m => { ids[m.msg_id] = 1; });
    const read = {}, reacts = {};
    rows_('MsgReads').forEach(r => { if (r.user_id === me.user_id) read[r.msg_id] = 1; });
    rows_('MsgReacts').forEach(r => { if (r.user_id === me.user_id && ids[r.msg_id]) reacts[r.msg_id] = String(r.react); });
    const users = {}; ctx.users().forEach(x => { users[x.user_id] = x; });
    const list = thread.reverse().map(m => msgOut_(m, u, read[m.msg_id], users, ctx, { react: reacts[m.msg_id] }));
    const anns = annsFor_(u, all, ctx);
    return { unread: list.filter(m => !m.read).length, messages: list, anns, annUnread: anns.filter(a => !a.read).length, ver };
  },

  // لوحة الإعلانات: الشغالة دلوقتي (والمطوّر يشوف كلها، والأدمن كمان اللي بعتتها)
  annBoard: (p, me) => {
    const ctx = msgCtx_();
    const u = ctx.users().find(x => x.user_id === me.user_id) || { user_id: me.user_id, role: me.role, class_id: me.class_id, name: '' };
    return annsFor_(u, rows_('Messages'), ctx, { own: RANK[me.role] >= RANK.admin });
  },

  // يعرض الإعلان تاني للكل (كأنه جديد): بنمسح مين شافه، فيظهر على الشاشة مرة واحدة تانية لكل حساب
  annReshow: (p, me) => {
    const m = rows_('Messages').find(x => x.msg_id === String(p.msg_id || ''));
    if (!m || m.kind !== 'ann' || (me.role !== 'superadmin' && m.by !== me.user_id)) throw new Error('الإعلان غير موجود');
    if (!annActive_(m, Date.now())) throw new Error('الإعلان خلص أو لسه ما بدأش');
    rate_('ars:' + me.user_id, 20, 3600);
    let n = 0;
    withLock_(() => {
      const sh = ss_().getSheetByName('MsgReads'); if (!sh) return;
      const v = sh.getDataRange().getValues(), mi = v[0].indexOf('msg_id');
      for (let i = v.length - 1; i >= 1; i--) if (String(v[i][mi]) === m.msg_id) { sh.deleteRow(i + 1); n++; }
    });
    bumpMsgVer_();
    if (p.push === true) { const users = rows_('Users').filter(u => !inactive_(u) && msgFor_(m, u) && u.user_id !== me.user_id); if (users.length) pushUsers_(users.map(u => u.user_id), msgPushItem_(m, me.user_id)); }
    return { reset: n };
  },

  msgRead: (p, me) => {
    let ids = (Array.isArray(p.ids) ? p.ids : []).map(String).filter(i => /^[A-Za-z0-9_-]{1,40}$/.test(i)).slice(0, 50);
    if (!ids.length) return true;
    rate_('mr:' + me.user_id, 120, 3600);
    const u = rows_('Users').find(x => x.user_id === me.user_id) || me, want = {};
    ids.forEach(i => { want[i] = 1; });
    const ok = {};
    rows_('Messages').forEach(m => { if (want[m.msg_id] && m.kind !== 'user' && msgStarted_(m) && msgFor_(m, u)) ok[m.msg_id] = 1; });
    ids = ids.filter(i => ok[i]);
    if (!ids.length) return true;
    return withLock_(() => {
      const have = {}; rows_('MsgReads').forEach(r => { if (r.user_id === me.user_id) have[r.msg_id] = 1; });
      ids.filter(i => !have[i]).forEach(i => append_('MsgReads', { key: me.user_id + ':' + i, user_id: me.user_id, msg_id: i, at: now_() }));
      return true;
    });
  },

  // رد سريع (جزاكم الله خيرًا، إن شاء الله، الحمد لله، ما شاء الله، ❤️) — واحد لكل رسالة، ويتغير أو يتشال
  msgReact: (p, me) => {
    const react = String(p.react || '');
    if (react && MSG_REACTS.indexOf(react) < 0) throw new Error('رد غير معروف');
    const m = visibleMsg_(p.msg_id, me);
    if (m.by === me.user_id) throw new Error('الرسالة دي بتاعتك');
    rate_('react:' + me.user_id, 120, 3600);
    return withLock_(() => {
      const key = me.user_id + ':' + m.msg_id, old = rows_('MsgReacts').find(r => r.key === key);
      if (!react) { if (old) remove_('MsgReacts', 'key', key); }
      else if (old) update_('MsgReacts', 'key', key, { react, at: now_() });
      else append_('MsgReacts', { key, user_id: me.user_id, msg_id: m.msg_id, react, at: now_() });
      return { react };
    });
  },

  // التصويت في إعلان: صوت واحد لكل شخص (ما يتغيرش)
  msgVote: (p, me) => {
    const m = visibleMsg_(p.msg_id, me), poll = pollOf_(m), choice = Math.floor(Number(p.choice));
    if (!poll || !annActive_(m)) throw new Error('التصويت خلص');
    if (m.by === me.user_id || me.role === 'superadmin') throw new Error('التصويت للي وصلهم الإعلان بس');
    if (!(choice >= 0 && choice < poll.options.length)) throw new Error('اختار من الاختيارات');
    rate_('vote:' + me.user_id, 60, 3600);
    return withLock_(() => {
      const key = me.user_id + ':' + m.msg_id;
      if (rows_('MsgVotes').some(v => v.key === key)) throw new Error('صوتك اتسجل قبل كده');
      append_('MsgVotes', { key, user_id: me.user_id, msg_id: m.msg_id, choice, at: now_() });
      const counts = poll.options.map(() => 0);
      rows_('MsgVotes').forEach(v => { if (v.msg_id === m.msg_id && counts[Number(v.choice)] !== undefined) counts[Number(v.choice)]++; });
      return { choice, counts };
    });
  },

  // تذكير اللي لسه ما شافوش الرسالة/الإعلان (إشعار على الموبايل) — مرة كل ساعة للرسالة
  msgRemind: (p, me) => {
    const m = ownMsg_(p.msg_id, me);
    if (!msgStarted_(m)) throw new Error('الرسالة لسه ما اتبعتتش');
    rate_('remind:' + m.msg_id, 1, 3600);
    const seen = {}; rows_('MsgReads').forEach(r => { if (r.msg_id === m.msg_id) seen[r.user_id] = 1; });
    const to = rows_('Users').filter(u => !inactive_(u) && msgFor_(m, u) && u.user_id !== m.by && !seen[u.user_id]).map(u => u.user_id);
    if (to.length) pushUsers_(to, msgPushItem_(m, m.by, true));
    return { reminded: to.length };
  },

  // مسح رسالة أو إعلان (صاحبها أو المطوّر)
  msgDelete: (p, me) => withLock_(() => {
    const m = ownMsg_(p.msg_id, me);
    remove_('Messages', 'msg_id', m.msg_id);
    if (m.audio) { try { DriveApp.getFileById(String(m.audio)).setTrashed(true); } catch (e) { console.error(e); } }
    ['MsgVotes', 'MsgReacts'].forEach(sh => rows_(sh).filter(r => r.msg_id === m.msg_id).forEach(r => remove_(sh, 'key', r.key)));
    bumpMsgVer_();
    return true;
  }),

  // تثبيت الإعلان فوق، أو إنهاؤه دلوقتي
  annSet: (p, me) => withLock_(() => {
    const m = ownMsg_(p.msg_id, me);
    if (m.kind !== 'ann') throw new Error('ده مش إعلان');
    const patch = {};
    if (p.pinned !== undefined) patch.pinned = p.pinned === true;
    if (p.end === true) patch.ends_at = Date.now();
    update_('Messages', 'msg_id', m.msg_id, patch);
    bumpMsgVer_();
    return true;
  }),

  // نشرة الجمعة التلقائية: تشغيل/إيقاف (المطوّر)
  bulletinSet: (p) => { props_().setProperty('FRI_BULLETIN', p.on === false ? '0' : '1'); return { on: p.on !== false }; },
  bulletinGet: () => ({ on: prop_('FRI_BULLETIN') !== '0' }),

  // الرد على اقتراح: يتحفظ تحت الاقتراح، ويوصل لصاحبه رسالة خاصة (سحابة + إشعار)
  suggestReply: (p, me) => {
    const text = String(p.text || '').trim().slice(0, 1000);
    if (!text) throw new Error('اكتب الرد');
    const sg = classSuggestions_(me).find(x => x.id === String(p.id || ''));
    if (!sg) throw new Error('الاقتراح غير موجود');
    update_('Suggestions', 'id', sg.id, { reply: text, reply_by: me.user_id, reply_at: now_(), status: 'تم الرد' });
    bumpMsgVer_();
    append_('Messages', { msg_id: id_('M'), kind: 'reply', audience: 'user', class_id: '', user_id: sg.from_user, body: text, popup: true, by: me.user_id, at: now_(), ref: String(sg.text).slice(0, 140) });
    pushUsers_([sg.from_user], { kind: 'msg', title: teacherTitle_(rows_('Users').find(x => x.user_id === me.user_id) || { name: 'المنتهى' }) + ' رد على اقتراحك 💌', body: pushText_(text), url: '/' });
    return true;
  },

  // المستخدم يبعت رسالة للمنتهى (أو يرد على رسالة/رد) من «رسائلي»
  msgSend: (p, me) => {
    const body = String(p.body || '').trim().slice(0, 1000);
    if (!body) throw new Error('اكتب رسالتك');
    rate_('ms:' + me.user_id, 40, 3600);
    bumpMsgVer_();
    const m = append_('Messages', { msg_id: id_('M'), kind: 'user', audience: 'staff', class_id: me.class_id || '', user_id: '', body, popup: false, by: me.user_id, at: now_(), ref: '' });
    // إشعار للمطوّر (مرة كل ٥ دقايق مهما كترت الرسايل)
    try {
      const c = CacheService.getScriptCache();
      if (!c.get('msn')) { c.put('msn', '1', 300); const u = rows_('Users').find(x => x.user_id === me.user_id) || {}; pushUsers_(rows_('Users').filter(x => x.role === 'superadmin' && !inactive_(x)).map(x => x.user_id), { kind: 'msg', title: 'رسالة جديدة من ' + String(u.name || ''), body: pushText_(body), url: '/teacher/chats/' }); }
    } catch (e) { console.error(e); }
    return { msg_id: m.msg_id, at: m.at };
  },

  // المحادثات (للمطوّر والأدمن): كل مستخدم بعت رسالة، وآخر رسالة، وكام رسالة جديدة منه
  convos: (p, me) => {
    const ver = msgVer_();
    if (p.since && String(p.since) === ver) return { same: true, ver };
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const read = {}; rows_('MsgReads').forEach(r => { if (r.user_id === me.user_id) read[r.msg_id] = 1; });
    const by = {};
    rows_('Messages').forEach(m => {
      if (m.kind === 'ann' || (m.kind !== 'user' && !msgStarted_(m))) return;
      const uid = m.kind === 'user' ? m.by : m.audience === 'user' ? m.user_id : '';
      const u = users[uid];
      if (!u || !canSeeConvo_(me, u)) return;
      const c = by[uid] || (by[uid] = { user_id: uid, name: u.name, avatar: u.avatar, role: u.role, last: '', at: '', unread: 0, theirs: 0 });
      c.last = String(m.body || (m.audio ? '🎙️ رسالة صوتية' : '')).slice(0, 80); c.at = m.at;
      if (m.kind === 'user') { c.theirs++; if (!read[m.msg_id]) c.unread++; }
    });
    const list = Object.keys(by).map(k => by[k]).filter(c => c.theirs).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return { unread: list.reduce((n, c) => n + c.unread, 0), convos: list, ver };
  },

  // شات مستخدم واحد (للمطوّر والأدمن): رسايله والرسايل الخاصة اللي اتبعتت له، ويتعلّم مقروء
  convo: (p, me) => {
    const u = rows_('Users').find(x => x.user_id === String(p.user_id || ''));
    if (!u || !canSeeConvo_(me, u)) throw new Error('المحادثة غير موجودة');
    const users = {}; rows_('Users').forEach(x => { users[x.user_id] = x; });
    const list = rows_('Messages').filter(m => (m.kind === 'user' && m.by === u.user_id) || (m.kind !== 'ann' && m.audience === 'user' && m.user_id === u.user_id && msgStarted_(m))).slice(-150);
    const unread = list.filter(m => m.kind === 'user').map(m => m.msg_id);
    if (unread.length) withLock_(() => {
      const have = {}; rows_('MsgReads').forEach(r => { if (r.user_id === me.user_id) have[r.msg_id] = 1; });
      unread.filter(i => !have[i]).forEach(i => append_('MsgReads', { key: me.user_id + ':' + i, user_id: me.user_id, msg_id: i, at: now_() }));
    });
    const reacts = {}; rows_('MsgReacts').forEach(r => { if (r.user_id === u.user_id) reacts[r.msg_id] = String(r.react); });
    const ctx = msgCtx_();
    return { user: { user_id: u.user_id, name: u.name, avatar: u.avatar, role: u.role }, messages: list.map(m => ({ msg_id: m.msg_id, kind: m.kind, body: m.kind === 'user' ? String(m.body) : msgText_(m.body, u, ctx), at: m.at, ref: String(m.ref || ''), from_user: m.kind === 'user', by: users[m.by] ? teacherTitle_(users[m.by]) : '', link: String(m.link || ''), audio: String(m.audio || ''), react: reacts[m.msg_id] || '' })) };
  },

  // اقتراحاتي (للطفل والمعلمة): اقتراحاته وردود المنتهى عليها
  mySuggestions: (p, me) => {
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    return rows_('Suggestions').filter(x => x.from_user === me.user_id).slice(-30).reverse()
      .map(x => ({ id: x.id, text: x.text, at: x.at, reply: String(x.reply || ''), reply_at: x.reply_at || '', reply_by: users[x.reply_by] ? teacherTitle_(users[x.reply_by]) : '' }));
  }
});
// رسالة يملكها المستخدم (أو المطوّر لأي رسالة)
function ownMsg_(id, me) {
  const m = rows_('Messages').find(x => x.msg_id === String(id || ''));
  if (!m || (m.kind !== 'msg' && m.kind !== 'ann') || (me.role !== 'superadmin' && m.by !== me.user_id)) throw new Error('الرسالة غير موجودة');
  return m;
}
function msgPushItem_(m, by, remind) {
  const s = rows_('Users').find(x => x.user_id === by), who = s ? teacherTitle_(s) : 'المنتهى';
  const title = (remind ? 'تذكير: ' : '') + (m.kind === 'ann' ? '📢 ' + pushText_(m.title) : 'رسالة من ' + who + ' 💌');
  return { kind: 'msg', title, body: pushText_(m.body || (m.audio ? '🎙️ رسالة صوتية' : m.link ? 'افتح الإعلان' : '')), url: '/' };
}
// إشعارات الرسايل المجدولة: المشغّل بيصحى في ميعادها ويبعتها
function pushWakeAt_(sec) {
  const cur = Number(prop_('PUSH_NEXT') || 0); if (!cur || sec < cur) props_().setProperty('PUSH_NEXT', String(sec));
  const mp = Number(prop_('MSG_PUSH_NEXT') || 0); if (!mp || sec < mp) props_().setProperty('MSG_PUSH_NEXT', String(sec));
}
function schedPush_(nowSec) {
  const nx = Number(prop_('MSG_PUSH_NEXT') || 0);
  if (!nx || nowSec < nx) return nx;
  const users = rows_('Users').filter(u => !inactive_(u));
  let next = 0;
  rows_('Messages').forEach(m => {
    if (m.pushed !== 'wait') return;
    const t = Math.ceil(Number(m.starts_at) / 1000);
    if (t > nowSec) { if (!next || t < next) next = t; return; }
    update_('Messages', 'msg_id', m.msg_id, { pushed: 'done' });
    const to = users.filter(u => msgFor_(m, u) && u.user_id !== m.by).map(u => u.user_id);
    if (to.length) pushUsers_(to, msgPushItem_(m, m.by));
  });
  if (next) props_().setProperty('MSG_PUSH_NEXT', String(next)); else props_().deleteProperty('MSG_PUSH_NEXT');
  return next;
}

/* ============ صلاة الأطفال للمعلمات + نجوم التحفيز ============
 * المعلمة تشوف أطفال فصلها بس، والأدمن والمطوّر يختاروا الفصل. اللي اتعلّم بس بيظهر (مفيش «فاتته»).
 * نجمة التحفيز للأدمن والمطوّر: مرة في اليوم لكل طفل، ومعاها رسالة تشجيع باسم اللي ادّاها. */
const PRAYER_STARS = 2;
const PRAYER_CHEER = {
  m: 'ما شاء الله يا {الاسم}! 🌟 فرحت إنك محافظ على صلاتك. الصلاة نور، وأحب الأعمال لربنا الصلاة في وقتها. كمّل يا بطل، ربنا يتقبّل منك. ودي نجمتين هدية صغيرة مننا 🎁، والأجر الكبير عند ربنا.',
  f: 'ما شاء الله يا {الاسم}! 🌟 فرحت إنك محافظة على صلاتك. الصلاة نور، وأحب الأعمال لربنا الصلاة في وقتها. كمّلي يا قمورة، ربنا يتقبّل منكِ. ودي نجمتين هدية صغيرة مننا 🎁، والأجر الكبير عند ربنا.'
};
Object.assign(POLICY, { kidsPrayers: { min: 'teacher' }, prayerStar: { min: 'admin', write: 1, audit: 1 } });
Object.assign(ACTIONS, {
  // جدول صلاة أطفال الفصل في مدى أيام (حتى ٣١ يوم): { kids: [{ user_id, name, avatar, gender, days: { 'yyyy-mm-dd': [...] }, starred }] }
  kidsPrayers: (p, me) => {
    const c = cls_(me, p);
    if (!c) throw new Error('اختاري الفصل أولًا');
    const from = dayNum_(p.from), to = dayNum_(p.to);
    const utc = (n) => Date.UTC(Math.floor(n / 1e4), Math.floor(n / 100) % 100 - 1, n % 100);
    if (to < from || (utc(to) - utc(from)) / 864e5 > 31) throw new Error('المدى كبير');
    const kids = rows_('Users').filter(u => u.role === 'student' && !inactive_(u) && String(u.class_id) === String(c));
    const ids = {}; kids.forEach(k => { ids[k.user_id] = { user_id: k.user_id, name: k.name, avatar: k.avatar, gender: genderOf_(k), days: {}, starred: false }; });
    rows_('PrayerLog').forEach(r => {
      const k = ids[r.user_id], d = Number(r.day);
      if (!k || d < from || d > to) return;
      const ps = String(r.prayers || '').split(',').filter(x => PRAYERS.indexOf(x) >= 0);
      if (ps.length) { const s = String(d); k.days[s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8)] = ps; }
    });
    const today = ksaDay_(0);
    rows_('StarLog').forEach(r => { if (r.kind === 'prayer' && ids[r.user_id] && String(r.ref) === String(today)) ids[r.user_id].starred = true; });
    const cl = rows_('Classes').find(x => String(x.class_id) === String(c));
    return { kids: kids.map(k => ids[k.user_id]).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar')), today: String(today), class_name: cl ? String(cl.name) : '' };
  },

  // نجمة تحفيز على الصلاة لطفل أو أكتر (من نفس الفصل): مرة في اليوم لكل طفل، ورسالة تشجيع لكل واحد
  prayerStar: (p, me) => {
    const c = cls_(me, p);
    const ids = (Array.isArray(p.user_ids) ? p.user_ids : []).map(String).slice(0, 200);
    if (!ids.length) throw new Error('اختاري طفل واحد على الأقل');
    rate_('pstar:' + me.user_id, 400, 86400);
    const kids = rows_('Users').filter(u => ids.indexOf(u.user_id) >= 0 && u.role === 'student' && !inactive_(u) && String(u.class_id) === String(c));
    if (!kids.length) throw new Error('الطفل غير موجود');
    const day = ksaDay_(0), done = [];
    withLock_(() => {
      const have = {}; rows_('StarLog').forEach(r => { have[String(r.key)] = 1; });
      kids.forEach(k => {
        const key = 'ps:' + k.user_id + ':' + day;
        if (have[key]) return;
        append_('StarLog', { key, user_id: k.user_id, kind: 'prayer', ref: String(day), stars: PRAYER_STARS, at: now_(), by: me.user_id });
        addPoints_(k.user_id, PRAYER_STARS, 'تحفيز على الصلاة');
        append_('Messages', { msg_id: id_('M'), kind: 'msg', audience: 'user', class_id: '', user_id: k.user_id, body: PRAYER_CHEER[genderOf_(k)], popup: true, by: me.user_id, at: now_(), ref: '' });
        done.push(k.user_id);
      });
      if (done.length) bumpMsgVer_();
    });
    if (done.length) pushUsers_(done, { kind: 'msg', title: 'رسالة من ' + teacherTitle_(rows_('Users').find(x => x.user_id === me.user_id) || { name: 'المنتهى' }) + ' 💌', body: 'ما شاء الله! نجمة تحفيز على صلاتك 🌟', url: '/' });
    return { starred: done.length, already: kids.length - done.length };
  }
});

/* ============ تعلّم المنصة: فيديوهات الشرح ============
 * المطوّر بس بيضيف ويرتّب ويشوف التعليقات ويرد. كل فيديو بيتحدد يظهر لأنهي نوع حسابات، والقسم يظهر لو فيه فيديو للمستخدم، وكل واحد يشوف تعليقاته هو بس. */
const LEARN_AUD = ['student', 'parent', 'teacher', 'admin'];
Object.assign(POLICY, {
  learn: { min: 'student', parent: 1 }, learnThread: { min: 'student', parent: 1 }, learnComment: { min: 'student', parent: 1, write: 1 },
  learnAdmin: { min: 'superadmin' }, learnCheck: { min: 'superadmin' },
  learnSaveVideo: { min: 'superadmin', write: 1, audit: 1 }, learnDeleteVideo: { min: 'superadmin', write: 1, audit: 1 },
  learnSaveSection: { min: 'superadmin', write: 1, audit: 1 }, learnDeleteSection: { min: 'superadmin', write: 1, audit: 1 },
  learnSort: { min: 'superadmin', write: 1 }, learnOrder: { min: 'superadmin', write: 1, audit: 1 },
  learnInbox: { min: 'superadmin' }, learnReply: { min: 'superadmin', write: 1 }, learnDeleteComment: { min: 'superadmin', write: 1, audit: 1 }
});
// لينك يوتيوب أو ملف درايف ← { kind, ref, rkey }، وأي حاجة تانية مرفوضة برسالة واضحة
function learnLink_(url) {
  const s = String(url || '').trim().slice(0, 500);
  if (/^https?:\/\//.test(s)) { const y = youtubeId_(s); if (y) return { kind: 'youtube', ref: y, rkey: '' }; }
  if (/^https:\/\/drive\.google\.com\/(drive\/)?(u\/\d+\/)?(folders|drive)/.test(s)) throw new Error('ده لينك فولدر. افتح الفيديو نفسه في درايف وانسخ اللينك بتاعه');
  const m = s.match(/^https:\/\/drive\.google\.com\/(?:file\/(?:u\/\d+\/)?d\/|(?:open|uc)\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{10,100})/);
  if (!m) throw new Error('حط لينك فيديو من يوتيوب أو جوجل درايف');
  const k = s.match(/[?&]resourcekey=([A-Za-z0-9_-]{1,60})/);
  return { kind: 'drive', ref: m[1], rkey: k ? k[1] : '' };
}
function learnIds_(v) { return String(v || '').split(',').map(x => x.trim()).filter(Boolean); }
// الترتيب الخاص بنوع حساب (orders = {"student":[...]}): فوق الترتيب الأساسي، وأي فيديو مش متذكر فيه ييجي في الآخر
function learnOrders_(s) {
  let o = null; try { o = JSON.parse(String(s.orders || '')); } catch (e) { /* مفيش ترتيب خاص */ }
  const out = {}; LEARN_AUD.forEach(a => { if (o && Array.isArray(o[a]) && o[a].length) out[a] = o[a].map(String); });
  return out;
}
function learnApply_(base, own) { return own ? own.filter((x, i) => base.indexOf(x) >= 0 && own.indexOf(x) === i).concat(base.filter(x => own.indexOf(x) < 0)) : base; }
// ترتيب أقسام الفيديوهات لنوع حساب معين (الأساسي = عمود sort)
function learnSecOrders_() { return learnOrders_({ orders: prop_('LEARN_SEC_ORDER') }); }
function learnSections_() { return rows_('LearnSections').sort(bySort_); }
function learnSees_(v, me) { return truthy_(v.visible) && (me.role === 'superadmin' || learnIds_(v.audience).indexOf(me.role) >= 0); }
function learnVideoOut_(v) { return { video_id: v.video_id, title: String(v.title), description: String(v.description || ''), kind: v.kind, ref: String(v.ref), rkey: String(v.rkey || ''), created_at: v.created_at }; }
// الفيديوهات اللي المستخدم يقدر يشوفها (ظاهرة، وموجهة لنوع حسابه، وفي قسم ظاهر)
function learnVisible_(me) {
  const vids = {}; rows_('LearnVideos').forEach(v => { if (learnSees_(v, me)) vids[v.video_id] = v; });
  const all = {}; learnSections_().forEach(s => { all[s.section_id] = s; });
  const sections = learnApply_(learnSections_().map(s => String(s.section_id)), learnSecOrders_()[me.role]).map(i => all[i]).filter(s => truthy_(s.visible))
    .map(s => ({ section_id: s.section_id, title: String(s.title), hint: String(s.hint || ''), videos: learnApply_(learnIds_(s.videos), learnOrders_(s)[me.role]).filter(i => vids[i]) })).filter(s => s.videos.length);
  const used = {}; sections.forEach(s => s.videos.forEach(i => { used[i] = 1; }));
  return { sections, videos: Object.keys(vids).filter(i => used[i]).map(i => vids[i]) };
}
function learnCommentsOut_(list, users) { return list.map(c => ({ comment_id: c.comment_id, body: String(c.body), at: c.at, mine: c.by === c.user_id, by: users[c.by] ? (c.by === c.user_id ? String(users[c.by].name) : teacherTitle_(users[c.by])) : 'المنتهى' })); }
function learnMarkSeen_(list) { if (list.length) withLock_(() => list.forEach(c => update_('LearnComments', 'comment_id', c.comment_id, { seen: true }))); }

Object.assign(ACTIONS, {
  learn: (p, me) => {
    const v = learnVisible_(me), unread = {};
    rows_('LearnComments').forEach(c => { if (c.user_id === me.user_id && c.by !== me.user_id && !truthy_(c.seen)) unread[c.video_id] = (unread[c.video_id] || 0) + 1; });
    return { sections: v.sections, videos: v.videos.map(x => Object.assign(learnVideoOut_(x), { unread: unread[x.video_id] || 0 })) };
  },

  // تعليقاتي أنا على الفيديو وردود المطوّر عليها. المطوّر بس يقدر يفتح محادثة حد تاني (user_id)
  learnThread: (p, me) => {
    const dev = me.role === 'superadmin', vid = String(p.video_id || ''), uid = dev ? String(p.user_id || '') : me.user_id;
    if (!dev && !learnVisible_(me).videos.some(v => v.video_id === vid)) throw new Error('الفيديو غير موجود');
    const list = rows_('LearnComments').filter(c => c.video_id === vid && c.user_id === uid).slice(-100);
    if (!me.imp) learnMarkSeen_(list.filter(c => !truthy_(c.seen) && (dev ? c.by === uid : c.by !== uid)));
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    return learnCommentsOut_(list, users);
  },

  learnComment: (p, me) => {
    if (me.role === 'superadmin') throw new Error('الرد من «التعليقات» في إدارة الفيديوهات');
    const body = String(p.body || '').trim().slice(0, 500);
    if (!body) throw new Error('اكتب تعليقك');
    const v = learnVisible_(me).videos.find(x => x.video_id === String(p.video_id || ''));
    if (!v) throw new Error('الفيديو غير موجود');
    rate_('lc:' + me.user_id, 30, 3600);
    const c = withLock_(() => append_('LearnComments', { comment_id: id_('LC'), video_id: v.video_id, user_id: me.user_id, by: me.user_id, body, at: now_(), seen: false }));
    // إشعار للمطوّر (مرة كل ٥ دقايق مهما كترت التعليقات)
    try {
      const cache = CacheService.getScriptCache(), users = rows_('Users');
      if (!cache.get('lcn')) { cache.put('lcn', '1', 300); const u = users.find(x => x.user_id === me.user_id) || {}; pushUsers_(users.filter(x => x.role === 'superadmin' && !inactive_(x)).map(x => x.user_id), { kind: 'msg', title: 'تعليق جديد من ' + String(u.name || ''), body: pushText_('«' + v.title + '»: ' + body), url: '/teacher/learn-manage/?tab=comments' }); }
    } catch (e) { console.error(e); }
    return { comment_id: c.comment_id };
  },

  // ===== للمطوّر =====
  learnAdmin: () => {
    const secs = learnSections_(), unread = rows_('LearnComments').filter(c => c.by === c.user_id && !truthy_(c.seen)).length;
    return {
      unread, sectionOrders: learnSecOrders_(),
      sections: secs.map(s => ({ section_id: s.section_id, title: String(s.title), hint: String(s.hint || ''), visible: truthy_(s.visible), videos: learnIds_(s.videos), orders: learnOrders_(s) })),
      videos: rows_('LearnVideos').slice().reverse().map(v => Object.assign(learnVideoOut_(v), { audience: learnIds_(v.audience), visible: truthy_(v.visible), section_ids: secs.filter(s => learnIds_(s.videos).indexOf(v.video_id) >= 0).map(s => s.section_id) }))
    };
  },

  // فحص اللينك من غير حساب جوجل (زي المستخدم بالظبط): متاح للكل ولا لأ، واسم الفيديو
  learnCheck: (p, me) => {
    const l = learnLink_(p.url);
    rate_('lchk:' + me.user_id, 100, 3600);
    const out = Object.assign({ ok: null, title: '', note: '' }, l);
    try {
      if (l.kind === 'youtube') {
        const r = UrlFetchApp.fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + l.ref), { muteHttpExceptions: true }), code = r.getResponseCode();
        if (code === 200) { out.ok = true; out.title = String(JSON.parse(r.getContentText()).title || '').slice(0, 100); }
        else if ([400, 401, 403, 404].indexOf(code) >= 0) { out.ok = false; out.note = code === 401 || code === 403 ? 'الفيديو خاص أو ممنوع عرضه بره يوتيوب. خليه «غير مُدرج» واسمح بالتضمين' : 'الفيديو مش موجود على يوتيوب'; }
      } else {
        const key = prop_('DRIVE_API_KEY'), h = { Referer: siteOrigin_() + '/' };
        if (l.rkey) h['X-Goog-Drive-Resource-Keys'] = l.ref + '/' + l.rkey;
        if (key) {
          const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + l.ref + '?fields=name,mimeType&supportsAllDrives=true&key=' + encodeURIComponent(key), { headers: h, muteHttpExceptions: true }), code = r.getResponseCode();
          if (code === 200) {
            const f = JSON.parse(r.getContentText());
            out.ok = /^video\//.test(String(f.mimeType)); out.title = String(f.name || '').replace(/\.[a-z0-9]{2,4}$/i, '').slice(0, 100);
            if (!out.ok) out.note = 'الملف ده مش فيديو';
          } else if (code === 404) { out.ok = false; out.note = 'الفيديو مقفول. من درايف: مشاركة ← أي شخص لديه الرابط ← عارض'; }
        }
      }
    } catch (e) { console.error(e); }
    if (out.ok === null) out.note = 'ماقدرتش أتأكد إن الفيديو متاح للكل، راجع إعدادات المشاركة';
    return out;
  },

  learnSaveVideo: (p, me) => {
    const title = String(p.title || '').trim().replace(/\s+/g, ' ').slice(0, 100), description = String(p.description || '').trim().slice(0, 1000);
    if (!title) throw new Error('اكتب اسم الفيديو');
    const aud = LEARN_AUD.filter(a => Array.isArray(p.audience) && p.audience.indexOf(a) >= 0);
    if (!aud.length) throw new Error('اختار الفيديو يظهر لمين');
    const l = learnLink_(p.url), want = (Array.isArray(p.section_ids) ? p.section_ids : []).map(String);
    return withLock_(() => {
      const row = { title, description, kind: l.kind, ref: l.ref, rkey: l.rkey, audience: aud.join(','), visible: p.visible !== false };
      let id = String(p.video_id || '');
      if (id) { if (!rows_('LearnVideos').some(v => v.video_id === id)) throw new Error('الفيديو غير موجود'); update_('LearnVideos', 'video_id', id, row); }
      else { id = id_('LV'); append_('LearnVideos', Object.assign({ video_id: id, created_by: me.user_id, created_at: now_() }, row)); }
      // الأقسام: يتضاف في آخر القسم الجديد، ويتشال من اللي اتلغى، وترتيبه في الباقي زي ما هو
      learnSections_().forEach(s => {
        const ids = learnIds_(s.videos), has = ids.indexOf(id) >= 0, on = want.indexOf(String(s.section_id)) >= 0;
        if (has !== on) update_('LearnSections', 'section_id', s.section_id, { videos: (on ? ids.concat(id) : ids.filter(x => x !== id)).join(',') });
      });
      return { video_id: id };
    });
  },

  learnDeleteVideo: (p) => withLock_(() => {
    const id = String(p.video_id || '');
    if (!rows_('LearnVideos').some(v => v.video_id === id)) throw new Error('الفيديو غير موجود');
    learnSections_().forEach(s => { const ids = learnIds_(s.videos); if (ids.indexOf(id) >= 0) update_('LearnSections', 'section_id', s.section_id, { videos: ids.filter(x => x !== id).join(',') }); });
    rows_('LearnComments').filter(c => c.video_id === id).forEach(c => remove_('LearnComments', 'comment_id', c.comment_id));
    remove_('LearnVideos', 'video_id', id);
    return true;
  }),

  learnSaveSection: (p) => {
    const title = String(p.title || '').trim().replace(/\s+/g, ' ').slice(0, 60), hint = String(p.hint || '').trim().replace(/\s+/g, ' ').slice(0, 150);
    if (!title) throw new Error('اكتب اسم القسم');
    return withLock_(() => {
      const all = learnSections_(), row = { title, hint, visible: p.visible !== false };
      let id = String(p.section_id || '');
      if (id) { if (!all.some(s => s.section_id === id)) throw new Error('القسم غير موجود'); }
      else id = '';
      if (Array.isArray(p.videos)) {
        const have = {}; rows_('LearnVideos').forEach(v => { have[v.video_id] = 1; });
        row.videos = p.videos.map(String).filter((v, i, a) => have[v] && a.indexOf(v) === i).join(',');
      }
      if (id) update_('LearnSections', 'section_id', id, row);
      else { id = id_('LS'); append_('LearnSections', Object.assign({ section_id: id, videos: '', sort: all.reduce((m, s) => Math.max(m, Number(s.sort) || 0), 0) + 1, created_at: now_() }, row)); }
      return { section_id: id };
    });
  },

  // مسح القسم ما بيمسحش الفيديوهات (بتفضل في المكتبة)
  learnDeleteSection: (p) => withLock_(() => {
    const id = String(p.section_id || '');
    if (!rows_('LearnSections').some(s => s.section_id === id)) throw new Error('القسم غير موجود');
    remove_('LearnSections', 'section_id', id);
    return true;
  }),

  learnSort: (p) => withLock_(() => { reorder_('LearnSections', 'section_id', p.ids); return true; }),

  // section_id = '*' يعني ترتيب الأقسام نفسها. ترتيب الفيديوهات جوه الأقسام: role فاضي = الأساسي لكل الناس، أو نوع حساب = ترتيب خاص بيه (ids = null يرجّعه للأساسي)
  learnOrder: (p) => {
    const list = (Array.isArray(p.orders) ? p.orders : []).slice(0, 200);
    if (!list.length) throw new Error('مفيش ترتيب جديد');
    return withLock_(() => {
      const secs = {}; learnSections_().forEach(s => { secs[s.section_id] = { base: learnIds_(s.videos), own: learnOrders_(s) }; });
      const touched = {}, secOwn = learnSecOrders_(), secIds = Object.keys(secs);
      let secBase = null, secDirty = false;
      list.forEach(o => {
        const star = !!o && o.section_id === '*', s = star ? null : secs[String(o && o.section_id)], role = String((o && o.role) || '');
        if (!star && !s) throw new Error('القسم غير موجود');
        if (role && LEARN_AUD.indexOf(role) < 0) throw new Error('نوع حساب غير معروف');
        if (star) {
          const own = Array.isArray(o.ids) ? o.ids.map(String).filter((x, i, a) => secs[x] && a.indexOf(x) === i) : [];
          if (!role) { if (own.length) secBase = learnApply_(secIds, own); }
          else { secDirty = true; if (own.length) secOwn[role] = own; else delete secOwn[role]; }
          return;
        }
        const ids = Array.isArray(o.ids) ? o.ids.map(String).filter((x, i, a) => s.base.indexOf(x) >= 0 && a.indexOf(x) === i) : null;
        if (!role) { if (ids) s.base = learnApply_(s.base, ids); }
        else if (ids && ids.length) s.own[role] = ids; else delete s.own[role];
        touched[String(o.section_id)] = 1;
      });
      if (secBase) reorder_('LearnSections', 'section_id', secBase);
      if (secDirty) props_().setProperty('LEARN_SEC_ORDER', JSON.stringify(secOwn));
      Object.keys(touched).forEach(id => update_('LearnSections', 'section_id', id, { videos: secs[id].base.join(','), orders: Object.keys(secs[id].own).length ? JSON.stringify(secs[id].own) : '' }));
      return true;
    });
  },

  // كل المحادثات على الفيديوهات: الجديد الأول
  learnInbox: () => {
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const vids = {}; rows_('LearnVideos').forEach(v => { vids[v.video_id] = v; });
    const by = {};
    rows_('LearnComments').forEach(c => {
      const u = users[c.user_id], v = vids[c.video_id];
      if (!u || !v) return;
      const k = c.video_id + ':' + c.user_id, t = by[k] || (by[k] = { video_id: c.video_id, video: String(v.title), user_id: c.user_id, name: u.name, avatar: u.avatar, role: u.role, last: '', at: '', unread: 0, answered: false });
      t.last = String(c.body).slice(0, 100); t.at = c.at; t.answered = c.by !== c.user_id;
      if (c.by === c.user_id && !truthy_(c.seen)) t.unread++;
    });
    return Object.keys(by).map(k => by[k]).sort((a, b) => (b.unread > 0) - (a.unread > 0) || String(b.at).localeCompare(String(a.at)));
  },

  // الرد: يظهر تحت الفيديو لصاحب التعليق بس، ويوصله كمان في «رسائلي» + إشعار
  learnReply: (p, me) => {
    const body = String(p.body || '').trim().slice(0, 1000), vid = String(p.video_id || ''), uid = String(p.user_id || '');
    if (!body) throw new Error('اكتب الرد');
    const v = rows_('LearnVideos').find(x => x.video_id === vid);
    if (!v || !rows_('LearnComments').some(c => c.video_id === vid && c.user_id === uid)) throw new Error('التعليق غير موجود');
    withLock_(() => {
      append_('LearnComments', { comment_id: id_('LC'), video_id: vid, user_id: uid, by: me.user_id, body, at: now_(), seen: false });
      append_('Messages', { msg_id: id_('M'), kind: 'msg', audience: 'user', class_id: '', user_id: uid, body: 'رد على تعليقك على فيديو «' + v.title + '» 🎬\n' + body, popup: true, by: me.user_id, at: now_(), ref: '' });
      bumpMsgVer_();
    });
    const u = rows_('Users').find(x => x.user_id === uid) || {}, base = u.role === 'student' ? '/kid' : u.role === 'parent' ? '/parent' : '/teacher';
    pushUsers_([uid], { kind: 'msg', title: 'رد على تعليقك 🎬', body: pushText_(body), url: base + '/learn/?v=' + vid });
    return true;
  },

  learnDeleteComment: (p) => withLock_(() => { remove_('LearnComments', 'comment_id', String(p.comment_id || '')); return true; })
});

/* ============ ترتيب أقسام المنصة لكل نوع حساب ============
 * HOME_ORDER = { student: { home: [روابط الأقسام] }, teacher: { home, lessons, kids, worship }, … }. القايمة نفسها في الواجهة،
 * والترتيب هنا بيغيّر المكان بس: ما بيخفيش قسم وما بيديش صلاحية. */
Object.assign(POLICY, { homeOrder: { min: 'student', parent: 1 }, homeOrderAdmin: { min: 'superadmin' }, homeOrderSave: { min: 'superadmin', write: 1, audit: 1 } });
function homeOrders_() { try { const o = JSON.parse(prop_('HOME_ORDER') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
Object.assign(ACTIONS, {
  homeOrder: (p, me) => homeOrders_()[me.role] || {},
  homeOrderAdmin: () => homeOrders_(),
  // orders: [{ role, group, ids }]، وids = null يرجّع الترتيب الأصلي
  homeOrderSave: (p) => {
    const list = (Array.isArray(p.orders) ? p.orders : []).slice(0, 40);
    if (!list.length) throw new Error('مفيش ترتيب جديد');
    return withLock_(() => {
      const all = homeOrders_();
      list.forEach(o => {
        const role = String((o && o.role) || ''), group = String((o && o.group) || '');
        if (LEARN_AUD.indexOf(role) < 0) throw new Error('نوع حساب غير معروف');
        if (['home', 'lessons', 'kids', 'worship'].indexOf(group) < 0) throw new Error('قسم غير معروف');
        const ids = (Array.isArray(o.ids) ? o.ids : []).map(String).filter((x, i, a) => /^\/[a-z\/-]{1,60}$/.test(x) && a.indexOf(x) === i).slice(0, 40);
        const r = all[role] || (all[role] = {});
        if (ids.length) r[group] = ids; else delete r[group];
        if (!Object.keys(r).length) delete all[role];
      });
      props_().setProperty('HOME_ORDER', JSON.stringify(all));
      return all;
    });
  }
});

/* ============ «من نحن»: إظهار عبد الله وطرق التواصل ============
 * ABOUT = { abdullah: true/false, people: { ahmad: { links: [{ type, value, label, on }], phone: { iso, code, num, on, wa, call } }, abdullah: {…} } }
 * aboutInfo مفتوح للزوار: المخفي (لينك أو رقم أو عبد الله نفسه) ما بيخرجش منه أبدًا. null = لسه ما اتحفظش، والواجهة تعرض الأساسي. */
Object.assign(POLICY, { aboutInfo: { min: null }, aboutAdmin: { min: 'superadmin' }, aboutSave: { min: 'superadmin', write: 1, audit: 1 } });
const ABOUT_TYPES = ['portfolio', 'email', 'linkedin', 'instagram', 'youtube', 'tiktok', 'x', 'facebook', 'github', 'link'];
function about_() { try { const o = JSON.parse(prop_('ABOUT') || 'null'); return o && o.people ? o : null; } catch (e) { return null; } }
function aboutPublic_(per) {
  const ph = per.phone || {};
  return { links: (per.links || []).filter(l => l.on).map(l => ({ type: l.type, value: l.value, label: l.label })),
    phone: ph.on && ph.num ? { code: ph.code, num: ph.num, wa: !!ph.wa, call: !!ph.call } : null };
}
function aboutPerson_(o) {
  o = o && typeof o === 'object' ? o : {};
  const links = (Array.isArray(o.links) ? o.links : []).slice(0, 12).map(l => {
    l = l || {};
    const type = String(l.type || ''), label = String(l.label || '').replace(/[<>]/g, '').trim().slice(0, 30);
    let value = String(l.value || '').trim();
    if (ABOUT_TYPES.indexOf(type) < 0) throw new Error('نوع اللينك غير معروف');
    if (!value) throw new Error('فيه لينك فاضي: اكتبه أو امسحه');
    if (type === 'email') { if (value.length > 120 || !/^[^\s@<>"'?&]+@[^\s@<>"'?&]+\.[a-z]{2,}$/i.test(value)) throw new Error('الإيميل مش مظبوط: ' + value.slice(0, 60)); }
    else {
      if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value;
      // https بس: لينك javascript: أو data: ممكن يشغّل كود عند الزائر
      if (value.length > 400 || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?([\/?#][^\s<>"'`]*)?$/i.test(value)) throw new Error('اللينك مش مظبوط (لازم يبدأ بـ https): ' + value.slice(0, 60));
    }
    return { type, value, label, on: !!l.on };
  });
  const p = o.phone && typeof o.phone === 'object' ? o.phone : {};
  const digits = (x) => String(x || '').replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[\s()+-]/g, '');
  const code = digits(p.code), num = digits(p.num).replace(/^0+/, ''), on = !!p.on;
  if (num || on) {
    if (!/^[1-9]\d{0,3}$/.test(code)) throw new Error('اختار الدولة');
    if (!/^\d{5,13}$/.test(num) || (code + num).length > 15) throw new Error('رقم التواصل مش مظبوط');
    if (on && !p.wa && !p.call) throw new Error('اختار واتساب أو اتصال، أو اخفي الرقم');
  }
  return { links, phone: { iso: /^[A-Z]{2}$/.test(String(p.iso || '')) ? p.iso : '', code, num, on, wa: !!p.wa, call: !!p.call } };
}
Object.assign(ACTIONS, {
  aboutInfo: () => {
    const a = about_(); if (!a) return null;
    return { ahmad: aboutPublic_(a.people.ahmad || {}), abdullah: a.abdullah ? aboutPublic_(a.people.abdullah || {}) : null };
  },
  aboutAdmin: () => about_(),
  aboutSave: (p) => {
    const w = p.people || {}, a = { abdullah: p.abdullah === true, people: { ahmad: aboutPerson_(w.ahmad), abdullah: aboutPerson_(w.abdullah) } };
    const s = JSON.stringify(a);
    if (s.length > 8000) throw new Error('اللينكات طويلة جدًا، قلّلها شوية'); // حد Script Property الواحدة ٩ كيلوبايت
    return withLock_(() => { props_().setProperty('ABOUT', s); return a; });
  }
});

/* ============ جرس الكادر: إشعار باسم صاحبه لما طفل يرفع تلاوة/حديث أو حد يبعت اقتراح ============
 * طفل ← معلمة فصله + كل المعلمات الأدمن + المطوّر. معلمة ← الأدمن + المطوّر. أدمن ← باقي الأدمن + المطوّر. المطوّر يوصله كله.
 * كل حدث صف لكل مستلم في StaffNotices (الجرس)، وإشعار الموبايل بيتجمّع: واحد كل ٣ دقايق لكل شخص، واللي بعده «وكمان N في الجرس». */
const SN_KINDS = ['rec', 'sug'], SN_PUSH_GAP = 180;
Object.assign(POLICY, { staffNotices: { min: 'teacher' }, staffNoticeRead: { min: 'teacher', write: 1 } });
function snVer_(uid) { const c = CacheService.getScriptCache(); let v = c.get('snv:' + uid); if (!v) { v = String(Date.now()); c.put('snv:' + uid, v, 21600); } return v; }
function snBump_(uid) { CacheService.getScriptCache().put('snv:' + uid, String(Date.now()) + Math.floor(Math.random() * 1000), 21600); }
// مرة في اليوم: نشيل إشعارات الجرس اللي عدّى عليها ٦٠ يوم (الصفوف بالترتيب، فالقديم فوق)
function snPrune_() {
  try {
    const c = CacheService.getScriptCache(); if (c.get('snprune')) return; c.put('snprune', '1', 86400);
    withLock_(() => {
      const sh = ss_().getSheetByName('StaffNotices'); if (!sh) return;
      const v = sh.getDataRange().getValues(), ai = v[0].indexOf('at'), lim = Date.now() - 60 * 864e5;
      let k = 0; while (k + 1 < v.length && sinceMs_(v[k + 1][ai]) && sinceMs_(v[k + 1][ai]) < lim) k++;
      if (!k) return;
      if (sh.deleteRows) sh.deleteRows(2, k); else for (let i = 0; i < k; i++) sh.deleteRow(2);
    });
  } catch (e) { console.error(e); }
}
function staffRecipients_(actor) {
  const users = rows_('Users').filter(u => !inactive_(u)), out = {};
  users.forEach(u => {
    if (u.user_id === actor.user_id) return;
    if (u.role === 'superadmin') out[u.user_id] = 1;
    else if (u.role === 'admin' && actor.role !== 'superadmin') out[u.user_id] = 1;
    else if (u.role === 'teacher' && actor.role === 'student' && String(u.class_id) === String(actor.class_id)) out[u.user_id] = 1;
  });
  if (actor.role === 'student') {
    const c = rows_('Classes').find(x => String(x.class_id) === String(actor.class_id));
    if (c && c.teacher_id && c.teacher_id !== actor.user_id && users.some(u => u.user_id === c.teacher_id)) out[c.teacher_id] = 1;
  }
  return Object.keys(out);
}
// النص من غير الاسم (الاسم بيتحط في العرض من جدول المستخدمين، فلو اتغير يتغير هنا كمان)
function staffNotify_(actor, kind, text, url, ref) {
  try {
    if (SN_KINDS.indexOf(kind) < 0 || !actor || !actor.user_id) return;
    const to = staffRecipients_(actor);
    if (!to.length) return;
    const at = now_(), t = String(text).replace(/\s+/g, ' ').trim().slice(0, 120);
    withLock_(() => to.forEach(uid => append_('StaffNotices', { sn_id: id_('SN'), user_id: uid, kind, actor_id: actor.user_id, class_id: String(actor.class_id || ''), text: t, url, ref: String(ref || ''), at, read: false })));
    to.forEach(snBump_);
    snPrune_();
    const who = actor.role === 'student' ? String(actor.name || '') : teacherTitle_(actor);
    const c = CacheService.getScriptCache(), now = [];
    to.forEach(uid => {
      const k = 'snp:' + uid, hit = c.get(k);
      if (hit !== null) { c.put(k, String(Number(hit) + 1), SN_PUSH_GAP); return; }
      c.put(k, '0', SN_PUSH_GAP); now.push(uid);
    });
    if (now.length) pushUsers_(now, { kind: 'review', title: '🔔 ' + who + ' ' + t.slice(0, 60), body: kind === 'rec' ? 'اضغط هنا لسماع التسجيل' : 'اضغط هنا لقراءة الاقتراح', url });
  } catch (e) { console.error(e); }
}
Object.assign(ACTIONS, {
  // الجرس: آخر ٥٠ إشعار، وعدد اللي ما اتقراش، و«فصلك» علشان الحواف الدهبي
  staffNotices: (p, me) => {
    const ver = snVer_(me.user_id);
    if (p.since && String(p.since) === ver) return { same: true, ver };
    const users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const classes = {}; rows_('Classes').forEach(c => { classes[c.class_id] = c; });
    const mine = rows_('StaffNotices').filter(n => n.user_id === me.user_id);
    const unread = mine.filter(n => !truthy_(n.read)).length;
    const myClass = String(me.class_id || '');
    const items = mine.slice(-50).reverse().map(n => {
      const a = users[n.actor_id], cl = classes[n.class_id];
      return { sn_id: n.sn_id, kind: n.kind, text: String(n.text), url: String(n.url), ref: String(n.ref || ''), at: n.at, read: truthy_(n.read),
        name: a ? (a.role === 'student' ? String(a.name) : teacherTitle_(a)) : '', avatar: a ? String(a.avatar || '') : '', gender: genderOf_(a), role: a ? a.role : (n.kind === 'rec' ? 'student' : ''),
        class_id: String(n.class_id || ''), class_name: cl ? String(cl.name) : '', own: !!myClass && String(n.class_id) === myClass && (!a || a.role === 'student') };
    });
    return { ver, unread, items };
  },
  // يعلّم إشعار واحد أو الكل مقروء
  staffNoticeRead: (p, me) => {
    const all = p.all === true, id = String(p.sn_id || '');
    let n = 0;
    withLock_(() => {
      const sh = ss_().getSheetByName('StaffNotices') || ensureSheet_('StaffNotices'), v = sh.getDataRange().getValues(), h = v[0] || [];
      const ui = h.indexOf('user_id'), ri = h.indexOf('read'), ii = h.indexOf('sn_id');
      for (let i = 1; i < v.length; i++) if (String(v[i][ui]) === me.user_id && !truthy_(v[i][ri]) && (all || String(v[i][ii]) === id)) { sh.getRange(i + 1, ri + 1, 1, 1).setValues([[true]]); n++; if (!all) break; }
    });
    if (n) snBump_(me.user_id);
    return { read: n };
  }
});

/* ============ القصص: مسلسلات وحلقات (يوتيوب/درايف) لكل المستخدمين ============
 * المطوّر بس بيضيف ويرتّب ويخفي ويحدد مين يشوف كل حلقة وميعاد نزولها. الحلقة اللي ميعادها لسه بتظهر «قريبًا» بعدّ تنازلي من غير لينك.
 * مع النزول بيطلع إعلان أوتوماتيك (مجدول على نفس الميعاد) للناس اللي اختارهم. وكل واحد بيتعلّم عنده «شفتها ✓»، والمطوّر يشوف العدد. */
let STORY_ANN_INTERNAL = false; // إعلانات القصص الأوتوماتيك ما بتتحسبش على حد الرسايل (الحلقة نفسها محدودة)
const STORY_AUD = ['student', 'parent', 'teacher', 'admin'], STORY_ANN_AUD = ['all', 'student', 'parent', 'teacher', 'class'];
Object.assign(POLICY, {
  stories: { min: 'student', parent: 1 }, storyWatched: { min: 'student', parent: 1, write: 1 },
  storiesAdmin: { min: 'superadmin' }, storySaveSeries: { min: 'superadmin', write: 1, audit: 1 }, storyDeleteSeries: { min: 'superadmin', write: 1, audit: 1 },
  storySaveEpisode: { min: 'superadmin', write: 1, audit: 1 }, storyDeleteEpisode: { min: 'superadmin', write: 1, audit: 1 }, storySort: { min: 'superadmin', write: 1, audit: 1 },
  storyViews: { min: 'superadmin' }
});
function storySeries_() { return rows_('StorySeries').sort(bySort_); }
function storyCover_(v) { const s = String(v || '').trim(); if (!s) return ''; const l = learnLink_(s); return l.kind === 'drive' ? 'drive:' + l.ref : 'yt:' + l.ref; }
function storySees_(e, me, now) { return truthy_(e.visible) && (me.role === 'superadmin' || learnIds_(e.audience).indexOf(me.role) >= 0); }
function storyLive_(e, now) { const t = Number(e.publish_at) || 0; return !t || t <= now; }
function storyEpOut_(e, now, full) {
  const live = storyLive_(e, now), cv = String(e.cover || '');
  // الحلقة المقفولة: من غير غلاف يوتيوب (فيه رقم الفيديو) ولا غلاف هو نفسه الفيديو
  const o = { ep_id: e.ep_id, series_id: e.series_id, title: String(e.title), description: live || full ? String(e.description || '') : '', cover: live || full || (/^drive:/.test(cv) && cv !== 'drive:' + e.ref) ? cv : '',
    publish_at: Number(e.publish_at) || 0, live };
  if (live || full) { o.kind = e.kind; o.ref = String(e.ref); o.rkey = String(e.rkey || ''); }
  return o;
}
// الحلقات اللي ظاهرة (النازلة) + أقرب حلقة جاية في كل مسلسل (قريبًا)
function storiesFor_(me) {
  const now = Date.now(), eps = {}; rows_('StoryEpisodes').forEach(e => { if (storySees_(e, me, now)) eps[e.ep_id] = e; });
  const seen = {}; rows_('StoryViews').forEach(v => { if (v.user_id === me.user_id) seen[v.ep_id] = 1; });
  const series = storySeries_().filter(s => truthy_(s.visible)).map(s => {
    const ids = learnIds_(s.episodes).filter(i => eps[i]), live = ids.filter(i => storyLive_(eps[i], now));
    const next = ids.filter(i => !storyLive_(eps[i], now)).sort((a, b) => Number(eps[a].publish_at) - Number(eps[b].publish_at))[0];
    return { series_id: s.series_id, title: String(s.title), hint: String(s.hint || ''), cover: String(s.cover || ''),
      episodes: live.map(i => Object.assign(storyEpOut_(eps[i], now), { watched: !!seen[i] })), next: next ? storyEpOut_(eps[next], now) : null };
  }).filter(s => s.episodes.length || s.next);
  return { series, now };
}
// الإعلان الأوتوماتيك: إعلان (أو أكتر، واحد لكل جمهور) مجدول على ميعاد الحلقة. لو الحلقة اتعدلت قبل ما الإعلان يطلع بيتشال ويتعمل من جديد
// إعلان الحلقة على مرحلتين:
// ١) «قريبًا»: إعلان تشويقي بلينك مقطع (يوتيوب/درايف) وعدّاد، يظهر من دلوقتي (أو من ميعاد) لحد ما الحلقة تنزل وبعدها يختفي لوحده
// ٢) «نزلت»: مع نزول الحلقة إعلان فيه الحلقة نفسها (تشتغل جوه الإعلان) وزرار يفتحها
// لو الحلقة اتعدلت: اللي لسه ما بدأش يتشال ويتعمل من جديد، والتشويقي اللي شغال بيتعدّل مكانه، واللي اتبعت خلاص ما يتعادش
function storyVideoLink_(kind, ref, rkey) { return kind === 'youtube' ? 'https://www.youtube.com/watch?v=' + ref : 'https://drive.google.com/file/d/' + ref + '/view' + (rkey ? '?resourcekey=' + rkey : ''); }
function storyAnnClear_(e) {
  const now = Date.now();
  learnIds_(e.ann_msgs).forEach(id => { const m = rows_('Messages').find(x => x.msg_id === id); if (m && Number(m.starts_at) > now) remove_('Messages', 'msg_id', id); });
}
function storyAnnMake_(e, me) {
  let a = null; try { a = JSON.parse(String(e.ann || '')); } catch (x) { /* مفيش إعلان */ }
  const now = Date.now(), pub = Number(e.publish_at) || 0;
  const all = rows_('Messages'), kept = learnIds_(e.ann_msgs).map(id => all.find(m => m.msg_id === id)).filter(Boolean);
  const teasers = kept.filter(m => String(m.ref) === 'cd' && Number(m.ends_at) > now), liveSent = kept.some(m => String(m.ref) !== 'cd');
  const ser = storySeries_().find(s => s.series_id === e.series_id);
  const on = !!(a && a.on && truthy_(e.visible) && ser && truthy_(ser.visible));
  const wantTeaser = on && a.teaser_on && pub > now + 61e3;
  // التشويقي الشغال: يتعدّل مكانه (أو يخلص لو مبقاش مطلوب)
  teasers.forEach(m => update_('Messages', 'msg_id', m.msg_id, wantTeaser
    ? { title: String(a.teaser_title || ('قريبًا: ' + e.title)).slice(0, 80), link: a.teaser || '', ends_at: pub }
    : { ends_at: now }));
  if (teasers.length) bumpMsgVer_();
  if (!on) return kept.map(m => m.msg_id).join(',');
  const targets = a.audience.indexOf('all') >= 0 ? [{ audience: 'all' }] : a.audience.filter(x => x !== 'class').map(x => ({ audience: x })).concat((a.classes || []).map(c => ({ audience: 'class', class_id: c })));
  const made = [];
  STORY_ANN_INTERNAL = true;
  try {
    targets.forEach(tg => {
      if (wantTeaser && !teasers.length) {
        const from = Number(a.teaser_from) || 0;
        const r = ACTIONS.sendMessage({ kind: 'ann', title: String(a.teaser_title || ('قريبًا: ' + e.title)).slice(0, 80), body: 'حلقة جديدة جاية قريب… اتفرجوا على المقطع ده 🎬', link: a.teaser || '',
          audience: tg.audience, class_id: tg.class_id || '', starts_at: from > now + 61e3 && from < pub ? from : 0, ends_at: pub, popup: true, push: true, pinned: true, cta: 'story:' + e.ep_id, skip: 3 }, me);
        update_('Messages', 'msg_id', r.msg_id, { ref: 'cd' }); made.push(r.msg_id);
      }
      if (a.live_on !== false && !liveSent) {
        const r = ACTIONS.sendMessage({ kind: 'ann', title: String(a.title || ('الحلقة نزلت: ' + e.title)).slice(0, 80), body: String(a.body || 'يلا نتفرج 🎬').slice(0, 1500), link: storyVideoLink_(e.kind, e.ref, e.rkey),
          audience: tg.audience, class_id: tg.class_id || '', starts_at: pub > now + 61e3 ? pub : 0, ends_at: Math.max(pub, now) + 7 * 864e5, popup: true, push: true, cta: 'story:' + e.ep_id, skip: 3 }, me);
        made.push(r.msg_id);
      }
    });
  } catch (x) { made.forEach(id => remove_('Messages', 'msg_id', id)); bumpMsgVer_(); throw x; } finally { STORY_ANN_INTERNAL = false; }
  return kept.map(m => m.msg_id).concat(made).join(',');
}
function storyAnnClean_(p) {
  const a = p && typeof p === 'object' ? p : {};
  if (!a.on) return '';
  const aud = STORY_ANN_AUD.filter(x => Array.isArray(a.audience) && a.audience.indexOf(x) >= 0);
  const known = rows_('Classes').map(c => String(c.class_id)), classes = (Array.isArray(a.classes) ? a.classes : []).map(String).filter((c, i, l) => known.indexOf(c) >= 0 && l.indexOf(c) === i).slice(0, 50);
  if (aud.indexOf('class') >= 0 && !classes.length) throw new Error('اختار الفصول اللي يوصلها الإعلان');
  if (!aud.length) throw new Error('اختار الإعلان يوصل لمين');
  if (aud.filter(x => x !== 'class').length + (aud.indexOf('class') >= 0 ? classes.length : 0) > 10) throw new Error('الإعلان لحد ١٠ جماهير/فصول، أو اختار «كل المنصة»');
  let teaser = '';
  if (a.teaser_on && String(a.teaser || '').trim()) { const l = learnLink_(a.teaser); teaser = storyVideoLink_(l.kind, l.ref, l.rkey); }
  return JSON.stringify({ on: true, audience: aud, classes: aud.indexOf('class') >= 0 ? classes : [], title: String(a.title || '').trim().replace(/\s+/g, ' ').slice(0, 80), body: String(a.body || '').trim().slice(0, 1500),
    teaser_on: !!a.teaser_on, teaser, teaser_title: String(a.teaser_title || '').trim().replace(/\s+/g, ' ').slice(0, 80), teaser_from: Math.floor(Number(a.teaser_from) || 0), live_on: a.live_on !== false });
}
Object.assign(ACTIONS, {
  stories: (p, me) => storiesFor_(me),

  // «شفتها ✓»: مرة واحدة لكل شخص وحلقة (المعاينة ما بتتحسبش)
  storyWatched: (p, me) => {
    if (me.imp) return { watched: true };
    const id = String(p.ep_id || ''), now = Date.now();
    const e = rows_('StoryEpisodes').find(x => x.ep_id === id);
    const ser = e && storySeries_().find(s => s.series_id === e.series_id);
    if (!e || !ser || !truthy_(ser.visible) || !storySees_(e, me, now) || !storyLive_(e, now)) throw new Error('الحلقة غير موجودة');
    rate_('stw:' + me.user_id, 120, 3600);
    withLock_(() => { const key = id + ':' + me.user_id; if (!rows_('StoryViews').some(v => v.key === key)) append_('StoryViews', { key, ep_id: id, user_id: me.user_id, role: me.role, at: now_() }); });
    return { watched: true };
  },

  storiesAdmin: () => {
    const now = Date.now(), views = {};
    rows_('StoryViews').forEach(v => { const o = views[v.ep_id] || (views[v.ep_id] = { total: 0, student: 0, parent: 0, teacher: 0, admin: 0 }); o.total++; if (o[v.role] !== undefined) o[v.role]++; });
    return {
      series: storySeries_().map(s => ({ series_id: s.series_id, title: String(s.title), hint: String(s.hint || ''), cover: String(s.cover || ''), visible: truthy_(s.visible), episodes: learnIds_(s.episodes) })),
      episodes: rows_('StoryEpisodes').map(e => { let a = null; try { a = JSON.parse(String(e.ann || '')); } catch (x) { /* لا شيء */ }
        return Object.assign(storyEpOut_(e, now, true), { audience: learnIds_(e.audience), visible: truthy_(e.visible), ann: a, views: views[e.ep_id] || { total: 0, student: 0, parent: 0, teacher: 0, admin: 0 } }); }),
      classes: rows_('Classes').map(c => ({ class_id: c.class_id, name: String(c.name) }))
    };
  },

  storySaveSeries: (p) => {
    const title = String(p.title || '').trim().replace(/\s+/g, ' ').slice(0, 60), hint = String(p.hint || '').trim().replace(/\s+/g, ' ').slice(0, 150);
    if (!title) throw new Error('اكتب اسم المسلسل');
    const cover = storyCover_(p.cover);
    return withLock_(() => {
      const row = { title, hint, cover, visible: p.visible !== false };
      let id = String(p.series_id || '');
      if (id) { if (!storySeries_().some(s => s.series_id === id)) throw new Error('المسلسل غير موجود'); update_('StorySeries', 'series_id', id, row); }
      else { id = id_('SS'); append_('StorySeries', Object.assign({ series_id: id, episodes: '', sort: storySeries_().length + 1, created_at: now_() }, row)); }
      return { series_id: id };
    });
  },

  storyDeleteSeries: (p) => withLock_(() => {
    const id = String(p.series_id || ''), s = storySeries_().find(x => x.series_id === id);
    if (!s) throw new Error('المسلسل غير موجود');
    if (learnIds_(s.episodes).length) throw new Error('امسح حلقات المسلسل الأول، أو اخفيه');
    remove_('StorySeries', 'series_id', id);
    return true;
  }),

  storySaveEpisode: (p, me) => {
    const title = String(p.title || '').trim().replace(/\s+/g, ' ').slice(0, 100), description = String(p.description || '').trim().slice(0, 1000);
    if (!title) throw new Error('اكتب اسم الحلقة');
    const aud = STORY_AUD.filter(a => Array.isArray(p.audience) && p.audience.indexOf(a) >= 0);
    if (!aud.length) throw new Error('اختار الحلقة تظهر لمين');
    const l = learnLink_(p.url), cover = storyCover_(p.cover);
    let pub = Math.floor(Number(p.publish_at) || 0);
    if (pub && pub <= Date.now() + 60e3) pub = 0;
    if (pub > Date.now() + 90 * 864e5) throw new Error('الميعاد بعيد أوي (٩٠ يوم على الأكثر)');
    const ann = storyAnnClean_(p.ann);
    const sid = String(p.series_id || '');
    return withLock_(() => {
      const ser = storySeries_().find(s => s.series_id === sid);
      if (!ser) throw new Error('اختار المسلسل');
      let id = String(p.ep_id || ''), old = null;
      if (id) { old = rows_('StoryEpisodes').find(e => e.ep_id === id); if (!old) throw new Error('الحلقة غير موجودة'); }
      const row = { series_id: sid, title, description, kind: l.kind, ref: l.ref, rkey: l.rkey, cover, audience: aud.join(','), visible: p.visible !== false, publish_at: pub || '', ann };
      // الإعلان: لو الحلقة نزلت وإعلانها طلع خلاص، ما نعيدوش
      if (old) storyAnnClear_(old);
      if (id) update_('StoryEpisodes', 'ep_id', id, row);
      else { id = id_('SE'); append_('StoryEpisodes', Object.assign({ ep_id: id, created_by: me.user_id, created_at: now_(), ann_msgs: '' }, row)); }
      const cur = rows_('StoryEpisodes').find(e => e.ep_id === id), before = learnIds_(cur.ann_msgs).filter(x => rows_('Messages').some(m => m.msg_id === x)).length;
      const msgs = storyAnnMake_(cur, me);
      update_('StoryEpisodes', 'ep_id', id, { ann_msgs: msgs });
      // المسلسل: الحلقة في آخره، ولو اتنقلت لمسلسل تاني تتشال من القديم
      storySeries_().forEach(s => {
        const ids = learnIds_(s.episodes), has = ids.indexOf(id) >= 0, on = s.series_id === sid;
        if (has !== on) update_('StorySeries', 'series_id', s.series_id, { episodes: (on ? ids.concat(id) : ids.filter(x => x !== id)).join(',') });
      });
      return { ep_id: id, announced: Math.max(0, learnIds_(msgs).length - before), scheduled: !!pub };
    });
  },

  storyDeleteEpisode: (p) => withLock_(() => {
    const id = String(p.ep_id || ''), e = rows_('StoryEpisodes').find(x => x.ep_id === id);
    if (!e) throw new Error('الحلقة غير موجودة');
    storyAnnClear_(e);
    // الإعلان التشويقي الشغال يخلص (اللي اتبعت عن حلقة نازلة بيفضل في اللوحة لحد مدته)
    learnIds_(e.ann_msgs).forEach(mid => { const m = rows_('Messages').find(x => x.msg_id === mid); if (m && String(m.ref) === 'cd' && Number(m.ends_at) > Date.now()) update_('Messages', 'msg_id', mid, { ends_at: Date.now() }); });
    storySeries_().forEach(s => { const ids = learnIds_(s.episodes); if (ids.indexOf(id) >= 0) update_('StorySeries', 'series_id', s.series_id, { episodes: ids.filter(x => x !== id).join(',') }); });
    { const sh = ss_().getSheetByName('StoryViews'); if (sh) { const v = sh.getDataRange().getValues(), ei = v[0].indexOf('ep_id'); for (let i = v.length - 1; i >= 1; i--) if (String(v[i][ei]) === id) sh.deleteRow(i + 1); } }
    remove_('StoryEpisodes', 'ep_id', id);
    bumpMsgVer_();
    return true;
  }),

  // الترتيب: series = ترتيب المسلسلات، أو series_id + episodes = ترتيب حلقات مسلسل
  storySort: (p) => withLock_(() => {
    const all = storySeries_();
    if (p.series_id) {
      const s = all.find(x => x.series_id === String(p.series_id));
      if (!s) throw new Error('المسلسل غير موجود');
      const cur = learnIds_(s.episodes), want = (Array.isArray(p.episodes) ? p.episodes : []).map(String);
      update_('StorySeries', 'series_id', s.series_id, { episodes: learnApply_(cur, want).join(',') });
      return true;
    }
    const want = (Array.isArray(p.series) ? p.series : []).map(String);
    learnApply_(all.map(s => String(s.series_id)), want).forEach((id, i) => update_('StorySeries', 'series_id', id, { sort: i + 1 }));
    return true;
  }),

  // مين شاف الحلقة (الأسماء والفصل)، للمطوّر بس
  storyViews: (p) => {
    const id = String(p.ep_id || ''), users = {}; rows_('Users').forEach(u => { users[u.user_id] = u; });
    const classes = {}; rows_('Classes').forEach(c => { classes[c.class_id] = c; });
    return rows_('StoryViews').filter(v => v.ep_id === id).reverse().map(v => { const u = users[v.user_id];
      return { name: u ? (u.role === 'student' || u.role === 'parent' ? String(u.name) : teacherTitle_(u)) : '', role: v.role, class_name: u && classes[u.class_id] ? String(classes[u.class_id].name) : '', at: v.at }; });
  }
});
