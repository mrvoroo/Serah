# صفحات الأنبياء على قالب سيدنا نوح عليه السلام

> الحالة: راجعه الشيخ وطُبّقت ملاحظاته (٢٥ نوفمبر ٢٠٢٦)، ومعه ١٥ مرحلة جديدة مكتوب عليها «نص جديد» رُوجعت بعد تعديل القواعد. النصوص الباقية مأخوذة من `app/src/content/prophets-content.json` المراجَع من قبل. باقي قراران في القسم ٦.

## ١. ما هو «قالب سيدنا نوح»؟

صفحة سيدنا نوح هي الأقوى في المنصة. وسبب قوتها ليس الصور، بل طريقة بناء المشهد:

1. **قصة متصلة.** عند نوح السفينة موجودة من أول مرحلة لآخر مرحلة، والذي يتغير هو الجو والضوء والماء، فيحس الطفل أنه يتفرج على قصة واحدة لا على صور منفصلة. لكن **الرمز الأساسي ليس شرطًا أن يبقى ثابتًا**: ممكن المشهد ينتقل من مكان لمكان (من الوادي للبحر مثلًا) أو يتغير الرمز، بشرط أن يكون الانتقال ناعمًا وبنفس الأسلوب والإضاءة، فيحس الطفل أنها نفس الحكاية.
2. **قوس قصة ثابت، وعدد المراحل مفتوح حسب النبي.** عند نوح أربع مراحل:

   | المرحلة | دورها في القصة | عند نوح | الضوء والجو |
   |---|---|---|---|
   | ١ | البداية والتمهيد | الألواح والسفينة تُبنى على الشاطئ | هادئ، غائم، محايد |
   | ٢ | الابتلاء أو الحدث الكبير | الطوفان: مطر وموج وبرق | أغمق نقطة في القصة |
   | ٣ | آية الله ورحمته | السفينة تطفو وتنجو والنوافذ مضيئة | ليل، ونور دافئ وسط الظلام |
   | ٤ | الخاتمة والسلام | على الجودي مع شروق ذهبي | ذهبي، صافٍ، مطمئن |

   أما باقي الأنبياء، فالنبي الذي قصته غنية بالأحداث يأخذ مراحل أكثر (موسى ٨، ويوسف ٧)، ومن ذُكر في القرآن بإيجاز يأخذ ثلاثًا أو أربعًا. المهم نفس القوس: بداية هادئة، ثم الأحداث، ثم أقوى لحظة، ثم خاتمة ذهبية.

3. **مشهد ثلاثي الأبعاد واقعي** مبني بالكود (three.js) على صور مرجعية يولّدها المالك، وليس الصور نفسها. فيه حركة حيّة: موج ومطر وضباب وذرات نور، وطفو خفيف، وعمق مع حركة الإصبع.
4. **تحوّل ناعم مدته ٢٫٤ ثانية** بين المراحل، بضغطة على المشهد أو على نقاط التنقل.
5. **تحت المشهد:** اسم المرحلة بالذهبي، وجملة قصيرة لا تزيد على ١٢ كلمة، والمرجع (سورة وآية أو تخريج الحديث)، وعدّاد «١ / عدد المراحل».
6. **بلا أي إنسان:** لا نبي ولا ملك ولا صحابي ولا قوم، ولا ظلال أو هيئات بشرية. الرموز والطبيعة فقط.
7. **باقي الصفحة كما هي:** البطاقة العلوية، ثم المشهد، ثم النبذة («اقرأ المزيد»)، ثم معرض الصور، ثم المحاضرات.

### قواعد ثابتة لكل الأنبياء

- **عدد المراحل حسب غنى القصة**، ولا تُضاف مرحلة لمجرد زيادة العدد. كل مرحلة لازم يكون لها نص ثابت من القرآن أو السنة الصحيحة.
- **مراحل «السماء» من حديث المعراج تبقى آخر مرحلة** عند الأنبياء الذين ورد ذكرهم فيه، لأنها خاتمة نورانية مناسبة.
- **المرحلة الأخيرة دائمًا ذهبية مطمئنة.** لا تنتهي قصة على هلاك أو عذاب. عذاب الأقوام يُرمز له بالجو فقط (ريح أو سحاب)، ثم تأتي النجاة.
- **لا شيء مخيف للأطفال:** الحيّة والحوت والريح كلها هادئة، ولا دماء ولا سكين ولا خراب فيه أجساد.
- **لا نص مكتوب داخل الصورة.** الكلام العربي (مثل «سلام» أو «اقرأ») يضيفه الكود بخط الرقعة، علشان يكون مضبوطًا.
- **لا صليب ولا أصنام بارزة ولا كائنات غيبية** (ملائكة، جن، شيطان). الوسوسة مثلًا تُرمز بضباب داكن فقط.

### من يدخل القالب

- **٢٠ نبيًّا** مكتوبين بالتفصيل تحت.
- **سيدنا نوح** هو المرجع نفسه، ولا يتغير.
- **ذو الكفل وإلياس واليسع عليهم السلام** لا يدخلون القالب. قرار الوالدة أن القرآن ذكر أسماءهم فقط، فيبقى لهم الرمز الموحد «نبيّ كريم» بمرحلة واحدة. عمل مراحل لهم يحتاج قرارًا جديدًا منها ومن الشيخ.
- **آدم وإدريس وهود وصالح** عندهم الآن مشهد مبني من الصور. بعد البناء على قالب نوح، يتحولون لمشهد ثلاثي الأبعاد زي نوح.

---

## ٢. طريقة توليد الصور المرجعية (مهمة لأحسن نتيجة)

1. **ولّد المرحلة ١ أولًا** إلى أن تعجبك تمامًا. هي التي تحدد العالم والكاميرا.
2. **لو المرحلة في نفس المكان** (البرومبت يبدأ بـ «The same…»): ارفع صورة المرحلة السابقة كمرجع (Image reference أو Edit)، واكتب في أول البرومبت:
   `Same scene, same camera angle and same composition as the reference image. Only change:`
   ثم اكتب برومبت المرحلة.
3. **لو المرحلة في مكان جديد:** ارفع صورة المرحلة السابقة كمرجع للأسلوب فقط، واكتب في أول البرومبت:
   `Same art style, color grading and lighting quality as the reference image, new location:`
   بهذا تبقى الحكاية متصلة حتى لو تغيّر المكان أو الرمز.
4. **المقاس 16:9 أفقي**، ويفضّل ٢٧٥٢×١٥٣٦ زي صور نوح. لو الأداة تعطي مربعًا فقط، فليكن ٢٠٤٨×٢٠٤٨ والرمز في المنتصف.
5. **الصق «كتلة الأسلوب» في آخر كل برومبت**، ثم «الممنوعات» لو الأداة فيها خانة Negative prompt. لو مفيش خانة، ضيف في الآخر سطر `Absolutely no people`.
6. **احفظ الصور** في `app/public/ref/` بالاسم `<id>1.jpg`، `<id>2.jpg`… بنفس ترتيب المراحل (مثلًا `yunus1.jpg`). المجلد ده غير مرفوع على GitHub، وده المقصود.
7. **فيديو قصير اختياري** (زي `N3.mp4` عند نوح) لمرحلة فيها حركة قوية، مثل الموج أو الريح أو الماء، يساعدني أضبط الحركة.

### كتلة الأسلوب (تُلصق في آخر كل برومبت)

```
Cinematic photorealistic matte painting, epic wide establishing shot, ancient Middle-East setting, volumetric light, atmospheric depth and haze, rich film color grading, highly detailed textures (wood, stone, sand, water), one clear main subject in the center third, calm and awe-inspiring mood suitable for children, 16:9, 8k
```

### الممنوعات (Negative prompt)

```
people, person, human, man, woman, child, face, hands, body, silhouette, crowd, figure, prophet, angel, wings, demon, ghost, skull, blood, weapon, knife, cross, idol statue, text, letters, writing, watermark, logo, cartoon, anime, scary, horror, gore, halo, dove, sphinx, pharaoh statue, hieroglyphs, pyramids
```

---

## ٣. الأنبياء بالترتيب

لكل نبي:
- **الرمز الأساسي:** الشيء الثابت في المراحل الأربع.
- **العالم:** المكان الذي تجري فيه القصة.

ولكل مرحلة:
- **الجملة والمرجع:** ما يظهر تحت المشهد.
- **البرومبت:** لتوليد الصورة المرجعية.
- **النتيجة النهائية:** ما سيراه الطفل في المشهد ثلاثي الأبعاد بعد البناء.

---

### ١) سيدنا آدم عليه السلام

**الرمز الأساسي:** الشجرة.
**العالم:** تلّ واسع، أرضه طين بألوان متعددة.

**المرحلة ١: الطين**
- **الجملة:** خلق الله سيدنا آدم بيده من طين. (ص: ٧١، ٧٥)
- **البرومبت:**
  ```
  A wide gentle hill of rich earth made of many soil colors (red, white, ochre, dark brown) blending together, smooth wet clay surface glistening, one young slender tree sapling on the hilltop, soft pale dawn light falling from above in a single gentle beam, quiet mist in the valley
  ```
- **النتيجة النهائية:** تلّ من الطين بألوان الأرض كلها، يلمع برطوبة خفيفة، وعليه شتلة صغيرة. شعاع نور هادئ ينزل من فوق، وذرات تراب ذهبية تطفو ببطء.

**المرحلة ٢: الأسماء**
- **الجملة:** وعلّم الله سيدنا آدم الأسماء كلها. (البقرة: ٣١)
- **البرومبت:**
  ```
  The same hill and the same tree now grown taller, hundreds of tiny glowing golden light particles spiraling around the tree like a gentle galaxy, each particle a small sparkle, deep blue twilight sky, warm golden rim light
  ```
- **النتيجة النهائية:** الشتلة كبرت. حولها دوامة من مئات النقاط الذهبية المضيئة تدور ببطء، كأنها أسماء الأشياء كلها، ثم تهدأ وتلمع.

**المرحلة ٣: الشجرة**
- **الجملة:** نهاه الله عن شجرة، فوسوس له الشيطان، فنسي وأكل منها. (البقرة: ٣٥-٣٦، طه: ١١٥-١٢١)
- **البرومبت:**
  ```
  The same hill, the tree now full-grown and majestic with dense leaves (no visible fruit type), a thin formless dark smoky mist curling at the base of the tree, light dimmed to a cool dusk, a few leaves drifting down in the wind
  ```
- **النتيجة النهائية:** الشجرة كاملة. ضباب داكن رفيع يلتف عند جذعها، والضوء يبهت، وأوراق قليلة تتساقط. لحظة صامتة، بلا أي هيئة للشيطان، ونوع الشجرة غير محدد.

**المرحلة ٤: التوبة والهبوط إلى الأرض**
- **الجملة:** ﴿فَتَلَقَّىٰ آدَمُ مِن رَّبِّهِ كَلِمَاتٍ فَتَابَ عَلَيْهِ﴾ (البقرة: ٣٦-٣٧، الأعراف: ٢٣-٢٤)
- **البرومبت:**
  ```
  The same tree, the dark mist fully dissolved, a broad soft column of golden light descending onto the wide green earth below the hill, sunrise breaking on the horizon, peaceful, hopeful
  ```
- **النتيجة النهائية:** الضباب يختفي، وعمود نور ذهبي واسع ينزل على الأرض الخضراء الواسعة تحت التل (لا على الشجرة) مع شروق الشمس. الخاتمة نور التوبة، لا المعصية.

**المرحلة ٥: السماء الأولى**
- **الجملة:** لقيه النبي ﷺ في السماء الدنيا ليلة المعراج، فرحّب به ودعا له بخير. (صحيح البخاري ٣٢٠٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up into a deep clear night sky: seven faint soft horizontal bands of light high in the sky, no domes or rings, the first band slightly brighter and warm gold, soft golden dawn glow on the horizon, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد ببطء للسماء، فتظهر سبعة خطوط أفقية خافتة من النور، بلا قباب ولا حلقات، والخط الأول أكثر لمعانًا بالذهبي. خاتمة ذهبية هادئة.

---

### ٢) سيدنا إدريس عليه السلام

**الرمز الأساسي:** نجم عالٍ فوق قمة جبل.
**العالم:** هضبة جبلية حجرية تحت سماء الليل.
**ملاحظة:** لا قلم ولا سلّم إلى السماء، حسب ملاحظة الشيخ.

**المرحلة ١: الصدق**
- **الجملة:** كان سيدنا إدريس صدّيقًا نبيًّا. (مريم: ٥٦)
- **البرومبت:**
  ```
  A quiet stone mountain plateau at night, a single small oil lamp glowing steadily on a flat rock, its warm light perfectly still and clear, vast starry sky above, distant mountain peak, calm
  ```
- **النتيجة النهائية:** هضبة حجرية في الليل، وعليها مصباح زيت واحد، لهبه ثابت لا يرتعش، يرمز للصدق. فوقها سماء نجوم واسعة.

**المرحلة ٢: الصبر**
- **الجملة:** وكان من الصابرين الصالحين. (الأنبياء: ٨٥-٨٦)
- **البرومبت:**
  ```
  The same plateau and lamp, an ancient wooden hourglass standing beside the lamp with golden sand slowly falling, star trails circling in the sky showing long time passing, cool blue night
  ```
- **النتيجة النهائية:** بجوار المصباح ساعة رملية، رملها الذهبي ينزل ببطء، والنجوم تدور في السماء علامة على طول الزمن والصبر.

**المرحلة ٣: المكان العليّ**
- **الجملة:** ورفعه الله مكانًا عليًّا. (مريم: ٥٧)
- **البرومبت:**
  ```
  The same plateau, one brilliant star rising high above the mountain peak, much brighter than all other stars, its soft rays reaching down to the lamp, deep indigo sky turning lighter
  ```
- **النتيجة النهائية:** نجم واحد يصعد عاليًا فوق القمة، أكثر لمعانًا من كل النجوم، وأشعته الهادئة تصل للمصباح.

**المرحلة ٤: السماء الرابعة**
- **الجملة:** لقيه النبي ﷺ في السماء الرابعة ليلة المعراج، فرحّب به ودعا له بخير. (صحيح البخاري ٣٢٠٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up from the same plateau: seven faint soft horizontal bands of light high in the sky, no domes or rings, the fourth slightly brighter and warm gold, soft golden dawn on the horizon, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد ببطء، فتظهر سبعة خطوط أفقية خافتة من النور، بلا قباب ولا حلقات، والرابع أكثر لمعانًا بالذهبي. الخاتمة ذهبية هادئة.

---

### ٣) سيدنا هود عليه السلام

**الرمز الأساسي:** أعمدة إرم.
**العالم:** صحراء رملية واسعة (صورة `Hood3.jpg` مرجع ممتاز للأسلوب).

**المرحلة ١: إرم ذات العماد**
- **الجملة:** قوم عاد بنوا مباني عالية وكانوا أقوياء. (الفجر: ٦-٨، الشعراء: ١٢٨-١٣٠)
- **البرومبت:**
  ```
  Colossal ancient carved stone columns and tall buildings rising from golden desert dunes, bright clear afternoon sun, sharp shadows, grand and powerful, empty of any people
  ```
- **النتيجة النهائية:** أعمدة حجرية ضخمة منحوتة وسط الكثبان تحت شمس العصر الساطعة، تعطي إحساس القوة والعظمة.

**المرحلة ٢: السحاب**
- **الجملة:** رأوا سحابًا فظنوه مطرًا لهم. (الأحقاف: ٢٤)
- **البرومبت:**
  ```
  The same columns, a huge dark towering cloud approaching across the desert from the horizon, looking like a rain cloud, its shadow sweeping over the dunes, light turning orange-grey
  ```
- **النتيجة النهائية:** سحابة ضخمة داكنة تقترب من الأفق، وظلها يزحف على الرمل، والضوء يتحول لبرتقالي رمادي.

**المرحلة ٣: الريح**
- **الجملة:** فكانت ريحًا شديدة بأمر الله. (الأحقاف: ٢٤-٢٥، الحاقة: ٦-٧)
- **البرومبت:**
  ```
  The same columns, a powerful swirling wind of sand and golden dust spiraling between the columns in a graceful S-shaped vortex, sand streaming sideways, dramatic but not frightening, dusky violet sky
  ```
- **النتيجة النهائية:** ريح قوية من الرمل والغبار الذهبي تلتف بين الأعمدة في دوامة انسيابية. فيها رهبة لكنها غير مخيفة، ولا تظهر أجساد ولا دمار.

**المرحلة ٤: النجاة**
- **الجملة:** ونجّى الله سيدنا هودًا والمؤمنين برحمته. (هود: ٥٨)
- **البرومبت:**
  ```
  The same desert after the storm, wind gone, sand settled smoothly over the columns' bases, calm golden sunrise, a line of small warm glowing lights moving away along a safe path across the dunes toward the light
  ```
- **النتيجة النهائية:** الريح تهدأ والرمل يستقر. يطلع شروق ذهبي، وصف من أنوار صغيرة دافئة يمشي في طريق آمن نحو الضوء، رمزًا للمؤمنين الناجين.

---

### ٤) سيدنا صالح عليه السلام

**الرمز الأساسي:** البيوت المنحوتة في الجبل.
**العالم:** وادٍ صخري ذهبي.
**ملاحظة:** الناقة لا تخرج من الصخرة، ولا يُرسم العقر ولا القوم.

**المرحلة ١: بيوت الجبال**
- **الجملة:** قوم ثمود نحتوا بيوتهم في الجبال. (الشعراء: ١٤٩، الأعراف: ٧٤)
- **البرومبت:**
  ```
  Monumental facades of houses carved directly into tall sandstone cliffs, ornate doorways, golden desert valley floor, warm late-morning light, empty of people
  ```
- **النتيجة النهائية:** واجهات بيوت منحوتة في صخر وردي ذهبي، بأبواب مزخرفة، في وادٍ هادئ.

**المرحلة ٢: ناقة الله**
- **الجملة:** قال سيدنا صالح: ﴿هَٰذِهِ نَاقَةُ اللَّهِ لَكُمْ آيَةً﴾ (الأعراف: ٧٣، هود: ٦٤)
- **البرومبت:**
  ```
  The same carved cliffs, one majestic healthy she-camel standing calmly in the valley in front of the cliffs, warm sunlight rim light on her, gentle breeze, peaceful
  ```
- **النتيجة النهائية:** ناقة عظيمة واقفة بهدوء أمام البيوت، وضوء الشمس الدافئ على حوافها. تظهر واقفة فعلًا، لا خارجة من الصخر.

**المرحلة ٣: قسمة الماء**
- **الجملة:** لها يوم تشرب فيه، ولهم يوم. (الشعراء: ١٥٥، القمر: ٢٨)
- **البرومبت:**
  ```
  The same valley, an old stone well with clear water, the she-camel drinking peacefully from a stone trough beside it, the sun moving across the sky marking the day, reflections shimmering on the water
  ```
- **النتيجة النهائية:** بئر حجرية وماء صافٍ، والناقة تشرب بهدوء، والشمس تتحرك في السماء علامة على «اليوم».

**المرحلة ٤: النجاة** (نص جديد، راجعه الشيخ)
- **الجملة:** ﴿فَلَمَّا جَاءَ أَمْرُنَا نَجَّيْنَا صَالِحًا وَالَّذِينَ آمَنُوا مَعَهُ بِرَحْمَةٍ مِّنَّا﴾ (هود: ٦٦)
- **البرومبت:**
  ```
  The same carved cliffs at dawn, empty and silent, a line of small warm glowing lights walking away along a path out of the valley toward a golden sunrise
  ```
- **النتيجة النهائية:** فجر ذهبي، والبيوت صامتة فارغة، وأنوار صغيرة تخرج من الوادي نحو الشروق. نجاة بلا مشهد عذاب.

---

### ٥) سيدنا إبراهيم عليه السلام

**الرمز الأساسي:** وادٍ صحراوي واحد تتغير سماؤه، ثم تظهر فيه قواعد البيت.

**المرحلة ١: الكوكب**
- **الجملة:** رأى كوكبًا يغيب فقال: ﴿لَا أُحِبُّ الْآفِلِينَ﴾ (الأنعام: ٧٦)
- **البرومبت:**
  ```
  A vast quiet desert valley at night, one bright planet-like star low above the western mountains about to set, deep navy sky full of faint stars, cool blue moonless night
  ```
- **النتيجة النهائية:** وادٍ صحراوي في الليل، وكوكب لامع ينزل ببطء خلف الجبال حتى يغيب.

**المرحلة ٢: القمر**
- **الجملة:** والقمر يغيب، والشمس تغيب. (الأنعام: ٧٧-٧٨)
- **البرومبت:**
  ```
  The same valley, a large bright full moon setting behind the mountains, then the sky transitions to a large sun setting in orange — show the moon setting on one side and a fading sunset glow on the other
  ```
- **النتيجة النهائية:** القمر يغيب، ثم الشمس تغيب في برتقالي هادئ. كل ما يغيب لا يستحق العبادة.

**المرحلة ٣: النار بردًا**
- **الجملة:** قال الله تعالى: ﴿يَا نَارُ كُونِي بَرْدًا وَسَلَامًا عَلَىٰ إِبْرَاهِيمَ﴾ (الأنبياء: ٦٩)
- **البرومبت:**
  ```
  The same valley at night, a great fire burning in the center, its flames gradually turning from orange to soft cool white-blue light, gentle and calm, cool mist around it, no flowers, nothing inside the fire
  ```
- **النتيجة النهائية:** نار كبيرة في وسط الوادي، لهبها يتحول تدريجيًّا من برتقالي إلى ضوء أبيض مزرق بارد وهادئ، وحوله ضباب بارد. بلا زهور، ولا أحد داخل النار.

**المرحلة ٤: الكعبة**
- **الجملة:** ورفع القواعد من البيت مع ابنه سيدنا إسماعيل. (البقرة: ١٢٧)
- **البرومبت:**
  ```
  A different, barren valley in Makkah surrounded by dark rocky mountains, the stone foundations of a sacred house being raised, neat rows of large stones, low partially built walls, golden sunrise light, no black cloth, no modern buildings
  ```
- **النتيجة النهائية:** المشهد ينتقل لوادٍ آخر هو وادي مكة، وقواعد البيت الحجرية ترتفع صفًّا صفًّا وحوله الجبال، مع شروق ذهبي على الحجارة.

**المرحلة ٥: الأذان بالحج** (نص جديد، راجعه الشيخ)
- **الجملة:** قال الله لسيدنا إبراهيم: ﴿وَأَذِّن فِي النَّاسِ بِالْحَجِّ يَأْتُوكَ رِجَالًا﴾ (الحج: ٢٦-٢٧)
- **البرومبت:**
  ```
  The same Makkah valley seen from high above at dusk, the finished sacred house small in the center, many thin glowing golden paths of light winding toward it from every direction through the distant mountains and deserts, a simple ancient stone house, no black cloth, no modern mosque, no minarets
  ```
- **النتيجة النهائية:** من فوق، الوادي والبيت في المنتصف، وخيوط نور ذهبية كثيرة تأتي إليه من كل الجهات عبر الجبال والصحارى، رمزًا لمن يأتون للحج من كل فج.

**المرحلة ٦: السماء السابعة**
- **الجملة:** لقيه النبي ﷺ في السماء السابعة ليلة المعراج مُسنِدًا ظهره إلى البيت المعمور. (صحيح البخاري ٣٢٠٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up into a deep clear night sky: seven faint soft horizontal bands of light high in the sky, no domes or rings, the seventh band slightly brighter and warm gold, soft golden dawn glow on the horizon, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد ببطء للسماء، فتظهر سبعة خطوط أفقية خافتة من النور، بلا قباب ولا حلقات، والخط السابع أكثر لمعانًا بالذهبي. خاتمة ذهبية هادئة.

---

### ٦) سيدنا لوط عليه السلام

**الرمز الأساسي:** طريق يبدأ من المدينة وينتهي عند الشروق.
**العالم:** طرف مدينة قديمة، ثم طريق صحراوي.

**المرحلة ١: النصيحة**
- **الجملة:** نصح سيدنا لوط قومه أن يتركوا المنكر. (الشعراء: ١٦٠-١٦٥)
- **البرومبت:**
  ```
  The edge of an ancient walled city at dusk, dark heavy sky over the city, a single warm lantern hanging on a gate at the start of a road, its light pushing back the darkness
  ```
- **النتيجة النهائية:** فانوس واحد دافئ على بوابة في طرف مدينة سماؤها ثقيلة، ونوره يدفع الظلام. يرمز للنصيحة.

**المرحلة ٢: السير ليلًا**
- **الجملة:** أمره الله أن يخرج بأهله في الليل. (هود: ٨١، الحجر: ٦٥)
- **البرومبت:**
  ```
  The same road leaving the city gate into the open desert at night, lit by a silver crescent moon, the lantern now further along the road, long road stretching into the distance
  ```
- **النتيجة النهائية:** الطريق يخرج من البوابة إلى الصحراء تحت هلال فضي، والفانوس أصبح بعيدًا على الطريق.

**المرحلة ٣: إلى الأمام**
- **الجملة:** وأُمروا: ﴿وَلَا يَلْتَفِتْ مِنكُمْ أَحَدٌ وَامْضُوا حَيْثُ تُؤْمَرُونَ﴾ (الحجر: ٦٥)
- **البرومبت:**
  ```
  The same desert road under moonlight, a trail of fresh footprints in the sand all pointing forward away from the city, the city far behind and faded in darkness, the horizon ahead beginning to lighten
  ```
- **النتيجة النهائية:** آثار أقدام في الرمل كلها متجهة للأمام، والمدينة بعيدة خلفها في الظلام، والأفق أمامها يبدأ يفتح.

**المرحلة ٤: الصبح**
- **الجملة:** قالت الملائكة: ﴿أَلَيْسَ الصُّبْحُ بِقَرِيبٍ﴾ (هود: ٨١)
- **البرومبت:**
  ```
  The same desert road reaching a hilltop, a brilliant golden sunrise filling the sky ahead, warm light on the sand, the footprints leading into the light, peaceful and safe
  ```
- **النتيجة النهائية:** الطريق يصل لقمة تل، وشروق ذهبي يملأ السماء، والآثار تدخل في النور.

---

### ٧) سيدنا إسماعيل عليه السلام

**الرمز الأساسي:** وادي مكة.
**العالم:** وادٍ بين جبال، فيه تلّان صغيران (الصفا والمروة).
**ملاحظة:** لا سكين ولا مشهد ذبح، الكبش فقط.

**المرحلة ١: الوادي** (نص جديد، راجعه الشيخ)
- **الجملة:** دعا سيدنا إبراهيم: ﴿رَبَّنَا إِنِّي أَسْكَنتُ مِن ذُرِّيَّتِي بِوَادٍ غَيْرِ ذِي زَرْعٍ﴾ (إبراهيم: ٣٧)
- **البرومبت:**
  ```
  A barren dry valley between dark rocky mountains, no plants at all, two small rocky hills facing each other across the valley floor, harsh midday sun, heat haze, silent and empty
  ```
- **النتيجة النهائية:** وادٍ جاف بلا نبات بين جبال داكنة، وتلّان صغيران متقابلان، وحر وسراب.

**المرحلة ٢: زمزم**
- **الجملة:** سعت أمه السيدة هاجر رضي الله عنها، ففجّر الله لهما زمزم. (صحيح البخاري ٣٣٦٤)
- **البرومبت:**
  ```
  The same valley, a faint glowing path traced between the two hills, and in the valley floor fresh clear water bursting up from the sand, sparkling in the sunlight, a small pool forming
  ```
- **النتيجة النهائية:** خط نور خفيف بين التلّين يرمز للسعي، ثم ماء صافٍ يتفجر من الرمل ويلمع ويتجمع. الحركة هنا مهمة: الماء يفور حيًّا.

**المرحلة ٣: الذبح العظيم**
- **الجملة:** صبر وأطاع، ففداه الله بذبح عظيم. (الصافات: ١٠٢-١٠٧)
- **البرومبت:**
  ```
  The same mountains, on a rocky slope a magnificent ram with large curled horns standing calmly, soft golden light around it, early morning, peaceful
  ```
- **النتيجة النهائية:** كبش عظيم بقرون ملتفة واقف بهدوء على سفح الجبل، وحوله نور ذهبي خفيف.

**المرحلة ٤: بناء الكعبة**
- **الجملة:** رفع قواعد البيت مع أبيه سيدنا إبراهيم. (البقرة: ١٢٧)
- **البرومبت:**
  ```
  The same valley, now with the small spring visible, the stone foundations of a sacred house rising near it, rows of large stones, low partially built walls, golden sunrise over the mountains, no black cloth, no modern buildings
  ```
- **النتيجة النهائية:** نفس الوادي، لكن فيه الماء الآن، وبجواره قواعد البيت ترتفع مع شروق ذهبي. الخاتمة الوادي الذي كان جافًّا وأصبح عامرًا.

---

### ٨) سيدنا إسحاق عليه السلام

**الرمز الأساسي:** بذرة تصير شجرة فروعها نجوم.
**العالم:** أرض هادئة عند الغروب.
**ملاحظة:** لا ضيوف ولا ملائكة.

**المرحلة ١: البشارة**
- **الجملة:** بشّر الله سيدنا إبراهيم والسيدة سارة رضي الله عنها بسيدنا إسحاق. (هود: ٧١)
- **البرومبت:**
  ```
  A calm open land at dusk, a single glowing seed of light resting in dark soil in the center, soft warm light radiating from it, violet and amber sky
  ```
- **النتيجة النهائية:** بذرة مضيئة في تربة داكنة عند الغروب، تنبض بنور دافئ.

**المرحلة ٢: نبيًّا من الصالحين** (نص جديد، راجعه الشيخ)
- **الجملة:** ﴿وَبَشَّرْنَاهُ بِإِسْحَاقَ نَبِيًّا مِّنَ الصَّالِحِينَ﴾ (الصافات: ١١٢)
- **البرومبت:**
  ```
  The same place, the seed has grown into a strong young tree with a straight glowing trunk, fresh green leaves catching golden light, twilight
  ```
- **النتيجة النهائية:** البذرة كبرت وأصبحت شجرة شابة جذعها مستقيم ومضيء.

**المرحلة ٣: ومن ورائه يعقوب**
- **الجملة:** وبشّرهما الله أيضًا بسيدنا يعقوب ابنِ سيدنا إسحاق. (هود: ٧١)
- **البرومبت:**
  ```
  The same tree, one new strong branch sprouting upward with a bright point of light at its tip, early night sky with first stars appearing
  ```
- **النتيجة النهائية:** فرع جديد قوي يطلع من الشجرة، وفي طرفه نقطة نور لامعة، وأول النجوم تظهر.

**المرحلة ٤: شجرة النجوم**
- **الجملة:** ومن ذرية سيدنا إسحاق جاء أنبياء كثيرون، كسادتنا يعقوب ويوسف وموسى عليهم السلام. (الأنعام: ٨٤، العنكبوت: ٢٧)
- **البرومبت:**
  ```
  The same tree now grand and wide, every branch tip ending in a glowing golden star, the tree merging with a starry sky, golden dawn glow at the horizon, majestic
  ```
- **النتيجة النهائية:** شجرة كبيرة، كل فرع فيها ينتهي بنجمة ذهبية، وتندمج مع السماء، وفجر ذهبي في الأفق.

---

### ٩) سيدنا يعقوب عليه السلام

**الرمز الأساسي:** بيت صغير بنافذة ومصباح.
**العالم:** بادية هادئة.
**ملاحظة:** لا تُرسم يدان، والدعاء يُرمز له بنور يصعد.

**المرحلة ١: الحزن**
- **الجملة:** حزن على سيدنا يوسف وقال: ﴿فَصَبْرٌ جَمِيلٌ﴾ (يوسف: ٨٣-٨٤)
- **البرومبت:**
  ```
  A small ancient stone house in a quiet countryside at night, gentle rain, one window glowing with a dim lamp, raindrops on the window like tears, cool blue tones, melancholic but calm
  ```
- **النتيجة النهائية:** بيت حجري صغير في الليل، ومطر خفيف، ونافذة فيها مصباح خافت، والقطرات على الزجاج كالدموع.

**المرحلة ٢: الشكوى إلى الله**
- **الجملة:** قال: ﴿إِنَّمَا أَشْكُو بَثِّي وَحُزْنِي إِلَى اللَّهِ﴾ (يوسف: ٨٦)
- **البرومبت:**
  ```
  The same house, the rain stopping, a soft column of light rising from the glowing window straight up into the night sky, clouds parting to reveal stars
  ```
- **النتيجة النهائية:** المطر يهدأ، وعمود نور يصعد من النافذة إلى السماء، والسحاب ينفتح عن النجوم.

**المرحلة ٣: القميص**
- **الجملة:** أُلقي قميص سيدنا يوسف على وجهه. (يوسف: ٩٣، ٩٦)
- **البرومبت:**
  ```
  The same house at first light, a simple ancient linen shirt resting on the doorstep glowing faintly, a gentle breeze with golden particles, dew on the grass
  ```
- **النتيجة النهائية:** قميص بسيط من الكتان على عتبة الباب، فيه لمعة خفيفة، ونسيم بذرات ذهبية.

**المرحلة ٤: عاد بصيرًا**
- **الجملة:** فعاد بصيرًا بفضل الله. (يوسف: ٩٦)
- **البرومبت:**
  ```
  The same house in a brilliant clear golden morning, the window wide open, sunlight flooding everything, vivid colors, green fields, crystal clear air, joyful
  ```
- **النتيجة النهائية:** صباح ذهبي صافٍ، والنافذة مفتوحة، والألوان تنتقل فجأة من الباهت إلى الزاهي، رمزًا لعودة البصر.

---

### ١٠) سيدنا يوسف عليه السلام

**الرمز الأساسي:** الأحد عشر كوكبًا والشمس والقمر.
**العالم:** سماء صحراء، ثم أرض مصر.
**ملاحظة:** لا يُرسم السجود، والكواكب نقاط مضيئة بلا حلقات.

**المرحلة ١: الرؤيا**
- **الجملة:** رأى أحد عشر كوكبًا والشمس والقمر. (يوسف: ٤)
- **البرومبت:**
  ```
  A dreamlike night sky over a quiet desert, exactly eleven bright glowing stars arranged in a gentle arc, with a radiant sun and a luminous moon together in the sky, soft ethereal glow, magical but realistic
  ```
- **النتيجة النهائية:** سماء حالمة فيها أحد عشر كوكبًا مضيئًا على قوس، ومعها الشمس والقمر في نفس السماء.

**المرحلة ٢: البئر**
- **الجملة:** ألقاه إخوته في البئر، والله معه. (يوسف: ١٥)
- **البرومبت:**
  ```
  An old stone well in the open desert at dusk, looking slightly down into it, a warm gentle light glowing from inside the well, the eleven stars faint in the sky above
  ```
- **النتيجة النهائية:** بئر حجرية في الصحراء عند الغروب، ومن داخلها نور دافئ، يعني أن الله معه. الكواكب باهتة في السماء.

**المرحلة ٣: السجن** (نص جديد، راجعه الشيخ)
- **الجملة:** قال سيدنا يوسف: ﴿رَبِّ السِّجْنُ أَحَبُّ إِلَيَّ مِمَّا يَدْعُونَنِي إِلَيْهِ﴾ (يوسف: ٣٣)
- **البرومبت:**
  ```
  An empty ancient stone prison cell in Egypt at night, rough walls, a small high window with a single beam of silver moonlight falling onto the floor, a small oil lamp, calm and patient, no people
  ```
- **النتيجة النهائية:** زنزانة حجرية فارغة، وشعاع قمر واحد من نافذة صغيرة عالية، ومصباح صغير. صبر هادئ.

**المرحلة ٤: السنابل السبع**
- **الجملة:** فسّر رؤيا الملك: سبع سنين خير، فادّخروا القمح في سنابله. (يوسف: ٤٣-٤٩)
- **البرومبت:**
  ```
  Lush golden wheat fields along a great river in ancient Egypt, seven tall full golden ears of wheat in the foreground, large mud-brick granaries filled with grain behind, warm abundant sunlight
  ```
- **النتيجة النهائية:** حقول قمح ذهبية بجوار النيل، وسبع سنابل ممتلئة في المقدمة، ومخازن غلال كبيرة خلفها.

**المرحلة ٥: خزائن الأرض** (نص جديد، راجعه الشيخ)
- **الجملة:** قال سيدنا يوسف للملك: ﴿اجْعَلْنِي عَلَىٰ خَزَائِنِ الْأَرْضِ ۖ إِنِّي حَفِيظٌ عَلِيمٌ﴾ (يوسف: ٥٤-٥٥)
- **البرومبت:**
  ```
  Inside vast ancient mud-brick granaries, huge orderly mounds of golden grain and sealed storage jars in long rows, shafts of warm light from roof openings, abundance and order, no statues or hieroglyphs
  ```
- **النتيجة النهائية:** مخازن غلال واسعة، وتلال قمح ذهبية وجرار مختومة في صفوف منظمة، وأشعة دافئة من فتحات السقف. أمانة وحفظ وقت الشدة.

**المرحلة ٦: تحققت الرؤيا**
- **الجملة:** قال سيدنا يوسف: ﴿هَٰذَا تَأْوِيلُ رُؤْيَايَ مِن قَبْلُ قَدْ جَعَلَهَا رَبِّي حَقًّا﴾ (يوسف: ١٠٠)
- **البرومبت:**
  ```
  Ancient Egyptian palace terrace at golden dusk overlooking the river, the eleven stars, the sun and the moon now shining together brightly in the sky above, warm golden glow, triumphant and peaceful
  ```
- **النتيجة النهائية:** نفس الكواكب والشمس والقمر تتوهج معًا فوق مصر في غروب ذهبي. الرؤيا التي بدأت بها القصة تحققت.

**المرحلة ٧: السماء الثالثة**
- **الجملة:** لقيه النبي ﷺ في السماء الثالثة ليلة المعراج، وقد أُعطي شطر الحُسن. (صحيح البخاري ٣٢٠٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up into a deep clear night sky: seven faint soft horizontal bands of light high in the sky, no domes or rings, the third band slightly brighter and warm gold, soft golden dawn glow on the horizon, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد ببطء للسماء، فتظهر سبعة خطوط أفقية خافتة من النور، بلا قباب ولا حلقات، والخط الثالث أكثر لمعانًا بالذهبي. خاتمة ذهبية هادئة.

---

### ١١) سيدنا أيوب عليه السلام

**الرمز الأساسي:** بقعة أرض جافة تتحول إلى عين ماء.
**العالم:** أرض قاحلة.

**المرحلة ١: الدعاء**
- **الجملة:** دعا ربه: ﴿أَنِّي مَسَّنِيَ الضُّرُّ وَأَنتَ أَرْحَمُ الرَّاحِمِينَ﴾ (الأنبياء: ٨٣)
- **البرومبت:**
  ```
  A dry cracked barren land at dusk, a few withered bushes, one small lamp on a rock, a thin column of light rising from it into the dim sky, quiet and patient
  ```
- **النتيجة النهائية:** أرض متشققة جافة، ومصباح صغير، ونور رفيع يصعد للسماء. صبر هادئ بلا وصف للمرض.

**المرحلة ٢: اركض برجلك**
- **الجملة:** قال الله له: ﴿ارْكُضْ بِرِجْلِكَ﴾ (ص: ٤٢)
- **البرومبت:**
  ```
  The same cracked ground, close view of a single fresh footprint pressed into the dry earth, faint golden light glowing through the cracks around it
  ```
- **النتيجة النهائية:** أثر قدم واحد في الأرض الجافة، ومن الشقوق حوله يبدأ نور ذهبي يلمع.

**المرحلة ٣: عين الماء**
- **الجملة:** فنبع ماء بارد فيه الشفاء. (ص: ٤٢)
- **البرومبت:**
  ```
  The same spot, cool crystal-clear water springing up from the ground where the footprint was, splashing gently, forming a pure clear pool, fresh cool blue light
  ```
- **النتيجة النهائية:** ماء صافٍ بارد ينبع من مكان الأثر ويتجمع في بركة، بإضاءة زرقاء منعشة. حركة الماء حية.

**المرحلة ٤: عاد أهله**
- **الجملة:** ووهب الله له أهله ومثلهم معهم. (ص: ٤٣، الأنبياء: ٨٤)
- **البرومبت:**
  ```
  The same place transformed into a green oasis around the spring, flowers and grass, golden sunset, many warm glowing lights gathering around the spring like a family, joyful and peaceful
  ```
- **النتيجة النهائية:** المكان أصبح واحة خضراء حول العين، وأنوار دافئة كثيرة تتجمع حولها رمزًا للأهل، في غروب ذهبي.

---

### ١٢) سيدنا شعيب عليه السلام

**الرمز الأساسي:** الميزان.
**العالم:** سوق مدين القديم.

**المرحلة ١: الغش**
- **الجملة:** كان قومه ينقصون الكيل والميزان. (هود: ٨٤)
- **البرومبت:**
  ```
  An ancient empty market street in Madyan, stone stalls with sacks of grain, a large bronze balance scale in the center clearly tilted to one side, dim greyish light, dusty air
  ```
- **النتيجة النهائية:** سوق قديم فارغ، وميزان نحاسي كبير مائل لجهة واحدة، وضوء رمادي باهت.

**المرحلة ٢: العدل**
- **الجملة:** قال لقومه: ﴿أَوْفُوا الْمِكْيَالَ وَالْمِيزَانَ بِالْقِسْطِ﴾ (هود: ٨٥)
- **البرومبت:**
  ```
  The same market, the bronze scale now perfectly balanced and level, warm clear light falling on it, the dust settling
  ```
- **النتيجة النهائية:** الميزان يعتدل ببطء ويثبت متوازنًا، والضوء يصفى.

**المرحلة ٣: الإصلاح**
- **الجملة:** قال: ﴿إِنْ أُرِيدُ إِلَّا الْإِصْلَاحَ مَا اسْتَطَعْتُ﴾ (هود: ٨٨)
- **البرومبت:**
  ```
  The same market, soft rays of golden light streaming down onto the balanced scale and spreading across the street, everything looking clean and orderly
  ```
- **النتيجة النهائية:** أشعة نور ذهبية تنزل على الميزان وتنتشر في السوق كله.

**المرحلة ٤: النجاة** (نص جديد، راجعه الشيخ)
- **الجملة:** ﴿وَلَمَّا جَاءَ أَمْرُنَا نَجَّيْنَا شُعَيْبًا وَالَّذِينَ آمَنُوا مَعَهُ بِرَحْمَةٍ مِّنَّا﴾ (هود: ٩٤)
- **البرومبت:**
  ```
  A road leading out of the town of Madyan at golden sunrise, the balance scale standing on a stone at the roadside, a line of small warm lights walking away toward the light
  ```
- **النتيجة النهائية:** طريق خارج مدين مع شروق ذهبي، والميزان على حجر بجوار الطريق، وأنوار صغيرة تمشي نحو الضوء.

---

### ١٣) سيدنا موسى عليه السلام

**الرمز الأساسي:** العصا.
**العالم:** وادٍ جبلي، ثم شاطئ البحر.
**ملاحظة:** الحيّة هادئة غير مخيفة.

**المرحلة ١: النار عند الطور** (نص جديد، راجعه الشيخ)
- **الجملة:** قال سيدنا موسى لأهله: ﴿إِنِّي آنَسْتُ نَارًا﴾ (طه: ١٠، القصص: ٢٩)
- **البرومبت:**
  ```
  A dark cold desert at night near a great mountain, far away on the mountainside a small warm fire glowing, a long winding path leading toward it, vast starry sky
  ```
- **النتيجة النهائية:** صحراء باردة مظلمة قرب جبل عظيم، ونار صغيرة دافئة بعيدة على سفح الجبل، وطريق متعرج يقود إليها. النار تبقى بعيدة دائمًا.

**المرحلة ٢: العصا**
- **الجملة:** قال الله تعالى: ﴿وَمَا تِلْكَ بِيَمِينِكَ يَا مُوسَىٰ﴾ (طه: ١٧-١٨)
- **البرومبت:**
  ```
  A quiet sacred mountain valley at night, a simple wooden shepherd's staff standing upright planted in the ground on a flat rock, a small distant fire glowing far on the mountainside, starry sky
  ```
- **النتيجة النهائية:** عصا خشبية بسيطة قائمة في الوادي، ونار صغيرة بعيدة على الجبل.

**المرحلة ٣: حيّة تسعى**
- **الجملة:** ﴿فَأَلْقَاهَا فَإِذَا هِيَ حَيَّةٌ تَسْعَىٰ﴾ (طه: ٢٠)
- **البرومبت:**
  ```
  The same valley, where the staff was there is now a long snake moving swiftly in graceful S-curves across the sand, golden-brown scales catching the light, dynamic but not threatening, no fangs
  ```
- **النتيجة النهائية:** العصا تتحول إلى حيّة تتحرك بسرعة في انحناءات انسيابية. حركتها قوية لكنها غير مخيفة، بلا أنياب.

**المرحلة ٤: عادت عصا**
- **الجملة:** قال الله تعالى: ﴿خُذْهَا وَلَا تَخَفْ ۖ سَنُعِيدُهَا سِيرَتَهَا الْأُولَىٰ﴾ (طه: ٢١)
- **البرومبت:**
  ```
  The same valley at dawn, the simple wooden staff standing upright on the rock again exactly as in the staff scene, calm, first light on the mountains
  ```
- **النتيجة النهائية:** الحيّة تعود عصا كما كانت، والفجر يطلع على الجبال.

**المرحلة ٥: انفلق البحر**
- **الجملة:** ضرب البحر بعصاه فانفلق طريقًا يابسًا. (الشعراء: ٦٣، طه: ٧٧)
- **البرومبت:**
  ```
  A vast sea split in two, towering walls of turquoise water on both sides, a dry sandy path running straight through the middle to the far shore, the wooden staff planted at the start of the path, golden sunrise at the end of the path
  ```
- **النتيجة النهائية:** البحر ينفلق، وجداران عاليان من الماء الفيروزي يتحركان، وطريق رملي يابس في الوسط، والعصا عند أوله، والشروق الذهبي في آخره. هذه أقوى لحظة، وفيها أكثر حركة.

**المرحلة ٦: اثنتا عشرة عينًا** (نص جديد، راجعه الشيخ)
- **الجملة:** استسقى سيدنا موسى لقومه، ﴿فَقُلْنَا اضْرِب بِّعَصَاكَ الْحَجَرَ ۖ فَانفَجَرَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا﴾ (البقرة: ٦٠)
- **البرومبت:**
  ```
  A large rock in a dry desert, exactly twelve streams of clear water bursting out of it in all directions, each flowing into its own small channel, the wooden staff leaning against the rock, bright morning light, sparkling water
  ```
- **النتيجة النهائية:** صخرة كبيرة في صحراء جافة تتفجر منها اثنتا عشرة عينًا من الماء الصافي، كل عين في مجرى، والعصا مسنودة عليها.

**المرحلة ٧: الألواح** (نص جديد، راجعه الشيخ)
- **الجملة:** قال الله تعالى: ﴿وَكَتَبْنَا لَهُ فِي الْأَلْوَاحِ مِن كُلِّ شَيْءٍ مَّوْعِظَةً﴾ (الأعراف: ١٤٥)
- **البرومبت:**
  ```
  On top of a great mountain at dawn above the clouds, ancient glowing tablets of unspecified material resting on a rock, not the two round-topped stone tablets icon, glowing softly with golden light, no writing or letters
  ```
- **النتيجة النهائية:** فوق جبل عظيم فوق السحاب، ألواح تتوهج بنور ذهبي، بلا تحديد لمادتها ولا أي كتابة ظاهرة.

**المرحلة ٨: السماء السادسة**
- **الجملة:** لقيه النبي ﷺ في السماء السادسة ليلة المعراج، فرحّب به ودعا له بخير. (صحيح البخاري ٣٢٠٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up into a deep clear night sky: seven faint soft horizontal bands of light high in the sky, no domes or rings, the sixth band slightly brighter and warm gold, soft golden dawn glow on the horizon, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد ببطء للسماء، فتظهر سبعة خطوط أفقية خافتة من النور، بلا قباب ولا حلقات، والخط السادس أكثر لمعانًا بالذهبي. خاتمة ذهبية هادئة.

---

### ١٤) سيدنا هارون عليه السلام

**الرمز الأساسي:** الشمعة، ثم الشمعتان.
**العالم:** محراب حجري هادئ.

**المرحلة ١: دعاء سيدنا موسى**
- **الجملة:** دعا سيدنا موسى: ﴿وَاجْعَل لِّي وَزِيرًا مِّنْ أَهْلِي﴾ (طه: ٢٩-٣٢)
- **البرومبت:**
  ```
  A quiet ancient stone chamber with an arched niche, a single lit candle on a stone ledge, soft warm glow on rough stone walls, deep shadows around
  ```
- **النتيجة النهائية:** غرفة حجرية فيها كوة مقوسة، وشمعة واحدة مضيئة وسط الظلال.

**المرحلة ٢: الأخوان**
- **الجملة:** قال الله لسيدنا موسى: ﴿سَنَشُدُّ عَضُدَكَ بِأَخِيكَ﴾ (القصص: ٣٥)
- **البرومبت:**
  ```
  The same chamber, a second candle beside the first now lit, both flames side by side, the room twice as bright, warm and steady
  ```
- **النتيجة النهائية:** شمعة ثانية تُضاء بجوار الأولى، والنور يتضاعف في الغرفة.

**المرحلة ٣: الضياء**
- **الجملة:** وآتى الله سيدنا موسى وسيدنا هارون الفرقان وضياءً. (الأنبياء: ٤٨)
- **البرومبت:**
  ```
  The same chamber, the two candles' light expanding into a radiant golden glow that fills the entire room and pours out through an opening, every stone illuminated
  ```
- **النتيجة النهائية:** نور الشمعتين يتسع ويملأ الغرفة كلها ويخرج منها.

**المرحلة ٤: السماء الخامسة**
- **الجملة:** لقيه النبي ﷺ في السماء الخامسة ليلة المعراج، فرحّب به ودعا له بخير. (صحيح البخاري ٣٢٠٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up through the opening into the night sky: seven faint soft horizontal bands of light high in the sky, no domes or rings, the fifth slightly brighter and warm gold, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد مع النور إلى سبعة خطوط أفقية خافتة من النور، والخامس أكثر لمعانًا بالذهبي.

---

### ١٥) سيدنا داود عليه السلام

**الرمز الأساسي:** الحديد الذي أصبح درعًا.
**العالم:** ورشة حجرية مفتوحة على الجبال.

**المرحلة ١: الحديد**
- **الجملة:** قال الله تعالى: ﴿وَأَلَنَّا لَهُ الْحَدِيدَ﴾ (سبأ: ١٠)
- **البرومبت:**
  ```
  An ancient stone workshop open to the mountains, a heavy iron bar on a stone anvil glowing soft orange and gently bending like soft clay without any hammer, sparks of light floating
  ```
- **النتيجة النهائية:** قضيب حديد على سندان، يلين وينحني كالطين بلا مطرقة ولا نار شديدة، وشرارات نور تطفو.

**المرحلة ٢: الدرع**
- **الجملة:** صنع دروعًا من حلقات الحديد المتقنة. (سبأ: ١١، الأنبياء: ٨٠)
- **البرومبت:**
  ```
  The same workshop, a finely crafted chainmail armor made of perfectly interlocking iron rings displayed on a wooden stand, metallic highlights, precision and craftsmanship
  ```
- **النتيجة النهائية:** درع من حلقات حديد متداخلة بإتقان، تلمع على حامل خشبي.

**المرحلة ٣: الجبال والطير**
- **الجملة:** قال الله تعالى: ﴿يَا جِبَالُ أَوِّبِي مَعَهُ وَالطَّيْرَ﴾ (سبأ: ١٠، ص: ١٨-١٩)
- **البرومبت:**
  ```
  The view opens to majestic mountains at sunrise, flocks of birds flying in harmonious circles above the peaks, golden mist in the valleys, a sense of the whole world praising
  ```
- **النتيجة النهائية:** المشهد ينفتح على الجبال وقت الشروق، وأسراب طيور تدور في دوائر متناغمة.

**المرحلة ٤: الزبور**
- **الجملة:** قال الله تعالى: ﴿وَآتَيْنَا دَاوُودَ زَبُورًا﴾ (النساء: ١٦٣، الإسراء: ٥٥)
- **البرومبت:**
  ```
  An ancient rolled scroll resting on a stone lectern, glowing softly with golden light, the mountains and birds behind at golden hour, no visible writing
  ```
- **النتيجة النهائية:** لفافة قديمة على حامل حجري تتوهج بالذهبي (هيئة الزبور لم تثبت)، والجبال والطيور خلفه.

---

### ١٦) سيدنا سليمان عليه السلام

**الرمز الأساسي:** الوادي، ثم القصر.
**العالم:** وادٍ أخضر، ثم قاعة قصر.
**ملاحظة:** لا جن، ولا ملكة سبأ.

**المرحلة ١: الريح** (نص جديد، راجعه الشيخ)
- **الجملة:** قال الله تعالى: ﴿وَلِسُلَيْمَانَ الرِّيحَ غُدُوُّهَا شَهْرٌ وَرَوَاحُهَا شَهْرٌ﴾ (سبأ: ١٢)
- **البرومبت:**
  ```
  A vast green land seen from high above, a gentle powerful wind sweeping across fields and hills in visible golden streams of air and leaves, clouds racing across the sky, bright morning, no flying carpet, no flying throne
  ```
- **النتيجة النهائية:** أرض خضراء واسعة من فوق، وريح قوية لطيفة تجري فوق الحقول والتلال في تيارات ذهبية من الهواء والأوراق.

**المرحلة ٢: النملة**
- **الجملة:** قالت نملة: ﴿ادْخُلُوا مَسَاكِنَكُمْ﴾، فتبسّم سيدنا سليمان. (النمل: ١٨-١٩)
- **البرومبت:**
  ```
  Macro close-up of a valley floor: a line of ants hurrying into a small nest entrance in the soil, one ant in front on a pebble, morning light, shallow depth of field, a wide green valley blurred behind
  ```
- **النتيجة النهائية:** لقطة قريبة جدًّا لنمل يدخل مساكنه، ونملة في المقدمة على حصاة، والوادي الأخضر خلفها.

**المرحلة ٣: الهدهد**
- **الجملة:** جاء الهدهد بخبر يقين من سبأ. (النمل: ٢٠-٢٢)
- **البرومبت:**
  ```
  A beautiful hoopoe bird with its crown feathers raised, landing on a branch in the same valley, wings half open, warm sunlight, distant horizon
  ```
- **النتيجة النهائية:** هدهد بتاجه المرفوع يهبط على غصن بجناحين نصف مفتوحين.

**المرحلة ٤: العرش**
- **الجملة:** جيء بالعرش قبل أن يرتدّ إليه طرفه. (النمل: ٤٠)
- **البرومبت:**
  ```
  A grand empty palace hall with marble floor and tall columns, a magnificent ornate golden throne appearing in a burst of light particles in the center, the light still swirling around it
  ```
- **النتيجة النهائية:** عرش ذهبي فخم يظهر فجأة في قاعة رخامية وسط انفجار من ذرات النور، في أسرع تحوّل في كل المشاهد.

**المرحلة ٥: الصرح** (نص جديد، راجعه الشيخ)
- **الجملة:** دخلت ملكة سبأ الصرح فحسبته ماءً، و﴿إِنَّهُ صَرْحٌ مُّمَرَّدٌ مِّن قَوَارِيرَ﴾ (النمل: ٤٤)
- **البرومبت:**
  ```
  The same palace, a vast hall floored entirely with perfectly clear smooth glass over flowing water, so clear it looks like a pool, reflections of columns, no people
  ```
- **النتيجة النهائية:** قاعة أرضيتها زجاج صافٍ تمامًا فوق ماء جارٍ، حتى تبدو كأنها بركة ماء.

**المرحلة ٦: الشكر**
- **الجملة:** قال: ﴿هَٰذَا مِن فَضْلِ رَبِّي لِيَبْلُوَنِي أَأَشْكُرُ أَمْ أَكْفُرُ﴾ (النمل: ٤٠)
- **البرومبت:**
  ```
  The same hall, golden rays of light streaming down from high windows onto the throne, calm and humble atmosphere, dust motes floating in the light
  ```
- **النتيجة النهائية:** أشعة ذهبية تنزل من النوافذ العالية على العرش، والجو هادئ ومتواضع.

---

### ١٧) سيدنا يونس عليه السلام (الأقرب لروح نوح)

**الرمز الأساسي:** البحر.
**العالم:** سفينة في بحر هائج، ثم الأعماق، ثم الشاطئ.

**المرحلة ١: الفلك**
- **الجملة:** ركب سيدنا يونس في سفينة مملوءة. (الصافات: ١٤٠)
- **البرومبت:**
  ```
  An ancient heavily loaded wooden sailing ship on a rough dark sea at night, tall waves, heavy storm clouds, sail straining in the wind, spray over the deck, lanterns glowing on board
  ```
- **النتيجة النهائية:** سفينة خشبية محمّلة في بحر هائج ليلًا، وموج عالٍ وشراع مشدود. نفس محرك الموج والمطر الذي في مشهد نوح.

**المرحلة ٢: الحوت**
- **الجملة:** فالتقمه الحوت بأمر الله. (الصافات: ١٤٢)
- **البرومبت:**
  ```
  Underwater view beneath the stormy surface, a gigantic calm whale swimming gracefully through deep blue water, rays of faint light from above, peaceful not predatory
  ```
- **النتيجة النهائية:** الكاميرا تنزل تحت الماء، فيظهر حوت ضخم هادئ يسبح ببطء، وأشعة خافتة من السطح.

**المرحلة ٣: الدعاء في الظلمات**
- **الجملة:** نادى في الظلمات: ﴿لَا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ﴾ (الأنبياء: ٨٧)
- **البرومبت:**
  ```
  Near-total darkness of the deep ocean at night, layers of darkness, a single small warm golden light glowing in the center and slowly growing brighter, rising upward
  ```
- **النتيجة النهائية:** ظلام شبه كامل، ونقطة نور ذهبية صغيرة في المنتصف تكبر وتصعد ببطء. أقوى لحظة سكون في المشاهد كلها.

**المرحلة ٤: شجرة اليقطين**
- **الجملة:** فنجّاه الله، وأنبت عليه شجرة من يقطين. (الصافات: ١٤٥-١٤٦)
- **البرومبت:**
  ```
  A calm sandy shore at golden sunrise, gentle waves, a lush gourd vine with large broad green leaves growing over the sand creating shade, peaceful and safe
  ```
- **النتيجة النهائية:** شاطئ هادئ وقت الشروق الذهبي، ونبات يقطين بأوراق عريضة يظلل الرمل، والموج يهدأ تمامًا. نفس نهاية نوح: من العاصفة إلى السلام.

**المرحلة ٥: آمن قومه** (نص جديد، راجعه الشيخ)
- **الجملة:** ﴿إِلَّا قَوْمَ يُونُسَ لَمَّا آمَنُوا كَشَفْنَا عَنْهُمْ عَذَابَ الْخِزْيِ فِي الْحَيَاةِ الدُّنْيَا﴾ (يونس: ٩٨، الصافات: ١٤٧-١٤٨)
- **البرومبت:**
  ```
  An ancient city at golden sunrise, dark clouds above it breaking apart and drifting away, warm lights glowing in every window, peaceful, no people
  ```
- **النتيجة النهائية:** مدينة قديمة مع الشروق، والسحاب الداكن فوقها ينكشف ويبتعد، والأنوار تضيء في كل نافذة. نجاة القوم بعد إيمانهم.

---

### ١٨) سيدنا زكريا عليه السلام

**الرمز الأساسي:** المحراب.
**العالم:** محراب حجري قديم بمصباح.
**ملاحظة:** لا تُرسم السيدة مريم ولا الملائكة. «رزقًا» عامّ، وليس «فاكهة الصيف في الشتاء».

**المرحلة ١: المحراب**
- **الجملة:** كفل سيدنا زكريا سيدتنا مريم، وكان يدخل عليها المحراب. (آل عمران: ٣٧)
- **البرومبت:**
  ```
  An ancient stone prayer niche (mihrab) with an arched top inside a quiet ancient stone sanctuary, an oil lamp hanging in front, soft light, peaceful and sacred atmosphere, empty
  ```
- **النتيجة النهائية:** محراب حجري مقوس في مكان عبادة هادئ، وأمامه مصباح معلق.

**المرحلة ٢: رزق سيدتنا مريم**
- **الجملة:** وجد عندها رزقًا، فقالت: ﴿هُوَ مِنْ عِندِ اللَّهِ﴾ (آل عمران: ٣٧)
- **البرومبت:**
  ```
  The same mihrab, a woven basket of provisions placed inside the niche, glowing softly as if lit from within, warm light
  ```
- **النتيجة النهائية:** سلة رزق ممتلئة داخل المحراب، تتوهج بنور خفيف.

**المرحلة ٣: الدعاء الخفي**
- **الجملة:** دعا سيدنا زكريا ربه دعاءً خفيًّا أن يهبه ولدًا صالحًا. (آل عمران: ٣٨، مريم: ٣)
- **البرومبت:**
  ```
  The same mihrab at night, very quiet, a thin delicate column of light rising silently from the lamp upward into the darkness, hushed atmosphere
  ```
- **النتيجة النهائية:** في سكون الليل، خيط نور رفيع يصعد بهدوء من المصباح.

**المرحلة ٤: البشارة**
- **الجملة:** بشّره الله بغلام اسمه يحيى عليه السلام. (مريم: ٧)
- **البرومبت:**
  ```
  The same sanctuary, through a high window a single bright star shining brilliantly in the dawn sky, its golden light pouring into the mihrab, joyful
  ```
- **النتيجة النهائية:** نجمة لامعة تظهر من نافذة عالية مع الفجر، ونورها الذهبي يملأ المحراب.

---

### ١٩) سيدنا يحيى عليه السلام

**الرمز الأساسي:** الكتاب المفتوح.
**العالم:** بيت هادئ في بادية خضراء.
**ملاحظة:** كلمة «سلام» في مرحلة «السلام» يكتبها الكود بخط الرقعة.

**المرحلة ١: خذ الكتاب**
- **الجملة:** قال الله تعالى: ﴿يَا يَحْيَىٰ خُذِ الْكِتَابَ بِقُوَّةٍ﴾ (مريم: ١٢)
- **البرومبت:**
  ```
  An ancient large open book on a wooden stand in a simple stone room, pages glowing with soft golden light, no visible writing, morning light from a window
  ```
- **النتيجة النهائية:** كتاب مفتوح على حامل خشبي، صفحاته تتوهج بالذهبي، بلا كتابة ظاهرة.

**المرحلة ٢: الحنان**
- **الجملة:** آتاه الله الحُكم وهو صبي، ورحمةً وطهارة. (مريم: ١٢-١٣)
- **البرومبت:**
  ```
  The same room, a soft warm heart-shaped glow of light hovering above the open book, gentle pink-golden tones, pure and tender atmosphere
  ```
- **النتيجة النهائية:** فوق الكتاب نور دافئ رقيق على هيئة قلب.

**المرحلة ٣: البرّ بالوالدين**
- **الجملة:** وكان بارًّا بوالديه، ولم يكن عاصيًا. (مريم: ١٤)
- **البرومبت:**
  ```
  The same house seen from outside at dusk, two large warm glowing lights in the window side by side with one smaller light close beside them, protecting and caring, green fields around
  ```
- **النتيجة النهائية:** في نافذة البيت نوران كبيران وبجوارهما نور صغير قريب منهما، رمزًا لبرّه بأبويه.

**المرحلة ٤: السلام**
- **الجملة:** ﴿وَسَلَامٌ عَلَيْهِ يَوْمَ وُلِدَ وَيَوْمَ يَمُوتُ وَيَوْمَ يُبْعَثُ حَيًّا﴾ (مريم: ١٥)
- **البرومبت:**
  ```
  The same peaceful countryside at golden sunrise, gentle breeze moving over green fields, the open book glowing softly in the window, soft golden light everywhere, deep serenity
  ```
- **النتيجة النهائية:** شروق ذهبي ونسيم على الحقول، والكتاب يتوهج في النافذة، وكلمة «سلامٌ» بخط الرقعة تتشكل من نقاط النور فوق المشهد.

**المرحلة ٥: السماء الثانية**
- **الجملة:** لقيه النبي ﷺ في السماء الثانية ليلة المعراج مع ابن خالته سيدنا عيسى عليه السلام، فرحّبا به ودعَوا له بخير. (صحيح البخاري ٣٨٨٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up into a deep clear night sky: seven faint soft horizontal bands of light high in the sky, no domes or rings, the second band slightly brighter and warm gold, soft golden dawn glow on the horizon, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد ببطء للسماء، فتظهر سبعة خطوط أفقية خافتة من النور، بلا قباب ولا حلقات، والخط الثاني أكثر لمعانًا بالذهبي. خاتمة ذهبية هادئة.

---

### ٢٠) سيدنا عيسى عليه السلام

**الرمز الأساسي:** النخلة والوادي.
**العالم:** وادٍ فيه نخلة وجدول ماء.
**ملاحظة:** لا صليب بحال، ولا رضيع ظاهر، وكل معجزة «بإذن الله».

**المرحلة ١: النخلة**
- **الجملة:** هزّت سيدتنا مريم جذع النخلة فتساقط رطب جنيّ. (مريم: ٢٥)
- **البرومبت:**
  ```
  A tall date palm tree in a quiet valley beside a small clear stream, clusters of ripe golden-brown fresh dates, a few dates falling through the air, warm morning light
  ```
- **النتيجة النهائية:** نخلة عالية بجوار جدول ماء، والرطب الطازج يتساقط منها.

**المرحلة ٢: الكلام في المهد**
- **الجملة:** قال وهو في المهد: ﴿إِنِّي عَبْدُ اللَّهِ﴾ (مريم: ٢٩-٣٠)
- **البرومبت:**
  ```
  A simple ancient wooden cradle in the same valley, away from the palm, softly glowing from within with gentle light, empty of any visible baby, light rays around it
  ```
- **النتيجة النهائية:** مهد خشبي بسيط في نفس الوادي بعيدًا عن النخلة، يتوهج بنور هادئ، بلا رضيع ظاهر.

**المرحلة ٣: الطير بإذن الله**
- **الجملة:** صوّر من الطين كهيئة الطير، فنفخ فيه فصار طيرًا بإذن الله. (آل عمران: ٤٩، المائدة: ١١٠)
- **البرومبت:**
  ```
  The same valley, a small clay bird figure on a rock beside the stream transforming into a real living small brown-and-golden songbird (not a dove) taking flight, clay fragments turning into feathers and light
  ```
- **النتيجة النهائية:** طائر من الطين على صخرة يتحول إلى طائر حقيقي صغير (ليس حمامة) ويطير، وقطع الطين تصبح ريشًا ونورًا.

**المرحلة ٤: المائدة**
- **الجملة:** دعا الله فأنزل مائدة من السماء. (المائدة: ١١٤-١١٥)
- **البرومبت:**
  ```
  A beautiful low table covered with a white cloth descending gently from a golden sky on a beam of light toward the valley, no specific food visible, sunset glow
  ```
- **النتيجة النهائية:** مائدة مغطاة بقماش أبيض تنزل برفق من سماء ذهبية على شعاع نور، بلا تحديد لنوع الطعام.

**المرحلة ٥: السماء الثانية**
- **الجملة:** لقيه النبي ﷺ في السماء الثانية ليلة المعراج مع ابن خالته سيدنا يحيى عليه السلام، فرحّبا به ودعَوا له بخير. (صحيح البخاري ٣٨٨٧، صحيح مسلم ١٦٢)
- **البرومبت:**
  ```
  Looking up into a deep clear night sky: seven faint soft horizontal bands of light high in the sky, no domes or rings, the second band slightly brighter and warm gold, soft golden dawn glow on the horizon, serene
  ```
- **النتيجة النهائية:** الكاميرا تصعد ببطء للسماء، فتظهر سبعة خطوط أفقية خافتة من النور، بلا قباب ولا حلقات، والخط الثاني أكثر لمعانًا بالذهبي. خاتمة ذهبية هادئة.

---

### ٢١) سيدنا محمد ﷺ

**الرمز الأساسي:** جبال مكة.
**العالم:** جبال مكة في الليل، ثم المصحف.
**ملاحظة:** لا وجه ولا هيئة للنبي ﷺ، ولا ناقة توهم وجوده عليها، ولا جبريل عليه السلام، ولا عنكبوت ولا حمام في الغار (لم يثبت). يجب أن تظهر «ﷺ» بعد الاسم في كل موضع.

**المرحلة ١: غار حراء**
- **الجملة:** نزل عليه أول الوحي في غار حراء: ﴿اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ﴾ (العلق: ١-٥، صحيح البخاري ٣)
- **البرومبت:**
  ```
  Rugged dark rocky mountain peaks of Makkah at night, a small cave opening high on a mountain glowing with a soft pure white-golden light from inside, vast starry sky, sacred silence
  ```
- **النتيجة النهائية:** قمم جبال مكة في الليل، وفتحة غار صغيرة يخرج منها نور أبيض ذهبي، ثم تتكون كلمة «اقرأ» بالرقعة من نقاط النور (يكتبها الكود).

**المرحلة ٢: انشقاق القمر**
- **الجملة:** انشقّ القمر آيةً للنبي ﷺ. (القمر: ١، صحيح البخاري ٣٦٣٦)
- **البرومبت:**
  ```
  The same Makkah mountains at night, a huge bright full moon split into two halves, one half above a mountain and the other half below it on the other side, the mountain standing between them, silver light on the peaks
  ```
- **النتيجة النهائية:** القمر الكامل ينشق نصفين: نصف فوق الجبل ونصف دونه، والجبل بينهما كما في الحديث (البخاري ٣٨٦٨)، وضوء فضي على القمم.

**المرحلة ٣: الإسراء** (نص جديد، راجعه الشيخ)
- **الجملة:** ﴿سُبْحَانَ الَّذِي أَسْرَىٰ بِعَبْدِهِ لَيْلًا مِّنَ الْمَسْجِدِ الْحَرَامِ إِلَى الْمَسْجِدِ الْأَقْصَى﴾ (الإسراء: ١)
- **البرومبت:**
  ```
  A vast night landscape seen from very high above, a single fine streak of soft white light traveling across the dark land from a valley among mountains in the south to an ancient walled city on hills far in the north with a softly glowing sacred site, no domes, no modern buildings, starry sky, no animal, no rider
  ```
- **النتيجة النهائية:** مشهد ليلي من ارتفاع عالٍ، وخيط نور أبيض رفيع يمتد من وادي مكة إلى مدينة قديمة بعيدة على التلال فيها موضع مضيء، بلا قباب، رمزًا للإسراء. بلا براق ولا راكب.

**المرحلة ٤: الهجرة**
- **الجملة:** في الهجرة قال لصاحبه أبي بكر الصديق رضي الله عنه في الغار: ﴿لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا﴾ (التوبة: ٤٠)
- **البرومبت:**
  ```
  The cave of Thawr: a dark rocky mountain cave entrance at night seen from outside, a calm protective soft light glowing inside, a winding desert path leading away north under the stars toward a distant golden glow on the horizon
  ```
- **النتيجة النهائية:** مدخل غار ثور (البخاري ٣٩٠٥) في الليل وفيه نور هادئ يطمئن، وطريق صحراوي متعرج يمتد تحت النجوم نحو نور ذهبي في الأفق، رمزًا للمدينة.

**المرحلة ٥: المدينة المنورة** (نص جديد، راجعه الشيخ)
- **الجملة:** هاجر النبي ﷺ إلى المدينة، وبنى فيها مسجده. (صحيح البخاري ٣٩٠٦، ٤٤٦)
- **البرومبت:**
  ```
  An ancient oasis town at golden sunrise with palm groves, a simple early mosque built of mud bricks with palm-trunk columns and a palm-frond roof, warm welcoming light, no green dome, no minarets, no people
  ```
- **النتيجة النهائية:** واحة نخيل مع الشروق الذهبي، ومسجد بسيط من الطين وجذوع النخل وسقفه من جريد كما كان أول بنائه، بلا قبة خضراء.

**المرحلة ٦: القرآن**
- **الجملة:** أنزل الله عليه القرآن نورًا وهدى للناس. (الشورى: ٥٢)
- **البرومبت:**
  ```
  An ornate closed Mushaf (Quran) with a richly decorated green and gold cover resting on a carved wooden stand (rehal), radiating soft golden light that spreads over a wide landscape at sunrise, majestic and serene, cover with only geometric ornament, absolutely no letters or calligraphy, never on the ground
  ```
- **تنبيه:** تُفحص الصورة يدويًّا قبل البناء، ولا يُقبل أي حرف أو شبه حرف على الغلاف.
- **النتيجة النهائية:** مصحف مزخرف على رحل خشبي، ونوره الذهبي ينتشر على الأرض كلها مع الشروق. هذه خاتمة الرحلة كلها.

---

## ٤. ترتيب التنفيذ المقترح

ترتيب البناء من الأقرب لمحرك مشهد نوح إلى الأبعد عنه، علشان كل مشهد يستفيد من اللي قبله:

1. **يونس:** نفس محرك البحر والمطر.
2. **موسى:** البحر المنفلق.
3. **هود:** الرمل والريح.
4. **صالح:** الوادي الصخري.
5. **إبراهيم وإسماعيل:** نفس وادي مكة.
6. **محمد ﷺ:** جبال مكة.
7. **أيوب:** الماء.
8. **لوط:** الطريق والقمر.
9. **يوسف، ثم يعقوب، ثم إسحاق.**
10. **آدم، ثم إدريس، ثم هارون، ثم زكريا، ثم يحيى، ثم عيسى.**
11. **داود، ثم سليمان، ثم شعيب.**

كل مشهد بعد بنائه:
- يمر على وكيل الشيخ والأمان والجودة.
- يُختبر على الأجهزة الثلاثة.
- يُرفع بعد موافقتك.

## ٥. مراجعة الشيخ (تمت)

- **النصوص الأربعة الجديدة:** صحيحة لفظًا وتشكيلًا ورقمًا (هود ٦٦، الصافات ١١٢، هود ٩٤، إبراهيم ٣٧). آية إسماعيل أصبحت منسوبة لسيدنا إبراهيم حتى لا يظن الطفل أن المتكلم إسماعيل.
- **الجمل المنقولة من المحتوى المراجَع:** مطابقة حرفًا بحرف.
- **مراحل «السماء»:** تبقى آخر مرحلة عند الأنبياء المذكورين في حديث المعراج، بخطوط نور أفقية خافتة. ترتيب السماوات مطابق للحديث.
- **المراحل الـ١١ الجديدة** (بعد فتح عدد المراحل): رُوجعت، وصُحّحت آية يونس ٩٨ («لَمَّا» بلا فاء مع ذكر قوم يونس)، وطول آية الحج، وقائل آيات يوسف والصرح، ومرجع الطور، ومادة الألواح، وصورة الإسراء بلا قباب، ومراجع المسجد النبوي.
- **تصحيحات طُبّقت في البرومبتات:**
  - الكعبة في وادٍ آخر غير وادي النار، وبلا وصف «مكعب».
  - لا حمام أبيض عند عيسى ويحيى، لأنه رمز نصراني.
  - انشقاق القمر: فِرقة فوق الجبل وفِرقة دونه.
  - نور التوبة عند آدم ينزل على الأرض لا على الشجرة.
  - المصحف بلا أي حروف على الغلاف.
  - الطبقات السبع خطوط نور خافتة، لا قباب ولا حلقات.
  - لا هالات، وتفاصيل أخرى: الكبش، والقميص، والمهد، والمحراب، والزبور، والعصا، وغار ثور.

## ٦. قرارات منك أو من الوالدة

1. **القلب المضيء عند يحيى (المرحلة ٢):** يبقى، أو يُستبدل بنور دافئ بلا شكل؟
2. **نجمة البشارة عند زكريا (المرحلة ٤):** تبقى، أو يُكتفى بنور الفجر من النافذة؟ قد تذكّر بـ«نجمة بيت لحم».
