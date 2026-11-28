# رحلة التعلّم (Guided Tour) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** جولة إرشادية بمراحل لكل دور (معلمة، أدمن، ولي أمر، طفل) بشخصية اليوزر، ووضع تجربة آمن جوه المتصفح، وتقدّم محفوظ على السيرفر.

**Architecture:**
- **محتوى المراحل:** ملفات JSON لكل دور.
- **المشغّل:** `TourProvider` (حالة وتقدّم) + `TourOverlay` (تظليل وفقاعة بالشخصية) يقرأ `data-tour` من الصفحات الحقيقية.
- **وضع التجربة:** يعترض `api()` و`uploadFile` من نقطة واحدة.
- **الباك إند:** شيت `TourProgress` + ٣ أكشنز + اعتراض تسجيل تجريبي في البوت.

**Tech Stack:** Next.js 16 static export (اقرأ `app/node_modules/next/dist/docs/` قبل الكود)، React، motion، Apps Script، Playwright، اختبارات الباك إند بـ Node.

**Spec:** `docs/superpowers/specs/2026-11-28-guided-tour-design.md`

## Global Constraints

- **وضع التجربة:**
  - ممنوع أي كتابة حقيقية: أي أكشن غير محاكى وغير موجود في قائمة السماح `config, journey, prophet, ping, quran` يرجّع `ApiError("الحاجة دي مش متاحة في التجربة")`.
  - التنقل مقفول على صفحات المرحلة (`stage.pages`).
  - شريط ثابت «وضع التجربة — البيانات دي وهمية» مع «خروج من التجربة».
- **الصياغة:** المعلمة والأدمن بالمؤنث دائمًا؛ ولي الأمر حسب `user.gender` (الأم `f`)؛ الطفل بـ `g()` وجمل قصيرة عامية.
- **الشخصيات:** `Murshida` للمعلمة والأدمن؛ `KidBuddy` لولي الأمر والطفل.
- **ترتيب المراحل:** تُفتح بالترتيب، و«تخطّي المرحلة» يعلّمها `skipped` ويفتح اللي بعدها.
- **الترحيب:** يظهر مرة واحدة لكل يوزر (قديم وجديد، كل الأدوار ما عدا superadmin) لو `tourGet` رجّع `null`.
- **الباك إند:** يُنزَّل بـ `deploy.ps1` بموافقة المالك فقط. `deploy.ps1` يرفع VERSION لوحده.
- **الاختبارات:** ممنوع تعديل `src` أثناء تشغيل e2e. تتشغّل بـ `node.exe node_modules/@playwright/test/cli.js test` (Node 22 من كاش npx).

## Review Focus

1. **تحديث الصفحة أو فتح تاب جديد أثناء التجربة:** وضع التجربة يكمل (sessionStorage)، والتاب الجديد يفتح على البيانات الحقيقية من غير تجربة. ← اختبار في Task 2.
2. **تسجيل الخروج أثناء التجربة:** البيانات الوهمية تتمسح، وكاش localStorage يرجع لحالته. ← Task 2.
3. **العنصر المستهدف مش ظاهر** (قائمة الموبايل مقفولة، أو الصفحة بتحمّل): المشغّل يشاور على زرار القائمة، أو يعرض الكلام من غير تظليل بعد ٢ ثانية. ← Task 4.
4. **البوت في نص رفع حقيقي** لما المرحلة تبدأ: التسجيل ما يتحسبش تجريبي. ← Task 1.
5. **الآيباد** (iPadOS بيقول MacIntel مع لمس): يتعرف `ios-safari` مش `mac-safari`. ← Task 3.

---

### Task 1: الباك إند — التقدّم وتجربة البوت

**Files:**
- Modify: `backend/Code.gs` — SCHEMA، POLICY، أكشنز جديدة في آخر الملف، واعتراض في `onTelegram_`.
- Test: `backend/tests/backend.test.js`

**Interfaces — Produces:**
- `SCHEMA.TourProgress = ['user_id','data','updated_at']`.
- `tourGet() → { progress: TourProgress | null }`.
- `tourSave({ progress }) → { ok: true }`:
  - `data` = JSON مقصوص لـ ٤٠٠٠ حرف.
  - المراحل `done` و`skipped` مقصورة على `/^[a-z0-9_-]{1,24}$/`، وأقصى ٤٠ عنصر.
- `tourTg({ start?: boolean }) → { linked: boolean, practice: boolean }`:
  - `start` (معلمة فأعلى) يحط cache `tourtg:<uid>` لمدة ١٨٠٠ ثانية ويمسح `tourtgdone:<uid>`.
  - `practice` = وجود `tourtgdone:<uid>`.
- POLICY:
  - `tourGet: { min: 'student', parent: 1 }`.
  - `tourSave: { min: 'student', parent: 1, write: 1 }`.
  - `tourTg: { min: 'teacher', write: 1 }`.
- **البوت:** في `onTelegram_` بعد `if (text === BTN.CANCEL)`، لو `audioOf_(m)` و`st.state` هي `idle` أو `await_audio`، والكاش فيه `tourtg:<t.user_id>`:
  - يمسح `tourtg`، ويحط `tourtgdone` لمدة ١٨٠٠، و`setState_(chat,'idle',{})`.
  - يرد بالنص الآتي، ولا ينزّل الملف ولا ينشئ محاضرة ولا يبعت إشعار:
    `تمام! ✅ ده كان تسجيل تجريبي من رحلة التعلّم، ومش هيتحفظ.\nفي الحقيقة كان هيترفع على المنصة وتختاري النبي والصور، ويوصل للمراجعة.`

- [ ] **Step 1:** اكتب الاختبارات:
  - `رحلة التعلّم: tourGet فاضي ثم tourSave ثم tourGet` → `progress` يساوي اللي اتحفظ؛ ولي الأمر والطفل يقدروا.
  - `tourSave يرفض معرّفات غريبة ويقص الطول` → `done` فيه `'<x>'` يتشال.
  - `تجربة البوت: تسجيل بعد tourTg start لا ينشئ محاضرة ولا إشعار، وtourTg يرجّع practice` → عدد صفوف `Lectures` ثابت، وآخر رسالة فيها «تسجيل تجريبي»، وما فيش رسالة للأدمن.
  - `تجربة البوت: التسجيل التاني بعد التجربة يرجع رفع حقيقي` → `buttons(2)` فيها أسماء الأنبياء.
  - `تجربة البوت: لا تعترض رفعًا حقيقيًّا في منتصفه` → الحالة `await_prophet` قبل `start`، ثم صوت ← يكمل الرفع الحقيقي.
  - `tourTg للطفل مرفوض`.
- [ ] **Step 2:** `node backend/tests/backend.test.js` → الجديدة FAIL.
- [ ] **Step 3:** نفّذ.
- [ ] **Step 4:** `node backend/tests/backend.test.js` → كل الاختبارات PASS.
- [ ] **Step 5:** commit: `Tour backend: TourProgress, tourGet/tourSave/tourTg, bot practice recording (not deployed)`.

### Task 2: وضع التجربة (Sandbox core)

**Files:**
- Create: `app/src/lib/tour/sandbox.ts`
- Modify:
  - `app/src/lib/api.ts` (أول سطر في `api()`).
  - `app/src/lib/upload.ts` (محاكاة الرفع).
  - `api.ts` `session.clear` ينادي `endSandbox()`.
- Test: `app/e2e/tour-sandbox.spec.ts`

**Interfaces — Produces:**
- `type Mock = (p: Record<string, unknown>, db: SandboxDb) => unknown`
- `type SandboxDb = Record<string, unknown>`: بيانات حرة لكل مرحلة.
- `registerMocks(stageId: string, seed: () => SandboxDb, mocks: Record<string, Mock>): void`
- `startSandbox(stageId: string, pages: string[]): void`:
  - يعمل لقطة (snapshot) لمفاتيح localStorage اللي بتبدأ بـ `serah_`، ما عدا `serah_token` و`serah_user` و`serah_tour*`، في `sessionStorage.serah_tour_snap`.
  - يحط `sessionStorage.serah_tour_sb = { stageId, pages, db }`.
  - ينادي `invalidate("")`.
  - يطلق حدث `window` اسمه `serah-sandbox`.
- `endSandbox(): void`: يرجّع اللقطة، ويمسح المفاتيح، وينادي `invalidate("")`، ويطلق الحدث.
- `sandboxActive(): { stageId: string; pages: string[] } | null`
- `sandboxApi(action: string, params: Record<string, unknown>): Promise<unknown>`:
  - لو فيه mock: ينفّذه، ويحفظ db، ويطلق `serah-tour-signal` بـ `detail = "action:"+action`.
  - لو الأكشن في قائمة السماح: `null` (فـ `api()` يكمل للسيرفر).
  - غير كده: `throw new ApiError("الحاجة دي مش متاحة في التجربة")`.
- `useSandbox(): { stageId: string; pages: string[] } | null`: hook يسمع حدث `serah-sandbox`.

- [ ] **Step 1:** اكتب اختبارات e2e (صفحة الطلاب بخادم وهمي يسجل كل الطلبات):
  - `في التجربة لا يخرج أي طلب كتابة للسيرفر`: `addStudent` و`removeStudent` في التجربة ← قائمة الطلبات الحقيقية ما فيهاش أي أكشن غير قائمة السماح.
  - `الطالب التجريبي يظهر في التجربة ويختفي بعد الخروج، والطلاب الحقيقيين يرجعوا`.
  - `تحديث الصفحة يكمل التجربة` (Review Focus 1).
  - `الخروج من الحساب ينهي التجربة ويرجّع localStorage` (Review Focus 2).
  - `أكشن غير محاكى في التجربة يعرض «مش متاحة في التجربة»`.

  الاختبارات تبدأ التجربة بـ `page.evaluate(() => window.__tour?.start("t-students"))`. `window.__tour` متاح في التطوير بس، ويتعمل في Task 4. لحد ما Task 4 يتعمل، Task 2 يكشف `window.__sandbox = { startSandbox, endSandbox }` في التطوير.
- [ ] **Step 2:** شغّل `tour-sandbox.spec.ts` (desktop) → FAIL.
- [ ] **Step 3:** نفّذ. `uploadFile` في التجربة: تقدم وهمي ٣ خطوات، ويرجّع `{ file_id: "sandbox-file" }` بنفس شكل الرجوع الحالي.
- [ ] **Step 4:** شغّل → PASS.
- [ ] **Step 5:** commit: `Tour sandbox: in-browser practice data behind api() and uploads`.

### Task 3: كشف التثبيت

**Files:**
- Create: `app/src/lib/install.ts`
- Modify: `app/src/components/providers.tsx` (التقاط `beforeinstallprompt` بدري).
- Test: `app/e2e/tour-install.spec.ts`

**Interfaces — Produces:**
- `type InstallKind = "installed" | "android-prompt" | "desktop-prompt" | "ios-safari" | "ios-other" | "mac-safari" | "android-manual" | "unknown"`
- `installKind(): InstallKind`:
  - الترتيب: standalone ← prompt محفوظ (android/desktop حسب UA) ← iOS/iPadOS (`/iPad|iPhone|iPod/` أو `MacIntel` مع `maxTouchPoints > 1`) ← `CriOS|EdgiOS|FxiOS` تبقى `ios-other` ← ماك سفاري ← أندرويد ← `unknown`.
- `promptInstall(): Promise<"accepted" | "dismissed" | "unavailable">`
- حدث `window` اسمه `serah-installed` عند `appinstalled`.

- [ ] **Step 1:** اختبارات بـ `test.use({ userAgent })` ومحاكاة `maxTouchPoints`:
  - آيفون سفاري ← `ios-safari`.
  - آيفون كروم ← `ios-other`.
  - آيباد MacIntel مع لمس ← `ios-safari` (Review Focus 5).
  - ماك سفاري بدون لمس ← `mac-safari`.
  - أندرويد بدون prompt ← `android-manual`.
  - أندرويد مع حدث `beforeinstallprompt` مصطنع ← `android-prompt`.
  - `display-mode: standalone` ← `installed`.

  كلها تقرأ `window.__install.kind()` المتاح في التطوير.
- [ ] **Step 2:** FAIL. **Step 3:** نفّذ. **Step 4:** PASS.
- [ ] **Step 5:** commit: `Install detection for the tour (Android/iOS/iPadOS/desktop)`.

### Task 4: مشغّل الرحلة والواجهة

**Files:**
- Create:
  - `app/src/lib/tour/types.ts`
  - `app/src/lib/tour/progress.ts`
  - `app/src/components/tour/tour-provider.tsx`
  - `tour-overlay.tsx`
  - `tour-guide.tsx`
  - `tour-card.tsx`
  - `tour-map.tsx`
  - `sandbox-banner.tsx`
  - `install-steps.tsx`
- Modify:
  - `providers.tsx`: يلف بـ `TourProvider`.
  - `teacher-shell.tsx` و`kid-shell.tsx` و`app/parent/(app)/layout.tsx`: قفل التنقل في التجربة، و`data-tour` على زرار القائمة وعناصرها.
  - الرئيسية لكل دور: `TourCard`.
  - `app/teacher/(app)/settings/page.tsx`: «ابدئي رحلة التعلّم من الأول».
- Test: `app/e2e/tour.spec.ts` (جزء المشغّل).

**Interfaces — Produces** (`types.ts`):
- `type TourRole = "teacher" | "admin" | "parent" | "kid"`
- `type Txt = string | { m: string; f: string }`
- `type Step = { kind: "say" | "point" | "go" | "wait" | "done"; text: Txt; target?: string; href?: string; until?: string; mood?: Mood; help?: Txt; widget?: "install" | "tg-link" | "push" }`
  - `until`: `action:<x>` أو `route:<path>` أو `tg:linked` أو `tg:practice` أو `installed` أو `push`.
- `type Stage = { id: string; title: string; icon: Icon3DName; practice: boolean; pages: string[]; steps: Step[]; after?: string }`
  - `after`: مراحل الأدمن تتحط بعد مرحلة معيّنة.
- `type TourProgress = { done: string[]; skipped: string[]; current: string; hidden: boolean; welcomed: boolean }`

**Interfaces — Produces** (`progress.ts`):
- `loadProgress(): Promise<TourProgress | null>`: `tourGet`، ولو فشل يقرا `localStorage.serah_tour:<uid>`.
- `saveProgress(p: TourProgress): Promise<void>`: يحفظ محلي دائمًا، ويحاول `tourSave`.

**Interfaces — Produces** (`useTour()`):
- `{ role, stages, progress, active: { stage: Stage; index: number } | null, start(id), next(), back(), skipStep(), skipStage(), finishStage(), stop(), restart() }`
- `stagesFor(role: TourRole): Stage[]`: الأدمن = مراحل المعلمة، ومراحل الأدمن داخلة بعد `after`.

**سلوك المشغّل:**
- **مرحلة `practice`:**
  - `start` ينادي `startSandbox(id, pages)` و`registerMocks` من ملف المرحلة.
  - `finishStage` و`stop` ينادوا `endSandbox()`.
  - أول خطوة تلقائية: «دي بيانات تجريبية علشان تتعلمي، وهتتمسح لما تخلصي» (`Txt` حسب الدور).
- **`point`:**
  - ينتظر `[data-tour=X]` ظاهر لحد ٢ ثانية. لو مخفي وفيه `[data-tour=menu]`، يشاور على القائمة الأول. غير كده يعرض الكلام من غير تظليل.
  - يتقدّم لما اليوزر يضغط العنصر نفسه.
- **`go`:** يتقدّم لما `usePathname()` يساوي `href`.
- **`wait`:** يسمع `serah-tour-signal`. و`tg:*` بيسأل `tourTg` كل ٣ ثواني.
- **المكونات:**
  - `TourGuide`: الشخصية حسب الدور و`mood`.
  - `TourOverlay`: تظليل SVG بفتحة حول العنصر، والفقاعة فوقه أو تحته، وفيها رجوع وتخطّي وإيقاف. RTL، و`prefers-reduced-motion`.
  - الترحيب: لو `progress === null` يظهر حوار مرة واحدة [يلا نبدأ] [بعدين]، وبعدها `welcomed: true`.
- **`window.__tour = { start, stop, state }`** في التطوير فقط.

- [ ] **Step 1:** اختبارات `tour.spec.ts` بمرحلة اختبار صغيرة محقونة (`window.__tour.load(stages)` في التطوير):
  - `الترحيب يظهر مرة واحدة لما tourGet يرجع null، وما يظهرش تاني بعد بعدين`.
  - `point يظلل العنصر ويتقدم عند الضغط عليه`.
  - `go على الموبايل يشاور على زرار القائمة الأول` (Review Focus 3).
  - `عنصر غير موجود: الكلام يظهر من غير تظليل بعد ثانيتين`.
  - `تخطّي المرحلة يفتح اللي بعدها ويحفظ skipped`.
  - `التقدم يتحفظ بـ tourSave ويكمل بعد التحديث`.
  - `التنقل لصفحة برا المرحلة في التجربة ممنوع برسالة`.
- [ ] **Step 2:** FAIL. **Step 3:** نفّذ. **Step 4:** PASS على desktop وmobile.
- [ ] **Step 5:** commit: `Tour runner: provider, overlay with guide characters, stage map, welcome, sandbox banner and nav lock`.

### Task 5: مراحل المعلمة

**Files:**
- Create:
  - `app/src/content/tour/teacher.json`: ١١ مرحلة بالمعرّفات `t-welcome, t-install, t-push, t-telegram, t-students, t-parents, t-achieve, t-lectures, t-quizhw, t-recite, t-more`.
  - `app/src/lib/tour/mocks/teacher.ts`: mocks لـ `students, classCode, setClassCode, addStudent, updateStudent, setStudentPin, removeStudent, parentCode, unlinkParent, kidAchievement, kidAchievements, deleteKidAchievement, hifz/garden reads used by /teacher/hifz, confirmSurah, lectures, startUpload, createLecture, updateLecture, quizzes, saveQuiz, deleteQuiz, assignments, saveAssignment, assignmentStatus, reviewAssignment, recitations, reviewRecitation, challenges, saveChallenge, dashboard, me`.
  - **قبل كتابة كل mock:** اقرا الأكشن في `Code.gs` علشان شكل الرجوع يطابقه بالظبط.
- Modify: صفحات المعلمة اللي بتلمسها المراحل: إضافة `data-tour` على الأزرار المذكورة في الخطوات (أسماء بالشكل `<صفحة>-<عنصر>`، مثلًا `settings-tg`، `students-add`، `students-parent`).
- Test: `app/e2e/tour.spec.ts` (جزء المعلمة).

**محتوى مرحلة تيليجرام (`t-telegram`)** بالترتيب:
1. `go` `/teacher/settings/`.
2. `point` `settings-tg`: «لما تضغطي هنا هيفتح معاكِ تيليجرام. اضغطي Start وابعتي الرسالة، وبعدها البوت هيشتغل معاكِ».
3. `wait` `tg:linked` (يتخطى لو مربوط).
4. `say`: فوايد البوت (١ ترفعي المحاضرة من الموبايل بالأزرار، ٢ تختاري النبي، ٣ تبعتي الصور وتوصل للمراجعة).
5. `wait` `tg:practice` مع `tourTg{start:true}`: «ابعتي للبوت أي تسجيل صوتي قصير دلوقتي».
6. `done`.

`help`: «مش بستخدم تيليجرام» يتخطى المرحلة ويشاور على «رفع تسجيل».

مراحل التثبيت والإشعارات بتستخدم `widget: "install"` / `"push"` (من `install-steps.tsx` و`lib/push.ts` الحالي)، و`until: installed` / `push`.

- [ ] **Step 1:** اختبارات:
  - `رحلة المعلمة: مرحلة الطلاب كاملة في التجربة بدون أي كتابة حقيقية`.
  - `مرحلة تيليجرام: ربط ثم تجربة البوت (tourTg يتغير في الخادم الوهمي) ثم خلصت`.
  - `مرحلة التثبيت تخلص لوحدها لو standalone`.
  - `كل مرحلة practice للمعلمة تبدأ وتخلص من غير أخطاء في الكونسول`: حلقة على المراحل، تتقدم بـ `__tour.next()`، وتتأكد إن كل `target` موجود في صفحته.
- [ ] **Step 2:** FAIL. **Step 3:** نفّذ المحتوى والـ mocks والـ `data-tour`. **Step 4:** PASS.
- [ ] **Step 5:** commit: `Teacher tour: 11 stages, practice mocks, data-tour anchors`.

### Task 6: مراحل الأدمن

**Files:**
- Create:
  - `app/src/content/tour/admin.json`: `a-classes, a-team, a-review, a-release, a-prayer, a-journey`، كلها `after: "t-telegram"` بالترتيب.
  - `app/src/lib/tour/mocks/admin.ts`: `classes, createClass, updateClass, deleteClass, staff, addTeacher, updateTeacher, deleteTeacher, setLectureStatus, setQuizStatus, releases, saveRelease, azkarRelease reads/saveAzkarRelease, salah videos/extras reads, saveSalahVideo, saveExtraZikr, approveExtraZikr, journeyAdmin, setProphetsVisible, auditLog`.
- Modify: `data-tour` في صفحات الأدمن.
- Test: `tour.spec.ts`:
  - `الأدمن تشوف مراحل الأدمن بعد تيليجرام، والمعلمة لا`.
  - `كل مرحلة أدمن تبدأ وتخلص بدون كتابة حقيقية`.
- [ ] Steps 1–5 بنفس النمط. commit: `Admin tour stages and mocks`.

### Task 7: مراحل ولي الأمر

**Files:**
- Create:
  - `app/src/content/tour/parent.json`: `p-welcome, p-install, p-push, p-kid, p-deeds, p-certs, p-worship`. كل `Txt` بشكل `{m,f}`.
  - `app/src/lib/tour/mocks/parent.ts`: `parentKids`/`parentKid` وقراءات الملخص الأسبوعي اللي بتستخدمها `/parent/`، و`deeds, addDeed, deleteDeed, certificates`.
- Modify: `data-tour` في `app/parent/(app)/*` و`ParentShell`.
- Test:
  - `الأم تشوف الأم وصيغة المؤنث، والأب الأب`.
  - `مرحلة الأعمال الصالحة بدون كتابة حقيقية`.
- [ ] Steps 1–5. commit: `Parent tour (father/mother) and mocks`.

### Task 8: مراحل الطفل

**Files:**
- Create:
  - `app/src/content/tour/kid.json`: `k-welcome, k-journey, k-prayer, k-azkar, k-games, k-garden, k-tasks`.
    - جمل ≤ ١٢ كلمة، عامية، `Txt` بـ `{m,f}` للولد والبنت.
    - مثال: «بص يا بطل! دي النجوم بتاعتك ⭐ اضغط هنا».
  - `app/src/lib/tour/mocks/kid.ts`: `markPrayer, prayerLog, azkarDone, kidAzkar reads, gameStart, gameDone, garden, gardenReview, submitRecitation, assignments, markAssignment, quizzes, quiz, submitQuiz, me`.
- Modify:
  - `data-tour` في صفحات الطفل و`KidShell`.
  - التلاوة في التجربة لا ترفع (`uploadFile` محاكى من Task 2).
- Test:
  - `زيد للولد وحبيبة للبنت`.
  - `مرحلة الصلاة والألعاب بدون كتابة حقيقية`.
  - `كل جملة طفل ≤ 12 كلمة` (فحص JSON).
- [ ] Steps 1–5. commit: `Kid tour (Zaid/Habiba) and mocks`.

### Task 9: المراجعة والإصدار

- [ ] **Step 1:** وكلاء المراجعة على كل التغييرات (`.claude/agents/*.md` كـ general-purpose):
  - **الشيخ:** نصوص الرحلة كلها.
  - **الأمان:** وضع التجربة، والأكشنز الجديدة، والبوت.
  - **الجودة:** UX على ٣ أجهزة.

  طبّق النتائج.
- [ ] **Step 2:** الفحوص:
  - `node backend/tests/backend.test.js` → PASS.
  - `tsc --noEmit` و`eslint` → نظيف.
  - `tour*.spec.ts` + الـ specs المتأثرة على desktop وmobile وiPhone → PASS.
- [ ] **Step 3:** commit واكتب ملخص للمالك.
- [ ] **Step 4:** اسأل المالك: دمج في main + push + `deploy.ps1` (الباك إند لازم يتنزل مع الواجهة علشان `tourGet`).
