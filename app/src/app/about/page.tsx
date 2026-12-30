"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BrandLogo, BRAND } from "@/components/brand-logo";
import { AboutBackdrop } from "@/components/about/backdrop";
import { AvatarCircle } from "@/components/about/profile-page";
import { useHome } from "@/components/home-back";
import { useMotionAllowed } from "@/lib/tier";
import { AboutInfo } from "@/components/about/about-info";
import { Contacts, hasContacts } from "@/components/about/contacts";
import { useAboutInfo } from "@/lib/about";

// «من نحن»: م. احمد وحده — صورته واسمه في الأول، ثم قصة المنصة بلسانه، ثم زر صفحته الشخصية
// طرق التواصل، وظهور عبد الله، من شاشة المطوّر «تعديل من نحن»
const NAME = "م. احمد أشرف";
const SKILLS = ["برمجة وأنظمة", "Odoo", "Oracle SCM", "نظم المعلومات"];
const Friend = dynamic(() => import("@/components/about/abdullah-card"), { ssr: false });

export default function About() {
  const animate = useMotionAllowed();
  const home = useHome();
  const info = useAboutInfo();
  return (
    <main dir="rtl" className="relative min-h-svh overflow-hidden bg-[#0B0620] text-white">
      <AboutBackdrop />
      <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-10 px-4 pb-24 pt-6">
        <nav className="flex w-full items-center justify-between">
          <Link href={home} aria-label="رجوع للرئيسية" className="flex items-center gap-1 rounded-full bg-white/10 px-4 py-2 text-sm font-bold backdrop-blur hover:bg-white/20"><ArrowRight className="size-4" /> الرئيسية</Link>
          <Link href={home} aria-label="المُنْتَهَى — الرئيسية" className="flex items-center gap-2"><span className="font-ruqaa text-2xl">{BRAND.display}</span><BrandLogo size={40} glow /></Link>
        </nav>

        <motion.h1 initial={animate ? { opacity: 0, y: 20 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}
          className="text-center font-heading text-4xl font-extrabold sm:text-5xl">
          من <span className="bg-gradient-to-l from-[#FFC24D] via-[#FF8FCB] to-[#9C8BFF] bg-clip-text text-transparent">نحن</span>
        </motion.h1>

        {/* الصورة: حلقة ملوّنة تدور وتوهج ذهبي، وتفتح الصفحة الشخصية */}
        <motion.div className="flex w-full flex-col items-center gap-5 text-center" initial={animate ? { opacity: 0, scale: 0.9 } : false} animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 120, damping: 14 }}>
          <Link href="/about/ahmad/" aria-label={`صورة ${NAME}`} className="relative grid size-[292px] place-items-center rounded-full sm:size-[372px]">
            <motion.span aria-hidden className="absolute -inset-4 rounded-full bg-[#FFC24D]/30 blur-3xl" animate={animate ? { opacity: [0.5, 0.9, 0.5] } : { opacity: 0.5 }} transition={animate ? { duration: 4, repeat: Infinity } : { duration: 0.3 }} />
            <motion.span aria-hidden className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, #FFC24D, #FF6FB5, #9C8BFF, #2FD3C0, #FFC24D)" }}
              animate={animate ? { rotate: 360 } : { rotate: 0 }} transition={animate ? { duration: 14, repeat: Infinity, ease: "linear" } : { duration: 0.3 }} />
            <AvatarCircle src="/about/ahmad.jpg" name={NAME} className="absolute inset-2 size-[calc(100%-1rem)] rounded-full" />
          </Link>
          <h2 className="font-heading text-4xl font-extrabold text-[#FFC24D] sm:text-5xl">{NAME}</h2>
          <p className="text-lg font-bold text-white/90">مؤسس منصة «<span className="font-ruqaa text-[1.15em] text-[#FFC24D]">المنتهى</span>»</p>
          <div className="flex flex-wrap justify-center gap-2">
            {SKILLS.map((s) => <span key={s} dir={/[a-z]/i.test(s) ? "ltr" : "rtl"} className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-bold backdrop-blur">{s}</span>)}
          </div>
        </motion.div>

        <motion.section initial={animate ? { opacity: 0, y: 30 } : false} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7 }}
          className="w-full rounded-[32px] border border-white/15 bg-white/[0.06] p-6 text-lg leading-9 shadow-[0_20px_80px_-20px_rgba(123,92,255,0.6)] backdrop-blur-md sm:p-8">
          <p>أنا <b>احمد أشرف</b> 💛</p>
          <p className="mt-3">شُفت إن فيه احتياج كبير لنظام يدير المحاضرات اللي بتتكلم عن <b>السيرة النبوية</b> و<b>أسماء الله الحسنى</b> والمحتوى الديني. فجت لي فكرة إني أبدأ بمنصة «<span className="font-ruqaa text-[1.15em] text-[#FFC24D]">المنتهى</span>».</p>
          <p className="mt-3">وعملتها بشكل احترافي جدًا وسهل جدًا، يناسب المعلمات ويناسب الأطفال، وسهلة في التعامل والاستخدام من غير أي تعقيدات — عشان كل طفل يتعلّق بالسيرة والقرآن، وكل معلمة توصّل رسالتها بأبسط طريقة.</p>
        </motion.section>

        <Link href="/about/ahmad/" aria-label={`الصفحة الشخصية: ${NAME}`} className="flex items-center gap-2 rounded-full bg-gradient-to-l from-[#FFC24D] to-[#FF8FCB] px-8 py-3 font-heading text-lg font-extrabold text-[#2A1300] shadow-[0_10px_30px_-8px_rgba(255,194,77,0.8)] transition-transform hover:scale-105">
          اعرف عني أكتر <ArrowLeft className="size-5" />
        </Link>

        {info && hasContacts(info.ahmad) && (
          <section aria-labelledby="contact" className="flex w-full flex-col items-center gap-5">
            <h2 id="contact" className="font-heading text-3xl font-extrabold">تواصل معايا</h2>
            <Contacts person={info.ahmad} name={NAME} />
          </section>
        )}

        {info?.abdullah && <Friend person={info.abdullah} />}

        <AboutInfo />

        <Link href="/privacy/" className="text-sm text-white/70 underline underline-offset-4 hover:text-[#FFC24D]">الخصوصية وحماية بيانات الأطفال</Link>
      </div>
    </main>
  );
}
