# خطة تسجيل المحاضرات المباشرة من السيرفر (صوت فقط)

> الحالة: **خطة بس، لا شيء منها مطبّق ولا منشور.** التطبيق على السيرفر محتاج SSH من لابتوب المطوّر.
> تاريخ المراجعة: 2026-12-01. المصادر اللي اتراجعت فعلًا (فرع `master`):
> `docker-jitsi-meet`: `env.example`، `prosody/.../jitsi-meet.cfg.lua`، `jicofo/.../jicofo.conf`، `web/.../settings-config.js`، `jibri.yml`، `jibri/.../jibri.conf`، `docker-compose.yml`؛
> `jitsi-meet`: `resources/prosody-plugins/mod_token_affiliation.lua` و`mod_muc_wait_for_host.lua`؛
> `jitsi-contrib/prosody-plugins`: `owner_restricted` و`token_owner_party`؛ و`jitsi/jitsi-multitrack-recorder`.
> دليل Jitsi (handbook) ما اتفتحش من بيئة السحابة (الشبكة مقفولة عليه)، فأي حاجة معلّم عليها **«تأكيد على السيرفر»** لازم تتشاف بعينك بعد التنصيب.

## ليه من السيرفر؟
النهارده التسجيل بيتعمل من متصفح المعلمة (`app/src/lib/live.ts` → `MediaRecorder` → رفع لدرايف → `liveEnd`/`liveAttach` → `liveLecture_` يعمل محاضرة «مسودة»).
على الآيفون والآيباد المايك بيتاخد لغرفة Jitsi فالتسجيل يطلع صامت أحيانًا. التسجيل من السيرفر ما يعتمدش على جهاز المعلمة خالص: أي جهاز يدخل الغرفة، صوته يتسجل.

## المقارنة

| | **Jibri** (المسجّل الرسمي) | **jitsi-multitrack-recorder** | **بوت صوت مخصوص** (Chrome بدون شاشة + lib-jitsi-meet) |
|---|---|---|---|
| موجود في docker-jitsi-meet؟ | أيوه: `jibri.yml` + `ENABLE_RECORDING=1` | لا: مفيش ملف compose ولا متغير بيئة له في المستودع | لا، كود بنكتبه ونصونه إحنا |
| بيسجّل إيه | الغرفة كلها كما تظهر (صورة + صوت كل المتكلمين ممزوج) في MP4. **مفيش وضع صوت فقط**، فنقلل الصورة لأقل حاجة ونطلع الصوت بعد الانتهاء | صوت كل مشارك على مسار منفصل في ملف MKA (حسب وصف المستودع) | اللي نبرمجه (صوت ممزوج) |
| التشغيل | المعلمة (مشرفة) تبدأه؛ المنصة تبعته أوتوماتيك بـ `startRecording` | الجسر (JVB) بيبعت الصوت لـ websocket `:8989/record`؛ إزاي يتطلب من jicofo/JVB **مش موثّق** في docker-jitsi-meet | نبرمجه |
| بعد الانتهاء | سكربت finalize (`JIBRI_FINALIZE_RECORDING_SCRIPT_PATH`) | «يقدر يشغّل سكربت بعد ما الصوت يخلص» (مفيش تفاصيل) | نبرمجه |
| المعالج/الذاكرة (تقدير، لازم يتقاس) | Chrome + Xorg + ffmpeg: بدقة 640x360 و5 إطارات ≈ ‎0.5–1‎ معالج و‎1–1.5‎ جيجا | خفيف جدًا (Java + ffmpeg للصوت بس) | زي Chrome في Jibri تقريبًا (≈ 0.5 معالج، ‎0.8–1‎ جيجا) |
| المخاطرة | معروف ومستخدم كتير؛ أثقل حاجة | مشروع تجريبي (README سطرين، النسخة `0.1-SNAPSHOT`)، طريقة ربطه بالجسر محتاجة إعدادات مش موجودة في الصور الرسمية | صيانة دائمة لكود بيتكسر مع كل تحديث Jitsi |

### التوصية
1. **دلوقتي: Jibri بأقل إعدادات صورة**، والصوت يتطلّع من الـ MP4 في سكربت finalize. ده الحل الوحيد الموثّق والمدعوم في docker-jitsi-meet، وبيشتغل مع أي جهاز للمعلمة.
2. **بعدين (اختياري):** لما الـ multitrack-recorder يدخل docker-jitsi-meet رسميًا (ملف compose ومتغيرات بيئة)، نجربه على نفس السيرفر لأنه أخف بكتير.
3. البوت المخصوص: لا، لأن وزنه قريب من Jibri ومحتاج صيانة.

## Jibri على سيرفر ٢ معالج / ٤ جيجا

### متغيرات البيئة (`.env`)
```
ENABLE_RECORDING=1
JIBRI_RECORDING_RESOLUTION=640x360       # الافتراضي 1280x720
JIBRI_RECORDING_FRAMERATE=5              # الافتراضي 30 — الصورة ملهاش لازمة، الصوت هو المهم
JIBRI_RECORDING_VIDEO_ENCODE_PRESET_RECORDING=ultrafast   # الافتراضي فعلًا
JIBRI_RECORDING_CONSTANT_RATE_FACTOR=40  # جودة صورة أقل = معالج أقل وملف أصغر
JIBRI_FINALIZE_RECORDING_SCRIPT_PATH=/config/finalize.sh
JIBRI_RECORDER_PASSWORD=<عشوائي>  JIBRI_XMPP_PASSWORD=<عشوائي>   # لازم يتحطوا (env.example بيقول ما تكررش كلمات السر)
ENABLE_TRANSCRIPTIONS=0
DISABLE_LOCAL_RECORDING=true             # مفيش تسجيل من متصفح أي حد عن طريق Jitsi نفسه
ENABLE_FILE_RECORDING_SHARING=false
```
التشغيل: `docker compose -f docker-compose.yml -f jibri.yml up -d`.

### ملاحظات للسيرفر الصغير
- `jibri.yml` بيحدد `shm_size: '2gb'`. على ٤ جيجا نخليها `1gb` في ملف `docker-compose.override.yml` (Chrome بدقة 640x360 مش محتاج أكتر) — **تأكيد على السيرفر** إن Chrome ما بيقعش.
- نضيف **swap ‏2–4 جيجا** للأمان.
- Jibri واحد = **تسجيل واحد في نفس الوقت**. لو فصلين عندهم محاضرة في نفس الساعة، التاني مش هيتسجل من السيرفر (المنصة ترجع لتسجيل المتصفح ليه).
- الصوت: إعدادات Jibri الحالية بتسحب الصوت من PulseAudio (`audio-source = "pulse"` في `jibri.conf`)، يعني **مش محتاجين موديول الكيرنل `snd-aloop`** اللي كان مطلوب زمان — **تأكيد على السيرفر** من نسخة الصورة المنصّبة.
- القياس قبل الاعتماد: محاضرة تجريبية ٢٠ دقيقة فيها ٥ أجهزة، ونتابع `docker stats` و`uptime`. لو المعالج فضل فوق ٨٠٪ أو الصوت اتقطع، نرقّي السيرفر لـ ٤ معالج (CX32) أو ننقل Jibri لسيرفر صغير تاني.

### الملف بيوصل لدرايف ويبقى «مسودة» إزاي
```
المعلمة تدخل الغرفة ← المنصة (وهي مشرفة) تنادي executeCommand('startRecording', { mode: 'file' })
  ← Jibri يدخل كمستخدم مخفي (hidden domain، الأطفال ما يشوفوهوش) ويسجّل
«إنهاء المحاضرة» ← المنصة تنادي endConference ← Jibri يقف ← finalize.sh <مجلد التسجيل>
finalize.sh:
  1) يقرا اسم الغرفة من metadata.json (meeting_url) في المجلد
  2) ffmpeg -i rec.mp4 -vn -c:a copy rec.m4a            (من غير إعادة ترميز، سريع جدًا)
  3) POST لـ Apps Script: { action: "recStart", room, ts, sig }  ← يرجّع رابط رفع درايف (resumable)
  4) curl -X PUT --upload-file rec.m4a <الرابط>            ← يرجّع file id (الملف في مجلد FOLDER_audio)
  5) POST: { action: "recDone", room, file_id, duration_sec, ts, sig }
  6) لو الرفع نجح يمسح الملفات؛ لو فشل يسيبها ويعيد المحاولة بـ cron كل ١٠ دقايق
```
- `sig` = ‏HMAC-SHA256 لـ `action|room|ts|file_id` بسر جديد **`REC_SECRET`** (في Script Properties وفي ملف على السيرفر بس، مش في الكود). الخادم يرفض لو الوقت بعيد أكتر من ٥ دقايق أو نفس التوقيع اتكرر (ذاكرة مؤقتة).
- **التعديلات في الخلفية** (`backend/Code.gs`، قسم «المرحلة 9»)، زي `pullNotices` (من غير توكن مستخدم، بمفتاح خاص):
  - `recStart`: يتأكد إن فيه `LiveSessions` بنفس `room` بدأت من أقل من ٥ ساعات، وينشئ جلسة رفع درايف في `FOLDER_audio` بنفس طريقة `startUpload` (من غير Origin لأن الرفع من السيرفر).
  - `recDone`: يلاقي الجلسة بالـ `room`، والملف يعدّي `platformFile_`، وبعدين:
    - لو مفيش `lecture_id`: ينادي `liveLecture_` ويكون المنشئ `started_by` (المعلمة) ← محاضرة «مسودة» زي النهارده.
    - لو فيه مسودة من تسجيل المتصفح: يستبدل `audio_file_id` بملف السيرفر (القديم يفضل في درايف) ويكتب في الملاحظات «تسجيل السيرفر».
    - لو المحاضرة اتنشرت خلاص: ما يغيّرش حاجة، بس يكتب في سجل التدقيق.
  - عمود جديد في `LiveSessions`: ‏`rec` (`server` / `browser` / فاضي) + رفع `VERSION` علشان `migrate_` يضيفه.
- **في الواجهة** (`jitsi-room.tsx` و`teacher/(app)/live/page.tsx`): بعد `videoConferenceJoined` للمعلمة نبعت `startRecording`، ونسمع `recordingStatusChanged`. لو التسجيل اشتغل من السيرفر: نوقف تسجيل المتصفح (خصوصًا على الآيفون). لو ما اشتغلش خلال ٢٠ ثانية (Jibri مشغول أو واقع): نكمل بتسجيل المتصفح زي النهارده ونبلغ المعلمة.
- **الخصوصية:** التسجيل فيه صوت كل اللي اتكلم (المعلمة + أي طفل أذنت له). الأدمن بتسمع المسودة قبل النشر زي دلوقتي. لازم نوضح ده للمعلمات وأولياء الأمور.

## المشرفة والأمان في الغرفة

التوكن اللي بيعمله `jitsiJwt_` فيه للمعلمة: `context.user.moderator = true` و`affiliation: 'owner'`، وللطفل `member`، وكمان `room` محدد (التوكن يفتح الغرفة دي بس).

| المطلوب | الإعداد | اتأكد منه في |
|---|---|---|
| الدخول بالتوكن بس، مفيش ضيوف ولا توكن فاضي | `ENABLE_AUTH=1`، `AUTH_TYPE=jwt`، `JWT_APP_ID=muntaha`، `JWT_APP_SECRET=…`، `JWT_ACCEPTED_ISSUERS=muntaha`، `JWT_ACCEPTED_AUDIENCES=jitsi`، `ENABLE_GUESTS=0`، `JWT_ALLOW_EMPTY=0` (الافتراضي) | `env.example` و`jitsi-meet.cfg.lua` |
| أول واحد يدخل ما يبقاش مشرف أوتوماتيك | `ENABLE_AUTO_OWNER=false` ← jicofo: `enable-auto-owner = false` | `jicofo.conf` |
| المشرفة من التوكن | `XMPP_MUC_MODULES=token_affiliation,owner_restricted` — `token_affiliation` بيدي `owner` لمن عنده `affiliation` = owner/moderator/teacher أو `moderator: true`، و`member` لأي حد تاني | `mod_token_affiliation.lua` في `jitsi-meet`؛ **تأكيد على السيرفر** إنه موجود في الصورة: `docker compose exec prosody ls /prosody-plugins/ \| grep token_affiliation`، ولو مش موجود ننزّله في `${CONFIG}/prosody/prosody-plugins-custom/` |
| الغرفة ما تشتغلش من غير المعلمة | `owner_restricted` (من jitsi-contrib) في `${CONFIG}/prosody/prosody-plugins-custom/`، و`XMPP_MUC_CONFIGURATION=role_timeout = 60`: لو مفيش مشرفة خلال ٦٠ ثانية الاجتماع يتقفل، ولو المعلمة خرجت (نت فصل) يستنى ٦٠ ثانية قبل ما يقفل | README بتاع `owner_restricted`؛ مسار المجلد المخصص في `docker-compose.yml` |
| الأطفال ما يتكلموش غير بإذن | `ENABLE_AV_MODERATION=true` (افتراضي) ← مكوّن `av_moderation_component`. المنصة بالفعل بتشغّل `toggleModeration(true, 'audio')` أول ما المعلمة تدخل. والمعلمة بس اللي تقدر تشغّله لأنها الوحيدة `owner` | `jitsi-meet.cfg.lua`؛ `jitsi-room.tsx` |
| غرف جانبية مقفولة | `ENABLE_BREAKOUT_ROOMS=0` (`owner_restricted` ما بيشتغلش صح معاها) | `jitsi-meet.cfg.lua` |
| الأطفال يدخلوا والمايك مقفول | `START_WITH_AUDIO_MUTED=true` (والمنصة بتبعتها كمان في `configOverwrite`) | `settings-config.js` |
| من غير صفحة انتظار | `ENABLE_PREJOIN_PAGE=0` | `settings-config.js` |

**مهم — ما نستخدمش `muc_wait_for_host`:** الموديول ده بيعتبر «مضيف» أي حد معاه توكن متحقق منه، والأطفال معاهم توكن، فطفل لوحده يقدر يفتح الغرفة. وكمان من غير `wait_for_host_disable_auto_owners = true` بيخلي كل اللي معاهم توكن مشرفين. (`docker-jitsi-meet` ما بيحمّلوش لوحده؛ المتغير الوحيد ليه هو `WAIT_FOR_HOST_DISABLE_AUTO_OWNERS`.)

ليه `owner_restricted` بدل `token_owner_party`: الاتنين من jitsi-contrib. `token_owner_party` بيقفل الاجتماع لما المعلمة تخرج، وده خطر مع نت الموبايل. `owner_restricted` بيستنى `role_timeout` قبل ما يقفل، وبيقفل أي غرفة طفل فتحها بتوكن قديم (توكن الطفل صالح ٣٠ دقيقة).

مشكلة في الطريق: توكن المعلمة صالح ٤ ساعات وفيه `moderator: true`. لو اتسرّب، أي حد يقدر يفتح الغرفة كمشرف لحد ما يخلص. ده موجود من النهارده، ومش جديد بسبب الخطة دي. الحل بعدين: نقصّر صلاحية توكن المعلمة ونجدده من المنصة.

## خطوات التطبيق (محتاجة SSH من اللابتوب)
1. نتأكد من التنصيب الحالي: `docker compose ps`، والشهادة شغالة، و`config.js` فيه `tokenAuthUrl`/الإعدادات.
2. نحط المتغيرات اللي فوق في `.env`، وننزّل `mod_owner_restricted.lua` في `${CONFIG}/prosody/prosody-plugins-custom/`، ونتأكد إن `token_affiliation` موجود.
3. `docker compose up -d` (من غير Jibri) ونجرب: طفل يحاول يدخل قبل المعلمة ← لازم يترفض/الغرفة تتقفل؛ المعلمة تدخل ← تبقى مشرفة؛ الطفل ما يقدرش يفتح المايك غير بإذن.
4. swap، وملف `docker-compose.override.yml` فيه `shm_size: 1gb`، وبعدين `docker compose -f docker-compose.yml -f jibri.yml up -d`.
5. `finalize.sh` + `REC_SECRET`، والتعديلات في الخلفية والواجهة (فرع جديد، اختبارات backend + e2e).
6. محاضرة تجريبية من **آيفون** المعلمة، ونقيس الموارد، ونتأكد إن المسودة طلعت بالصوت.
7. نحدّث `docs/live-server.md` (هناك مكتوب `ENABLE_RECORDING=0` و«التسجيل من متصفح المعلمة»).
8. صاحب المنصة يجرب ويقول «تمام» ← بعدها بس النشر.
