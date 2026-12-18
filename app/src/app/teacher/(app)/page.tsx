"use client";
import { TourCard } from "@/components/tour/tour-card";
import Link from "next/link";
import { Bar, BarChart, Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { session, fmtDate, type Dashboard } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { Icon3D, type Icon3DName } from "@/components/icon3d";
import { Murshida } from "@/components/murshida";
import { BlurFade } from "@/components/ui/blur-fade";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedCircularProgressBar } from "@/components/ui/animated-circular-progress-bar";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { KidAvatar } from "@/components/kid/kid-avatar";
import { teacherTitle } from "@/lib/utils";
import { LiveBanner } from "@/components/live/live-banner";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { useHomeOrder } from "@/hooks/use-home-order";
import { TEACHER_CARDS } from "@/lib/home-order";
import { ClassSelect, useClassScope } from "@/components/teacher/class-picker";


const barCfg = { count: { label: "حضور", color: "var(--primary)" } } satisfies ChartConfig;
const areaCfg = { count: { label: "استماع", color: "var(--primary)" } } satisfies ChartConfig;

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-[24px] border bg-card p-4 shadow-soft ${className}`}>
      <h2 className="mb-3 font-heading text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export default function TeacherHome() {
  // الأدمن والمطوّر يختاروا الفصل اللي إحصائياته ظاهرة (المعلمة على فصلها)
  const scope = useClassScope();
  const { data, loading, error, reload } = useApi<Dashboard>("dashboard", scope.class_id ? { class_id: scope.class_id } : {}, { enabled: scope.ready });
  const user = session.user();
  const order = useHomeOrder();

  const stats: { label: string; value: number; icon: Icon3DName; suffix?: string }[] = [
    { label: "الأطفال", value: data?.kids ?? 0, icon: "cap" },
    { label: "المحاضرات المنشورة", value: data?.published ?? 0, icon: "headphone" },
    { label: "بانتظار المراجعة", value: data?.drafts ?? 0, icon: "hourglass" },
    { label: "مجموع النجوم", value: data?.totalPoints ?? 0, icon: "glowing-star" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <TourCard />
      <BlurFade>
        <div className="relative flex items-center gap-3 overflow-hidden rounded-[28px] bg-hero p-5 text-white shadow-soft">
          {/* بيانات لسه بتتحمل → ترحّب، مسودات تنتظر المراجعة → تتأمل، كله منشور → مسرورة */}
          <Murshida mood={!data ? "helping" : data.drafts ? "thinking" : "happy"} size={96} />
          <div className="min-w-0 flex-1">
            {/* الاسم دايمًا في سطر لوحده، ومسافات هادية بين السطور، وخط أصغر على الموبايل */}
            <p className="text-xs leading-6 text-white/75 sm:text-sm">السلام عليكم ورحمة الله وبركاته</p>
            <h1 className="mt-1.5 font-heading font-extrabold" aria-label={`${user?.role === "superadmin" ? "مرحبًا بك" : "مرحبًا بكِ"}، ${teacherTitle(user?.name, user?.role)}`}>
              <span className="block text-base leading-7 text-white/90 sm:text-lg">{user?.role === "superadmin" ? "مرحبًا بك" : "مرحبًا بكِ"}</span>
              <span className="block truncate text-xl leading-9 sm:text-2xl lg:text-3xl lg:leading-[2.75rem]">{teacherTitle(user?.name, user?.role)}</span>
            </h1>
            <p className="mt-2 text-xs leading-6 text-white/80 sm:text-sm">{data?.drafts ? `لديكِ ${data.drafts.toLocaleString("ar-EG")} محاضرة بانتظار مراجعتكِ الكريمة قبل النشر` : data && !data.lectures ? "لا توجد محاضرات بعد — أول تسجيل يُرفع من «رفع تسجيل» أو البوت" : data ? "الحمد لله، جميع المحاضرات منشورة" : ""}</p>
          </div>
        </div>
      </BlurFade>

      <LiveBanner teacher />
      {/* «تعلّم المنصة» والأقسام الثلاثة: كل كارت بيفتح شاشته، والترتيب بيتحدد من «ترتيب الأقسام» */}
      <section aria-label="الأقسام" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {order("home", TEACHER_CARDS, (c) => c.href).map((sec, i) => {
          const badge = sec.id === "lessons" ? data?.drafts ?? 0 : sec.id === "kids" ? data?.newSuggestions ?? 0 : 0;
          return (
            <BlurFade key={sec.id} delay={0.05 + i * 0.05} className="h-full">
              <Link href={sec.href} data-tour={`home-section:${sec.id}`} className={`relative flex h-full items-center gap-4 overflow-hidden rounded-[28px] bg-gradient-to-l ${sec.tone} p-5 text-white shadow-soft transition active:scale-[0.98] sm:flex-col sm:items-start sm:gap-3`}>
                <Icon3D name={sec.icon} size={64} float delay={i * 0.3} />
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-xl font-extrabold lg:text-2xl">{sec.title}</span>
                  <span className="mt-1 block text-sm leading-6 text-white/90">{sec.hint}</span>
                </span>
                <span className="absolute end-4 top-4 flex items-center gap-1 text-sm font-bold text-white/90">
                  {badge > 0 && <span className="grid h-7 min-w-7 place-items-center rounded-full bg-white px-2 font-extrabold text-[#E5484D]" aria-label={`${badge} محتاجة منك`}>{badge.toLocaleString("ar-EG")}</span>}
                  <ArrowLeft className="size-5" />
                </span>
              </Link>
            </BlurFade>
          );
        })}
      </section>

      {/* محتاج منك: أهم حاجة مستعجلة بس */}
      {data && (data.drafts > 0 || data.newSuggestions > 0) && (
        <section aria-label="محتاج منك" className="rounded-[24px] border bg-card p-4 shadow-soft">
          <h2 className="mb-2 flex items-center gap-2 font-heading text-lg font-extrabold"><Icon3D name="bell" size={30} /> محتاج منك</h2>
          <ul className="grid gap-2">
            {data.drafts > 0 && <li><Link href="/teacher/lectures/" className="flex h-14 items-center gap-3 rounded-2xl bg-secondary/60 px-4 font-bold transition active:scale-[0.98]"><Icon3D name="headphone" size={28} /><span className="flex-1">{data.drafts.toLocaleString("ar-EG")} محاضرة مستنية مراجعتك قبل النشر</span><ArrowLeft className="size-5" /></Link></li>}
            {data.newSuggestions > 0 && <li><Link href="/teacher/suggestions/" className="flex h-14 items-center gap-3 rounded-2xl bg-secondary/60 px-4 font-bold transition active:scale-[0.98]"><Icon3D name="bulb" size={28} /><span className="flex-1">{data.newSuggestions.toLocaleString("ar-EG")} اقتراح جديد من الأطفال</span><ArrowLeft className="size-5" /></Link></li>}
          </ul>
        </section>
      )}

      {error && !data && <div className="rounded-[24px] border bg-card p-4 text-center">{error} <button onClick={reload} className="font-bold text-primary">إعادة المحاولة</button></div>}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-extrabold">{scope.manager ? `إحصائيات ${scope.current?.name ?? "الفصل"}` : "إحصائيات فصلك"}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <ClassSelect scope={scope} />
          <Link href={scope.class_id ? `/teacher/stars/?class=${encodeURIComponent(scope.class_id)}` : "/teacher/stars/"} className="flex h-11 items-center gap-1.5 rounded-xl bg-secondary px-3 text-sm font-bold">⭐ مصادر النجوم</Link>
        </div>
      </div>
      <section aria-label="الإحصائيات" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s, i) => (
          <BlurFade key={s.label} delay={0.2 + i * 0.04}>
            <div className="flex items-center gap-3 rounded-[24px] border bg-card p-4 shadow-soft">
              <Icon3D name={s.icon} size={42} float delay={0.15 + i * 0.3} />
              <div className="min-w-0">
                {loading && !data ? <Skeleton className="h-8 w-12" /> : <NumberTicker value={s.value} className="font-heading text-2xl font-extrabold" />}
                <p className="truncate text-xs text-muted-foreground">{s.label}</p>
              </div>
            </div>
          </BlurFade>
        ))}
      </section>

      <details className="group rounded-[24px] [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex h-14 cursor-pointer list-none items-center justify-center gap-2 rounded-[24px] border bg-card font-bold shadow-soft">تفاصيل أكتر (الحضور والاستماع والأبطال) <ChevronDown className="size-5 transition group-open:rotate-180" /></summary>
      <div className="mt-3 flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Panel title="نسبة الحضور" className="flex flex-col items-center">
          {loading && !data ? <Skeleton className="size-36 rounded-full" /> : (
            <AnimatedCircularProgressBar value={data?.attendanceRate ?? 0} label={`${Math.round(data?.attendanceRate ?? 0).toLocaleString("ar-EG")}٪`} gaugePrimaryColor="var(--primary)" gaugeSecondaryColor="var(--secondary)" className="size-36 font-heading text-2xl" />
          )}
          <p className="mt-2 text-center text-sm text-muted-foreground">من المحاضرات المنشورة سمعها الأطفال</p>
        </Panel>
        <Panel title="الحضور في آخر المحاضرات" className="lg:col-span-2">
          {loading && !data ? <Skeleton className="h-52" /> : data?.perLecture?.length ? (
            <ChartContainer config={barCfg} className="h-52 w-full">
              <BarChart data={data.perLecture.map((l, k) => ({ ...l, n: (k + 1).toLocaleString("ar-EG") }))} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeOpacity={0.4} />
                {/* رقم المحاضرة تحت العمود، والعنوان كامل في القائمة تحت المخطط وفي التلميح (العناوين الطويلة كانت تتقص «قصة سيدن…») */}
                <XAxis dataKey="n" tickLine={false} axisLine={false} tickMargin={8} interval={0} reversed />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} orientation="right" />
                <ChartTooltip cursor={{ fill: "var(--secondary)", opacity: 0.5 }} content={<ChartTooltipContent labelFormatter={(_, p) => String(p?.[0]?.payload?.title ?? "")} />} />
                <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ChartContainer>
          ) : null}
          {data?.perLecture?.length ? (
            <ol data-testid="lecture-legend" className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
              {data.perLecture.map((l, k) => (
                <li key={k} className="flex min-w-0 items-center gap-2">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold">{(k + 1).toLocaleString("ar-EG")}</span>
                  <span className="min-w-0 flex-1 truncate" title={l.title}>{l.title}</span>
                  <span className="shrink-0 text-xs font-bold text-muted-foreground">{l.count.toLocaleString("ar-EG")} سمعوها</span>
                </li>
              ))}
            </ol>
          ) : !(loading && !data) && <p className="py-10 text-center text-muted-foreground">لا توجد محاضرات منشورة بعد</p>}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Panel title="نشاط الاستماع (١٤ يومًا)" className="lg:col-span-2">
          {loading && !data ? <Skeleton className="h-48" /> : (
            <ChartContainer config={areaCfg} className="h-48 w-full">
              <AreaChart data={data?.days ?? []} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <defs><linearGradient id="fillCount" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--color-count)" stopOpacity={0.35} /><stop offset="95%" stopColor="var(--color-count)" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid vertical={false} strokeOpacity={0.4} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} reversed />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} orientation="right" />
                <ChartTooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} content={<ChartTooltipContent />} />
                <Area dataKey="count" type="monotone" stroke="var(--color-count)" strokeWidth={2} fill="url(#fillCount)" activeDot={{ r: 5 }} />
              </AreaChart>
            </ChartContainer>
          )}
        </Panel>
        <Panel title="أبطال النجوم">
          {loading && !data ? <Skeleton className="h-48" /> : (
            <ul className="flex flex-col gap-2">
              {data?.top?.map((k, i) => (
                <li key={k.user_id} className="flex items-center gap-2 rounded-2xl bg-secondary/50 p-2">
                  <span className="grid size-7 place-items-center rounded-full bg-background text-sm font-extrabold">{i + 1}</span>
                  <KidAvatar value={k.avatar} size={30} />
                  <span className="flex-1 truncate font-bold">{k.name}</span>
                  <span className="font-heading font-extrabold">{k.points}</span>
                </li>
              ))}
              {!data?.top?.length && <p className="text-center text-muted-foreground">لا يوجد أطفال بعد</p>}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="آخر النشاط">
        {loading && !data ? <Skeleton className="h-24" /> : data?.recent?.length ? (
          <ul className="divide-y">
            {data.recent.map((r, i) => (
              <li key={i} className="flex items-center gap-3 py-2">
                <KidAvatar value={r.avatar} size={32} />
                <p className="flex-1 text-sm"><b>{r.name}</b> سمع «{r.lecture}»</p>
                <span className="text-xs text-muted-foreground">{fmtDate(r.at)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-center text-muted-foreground">لا يوجد نشاط بعد</p>}
      </Panel>
      </div>
      </details>
    </div>
  );
}
