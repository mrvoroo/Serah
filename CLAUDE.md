# منصة «المنتهى | Muntaha» (المستودع: Serah)

منصة إسلامية للأطفال على https://imuntaha.com: رحلة الأنبياء 3D، قرآن، أذكار وصلاة، محاضرات مسجلة ومباشرة، ألعاب، اختبارات وواجبات، نجوم، رسائل. الأطفال بدأوا يستخدموها فعلًا من 2026-12-06، فأي حاجة على `main` بتوصل لمستخدمين حقيقيين.

**قبل أي شغل اقرأ [docs/STATUS.md](docs/STATUS.md)**: فين وقفنا، والمتفق عليه، واللي مستني. وحدّثه في آخر كل مهمة.

## قواعد صاحب المشروع (م. أحمد)

- الرد بالعربي المصري، قصير ومباشر. يراعى الاستهلاك: الاختبارات اللي تخص الملفات المتغيرة بس، سكرين شوت وقت الحاجة، ومفيش ثريدز ولا وكلاء زيادة من غير ما يطلب.
- **ممنوع الرفع على `main` أو نشر الخلفية من غير موافقته الصريحة في نفس المهمة.** كل شغل على فرع، وهو يجرّبه الأول ويقول «تمام». موافقة على مهمة لا تمتد لغيرها.
- لما يطلب «سيناريو الاختبار»: خطوات مرقمة قصيرة، كل خطوة فيها المتوقع.
- المحتوى الديني (نصوص، أحاديث، رموز، أذكار) لا يتغير من غير مراجعة `sheikh-reviewer`، وأي شك يتكتب كسؤال لصاحب المشروع. لا يُخترع تخريج ولا درجة حديث.
- المراجعون الثلاثة في `.claude/agents/` (`sheikh-reviewer`، `security-auditor`، `qa-tester`) بعد كل مرحلة كبيرة، ويتصلح اللي يطلع قبل الانتقال للي بعدها.
- تسجيل الدخول والموافقة على الشروط والبيانات البنكية: هو بنفسه.

## المستودع عام (public)

لا يُكتب هنا ولا في أي commit: توكنات، `JITSI_SECRET`، رموز دخول (حتى التجريبية)، أسماء أطفال حقيقيين أو بياناتهم. الأسرار مكانها Script Properties في Apps Script. ملفات محلية متجاهلة في git: `backend/.clasp.json`، `backend/dev/DEMO-ACCOUNTS.md`، `backend/dev/jitsi.local.json`.

## الهيكل

- `app/`: الواجهة، Next.js 16 static export + React 19 + Tailwind 4. اقرأ `app/AGENTS.md` قبل كود Next (النسخة مختلفة عن المعروف).
  - `src/app/{kid,teacher,parent,admin}`: شاشات كل دور. `src/content`: المحتوى (JSON). `src/lib/teacher-sections.ts`: أقسام المعلمة. `src/components/messages/inbox.tsx`: الرسائل.
- `backend/Code.gs`: الخلفية كلها (Google Apps Script + Sheets + Drive). كل إجراء له صف في `POLICY` (أقل دور، `write`، `audit`، `parent:1`)، والكتابة داخل `withLock_`.
- `backend/tests/backend.test.js`: اختبارات الخلفية. `backend/dev/mock-server.js`: خلفية تجريبية محلية.
- `server/recorder/`: مسجّل المحاضرات على سيرفر Jitsi. الشرح: `docs/live-server.md`.
- `web/` و`relay/`: قديم.
- `PLAN.md`: الخطة الأصلية وتاريخ المراحل 0–10. `docs/superpowers/`: تصميمات وخطط المراحل الأحدث.

الأدوار: طفل `student`، ولي أمر `parent`، معلمة `teacher`، معلمة أدمن `admin`، المطوّر `superadmin` (م. أحمد).

## التشغيل والاختبار (Node 22 أو أحدث)

```bash
node backend/tests/backend.test.js                  # اختبارات الخلفية
cd app && npm ci && npx tsc --noEmit && npx next build
npx playwright install chromium webkit              # مرة واحدة
node node_modules/@playwright/test/cli.js test e2e/messages.spec.ts   # desktop + mobile + iphone
```

- التطوير المحلي على `http://localhost:3123/Serah/` (اللايف من الجذر بدون `/Serah`).
- اختبارات e2e بتعترض `script.google.com/macros` ببيانات وهمية، فلازم الموقع يشتغل بالرابط الافتراضي. مع `NEXT_PUBLIC_API_URL` المحلي الاعتراض مش بيشتغل.
- تجربة كاملة ببيانات تجريبية: `node backend/dev/mock-server.js` (3124)، ثم `NEXT_PUBLIC_API_URL=http://localhost:3124/exec npx next dev -p 3123`. أي تعديل في `Code.gs` محتاج إعادة تشغيل الخادم التجريبي.
- شغّل Playwright بـ worker واحد. مع الضغط بتقع اختبارات سليمة؛ أعد أي اختبار واقع لوحده قبل ما تحكم. `next dev` واحد بس لكل فولدر.
- معروف إنهم قدام: تبويبات آدم في `phase-honor`، و`journey-extra:48`.

## النشر

1. **الواجهة:** أي push على `main` فيه تغيير في `app/**` بينشر تلقائيًا (GitHub Pages). التأكد: `https://imuntaha.com/version.json` يساوي أول 12 حرف من الـ commit.
2. **الخلفية:** `backend/deploy.ps1` **من جهاز م. أحمد فقط** (محتاج دخول clasp وملف `.clasp.json`). ثريد السحابة ما يقدرش ينشرها: يجهز الفرع ويقول بوضوح «محتاج deploy.ps1».
   - السكربت بيزود `VERSION` لوحده، فلا تغيّرها بإيدك. بعده commit للرقم الجديد. الـ ping ممكن يتأخر حوالي 15 ثانية ويبان كأنه فشل.
   - لو الواجهة محتاجة إجراء جديد في الخلفية، الخلفية تتنشر الأول.
3. **سيرفر Jitsi:** محتاج مفتاح SSH الموجود على جهاز م. أحمد.

## حاجات اتعلمناها بالطريقة الصعبة

- Apps Script لا يقبل `0n`، استخدم `BigInt(0)`. وترميز العربي في JWT محتاج `Utilities.Charset.UTF_8`.
- `rate_` بنوافذ ثابتة: تجديد مدة الكاش مع كل نداء كان بيقفل على المستخدم المستمر.
- الرسائل: `msgVer_` ختم نسخة في الكاش، و`inbox`/`convos` مع `since` يرجعوا `{same:true}` من غير قراءة الشيت. أي إجراء يغيّر رسالة لازم ينادي `bumpMsgVer_`.
- لا تستخدم `renderer.forceContextLoss()` في dispose (React بيركّب مرتين في التطوير والمشهد بيموت).
- المتصفح لا يشغّل صوت مخصص لإشعار والموقع مقفول.
- طباعة الشهادة على آيفون: نسخة منفصلة كابن مباشر لـ body، ومقاسات mm.
- لا تنشر `out/` مبني محليًا: `public/ref/` فيه صور مرجعية خاصة.
- كلام البنات والأولاد بيتغير عن طريق `g()` في `lib/kid-text.ts`، والبنت بنناديها «قمورة». العنوان للمعلمة «أ. الاسم» وللمطوّر «م. احمد».
