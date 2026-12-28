"use client";
import { guardNav } from "@/components/tour/nav-guard";
import { useTour } from "@/components/tour/tour-provider";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ChevronLeft, Home, Info, LogOut, Mic, Moon, Settings, ShieldCheck, UserCog, Users, ArrowRight, type LucideIcon } from "lucide-react";
import { session, type Role } from "@/lib/api";
import { ROLE_LABEL, stopViewAs, viewAsInfo } from "@/lib/view-as";
import { useRequireRole } from "@/components/kid/kid-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useHomeOrder } from "@/hooks/use-home-order";
import { useKeepPush } from "@/hooks/use-keep-push";
import { disablePush } from "@/lib/push";
import { cn, teacherTitle } from "@/lib/utils";
import { EncouragementCloud } from "@/components/teacher/encouragement-cloud";
import { BrandMark } from "@/components/brand-logo";
import { SECTIONS, locate, type SectionId } from "@/lib/teacher-sections";
import { ChatsButton, InboxButton } from "@/components/messages/inbox";
import { StaffBell } from "@/components/messages/staff-bell";
import { AnnButton, AnnGate } from "@/components/messages/announcements";

// إطار المعلمة: بدل القائمة الطويلة، ٤ أزرار بس (الرئيسية + ٣ أقسام) — فوق على الكمبيوتر، وتحت على الموبايل زي شاشة الأطفال.
// جوه أي صفحة: مسار «الرئيسية ← القسم ← الصفحة» وزرار رجوع للقسم. الإعدادات و«من نحن» والخروج في قايمة صورة المعلمة.
type Tab = { id: "home" | SectionId; href: string; label: string; icon: LucideIcon };
const SECTION_ICON: Record<SectionId, LucideIcon> = { lessons: Mic, kids: Users, worship: Moon };
const TABS: Tab[] = [{ id: "home", href: "/teacher/", label: "الرئيسية", icon: Home }, ...SECTIONS.map((s) => ({ id: s.id, href: s.href, label: s.short, icon: SECTION_ICON[s.id] }))];

function Tabs({ active, where }: { active?: Tab["id"]; where: "top" | "bottom" }) {
  // نفس ترتيب كروت الرئيسية، و«الرئيسية» دايمًا الأول
  const order = useHomeOrder();
  return (
    <>
      {[TABS[0], ...order("home", TABS.slice(1), (t) => t.href)].map((t) => {
        const on = active === t.id, Icon = t.icon;
        return (
          <Link key={t.id} href={t.href} onClick={guardNav(t.href)} aria-current={on ? "page" : undefined}
            data-tour={t.id === "home" ? "nav:/teacher/" : `nav-section:${t.id}`}
            className={cn("relative flex items-center justify-center font-bold transition-colors",
              where === "top" ? "h-12 gap-2 rounded-2xl px-4 text-base" : "h-14 flex-1 flex-col gap-0.5 rounded-[20px] text-xs",
              on ? "text-white" : "text-muted-foreground hover:text-foreground")}>
            {on && <motion.span layoutId={`t-tab-${where}`} className="absolute inset-0 rounded-[inherit] bg-hero" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <Icon className={cn("relative", where === "top" ? "size-5" : "size-6")} /><span className="relative whitespace-nowrap">{t.label}</span>
          </Link>
        );
      })}
    </>
  );
}

function ProfileMenu({ role, name, onLogout }: { role?: Role; name: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const row = "flex h-14 items-center gap-3 rounded-2xl px-4 text-lg font-bold transition hover:bg-secondary active:scale-[0.98]";
  const links: { href: string; label: string; icon: LucideIcon; show: boolean }[] = [
    { href: "/admin/", label: "لوحة المطوّر", icon: ShieldCheck, show: role === "superadmin" },
    { href: "/admin/users/", label: "المستخدمون", icon: UserCog, show: role === "superadmin" },
    { href: "/teacher/settings/", label: "الإعدادات", icon: Settings, show: true },
    { href: "/about/", label: "من نحن", icon: Info, show: true },
  ];
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={
        <button type="button" aria-label="حسابي والإعدادات" data-tour="menu" className="flex h-11 items-center gap-2 rounded-2xl bg-secondary ps-1 pe-1 sm:pe-3">
          <span className="grid size-9 place-items-center rounded-xl bg-hero font-heading text-lg font-extrabold text-white">{name.replace(/^أ\.\s*/, "").charAt(0) || "؟"}</span>
          <span className="hidden max-w-32 truncate font-bold sm:inline">{name}</span>
        </button>} />
      <SheetContent side="left" className="w-80 gap-3 p-4">
        <SheetHeader className="p-0">
          <SheetTitle className="font-heading text-xl font-extrabold">{name}</SheetTitle>
          <p className="text-sm text-muted-foreground">{role ? ROLE_LABEL[role] : ""}</p>
        </SheetHeader>
        <nav aria-label="حسابي" className="flex flex-col gap-1">
          {links.filter((l) => l.show).map((l) => { const Icon = l.icon; return <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className={row}><Icon className="size-6 text-primary" /> {l.label}</Link>; })}
          <div className={cn(row, "justify-between hover:bg-transparent")}><span>الوضع الليلي</span><ThemeToggle /></div>
          <button type="button" onClick={onLogout} className={cn(row, "mt-2 text-destructive hover:bg-destructive/10")}><LogOut className="size-6" /> تسجيل الخروج</button>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function TeacherShell({ children, roles = ["teacher", "admin", "superadmin"] }: { children: ReactNode; roles?: Role[] }) {
  const user = useRequireRole(roles);
  useKeepPush(user);
  const tour = useTour();
  const path = usePathname() || "";
  const router = useRouter();
  const role = user?.role;
  // الخروج يوقف إشعارات الجهاز (زي الطفل وولي الأمر)
  const logout = async () => { if (viewAsInfo()) return stopViewAs(); await Promise.race([disablePush().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]); session.clear(); router.replace("/teacher/login/"); };
  const isHome = /^\/teacher\/?$/.test(path);
  const { section, item } = locate(path);
  const active: Tab["id"] | undefined = isHome ? "home" : section?.id;
  const name = teacherTitle(user?.name, user?.role);

  return (
    <div className="min-h-svh pb-28 lg:pb-0">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1 px-2 py-2 min-[360px]:gap-2 min-[360px]:px-3 sm:gap-3 sm:px-4">
          <Link href={role === "superadmin" ? "/admin/" : "/teacher/"} className="flex shrink-0 items-center" aria-label="المُنْتَهَى — الرئيسية"><BrandMark /></Link>
          <nav aria-label="أقسام المعلمة" className="hidden items-center gap-1 rounded-[22px] border bg-card/80 p-1 shadow-soft lg:flex"><Tabs active={active} where="top" /></nav>
          <div className="flex items-center gap-0.5 min-[360px]:gap-1 sm:gap-2">{user && <StaffBell className="size-10 sm:size-11" />}{user && <AnnButton href="/teacher/news/" />}{user && (role === "admin" || role === "superadmin") && <ChatsButton />}{user && role !== "superadmin" && <InboxButton href="/teacher/messages/" />}<ProfileMenu role={role} name={name} onLogout={logout} /></div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 lg:p-6">
        {/* جوه أي صفحة: المعلمة تعرف هي فين وترجع بضغطة */}
        {user && item && section && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Link href={section.href} className="flex h-11 items-center gap-2 rounded-2xl bg-secondary px-4 font-bold transition active:scale-95"><ArrowRight className="size-5" /> رجوع لقسم {section.short}</Link>
            <nav aria-label="أنتِ هنا" className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
              <Link href="/teacher/" className="hover:text-foreground">الرئيسية</Link><ChevronLeft className="size-4 shrink-0" />
              <Link href={section.href} className="hover:text-foreground">{section.title}</Link><ChevronLeft className="size-4 shrink-0" />
              <span className="truncate font-bold text-foreground">{item.label}</span>
            </nav>
          </div>
        )}
        {user && !isHome && !section && (
          <Link href="/teacher/" className="mb-4 flex h-11 w-fit items-center gap-2 rounded-2xl bg-secondary px-4 font-bold transition active:scale-95"><ArrowRight className="size-5" /> رجوع للرئيسية</Link>
        )}
        {user ? children : null}
      </main>
      {user && role !== "superadmin" && <AnnGate />}

      {/* الموبايل: نفس الأقسام تحت زي شريط الأطفال، بالأسماء مكتوبة */}
      <nav aria-label="أقسام المعلمة" className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md pb-safe lg:hidden">
        <div className="flex items-center gap-1 rounded-[28px] border bg-card/95 p-1.5 shadow-soft backdrop-blur-md"><Tabs active={active} where="bottom" /></div>
      </nav>
      {/* أثناء رحلة التعلّم ما نزحمش الشاشة بسحابة «من هدي النبي ﷺ»، ولا فوق غرفة المحاضرة المباشرة */}
      {user && user.role !== "superadmin" && !tour?.active && !path.includes("/teacher/live") && <EncouragementCloud />}
    </div>
  );
}
