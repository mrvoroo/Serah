"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { session } from "@/lib/api";
import { useHomeOrder } from "@/hooks/use-home-order";
import { useHydrated } from "@/hooks/use-hydrated";
import { Icon3D } from "@/components/icon3d";
import { BlurFade } from "@/components/ui/blur-fade";
import { useLiveReady } from "@/components/live/live-banner";
import { guardNav } from "@/components/tour/nav-guard";
import { SECTIONS, visibleItems, type SectionId } from "@/lib/teacher-sections";

// شاشة القسم: مربعات كبيرة، كل مربع وظيفة واحدة بأيقونة واسم وسطر بيشرحها (زي شاشة الأطفال، سهلة وواضحة)
export function SectionScreen({ id }: { id: SectionId }) {
  const s = SECTIONS.find((x) => x.id === id)!;
  const hydrated = useHydrated();
  const role = hydrated ? session.user()?.role : undefined;
  const live = useLiveReady();
  const order = useHomeOrder();
  const items = order(id, visibleItems(s, role, live), (it) => it.href);
  return (
    <div className="flex flex-col gap-4">
      <div className={`relative flex items-center gap-4 overflow-hidden rounded-[28px] bg-gradient-to-l ${s.tone} p-5 text-white shadow-soft`}>
        <Icon3D name={s.icon} size={72} float />
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-2xl font-extrabold lg:text-3xl">{s.title}</h1>
          <p className="mt-1 text-white/90">{s.hint}</p>
        </div>
      </div>
      <Link href="/teacher/" className="flex h-12 w-fit items-center gap-2 rounded-2xl bg-secondary px-4 font-bold transition active:scale-95">
        <ArrowRight className="size-5" /> رجوع للرئيسية
      </Link>
      <ul aria-label={s.title} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((it, i) => (
          <li key={it.href}>
            <BlurFade delay={0.03 + i * 0.03} className="h-full">
              <Link href={it.href} data-tour={`nav:${it.href}`} onClick={guardNav(it.href)}
                className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-[24px] border bg-card p-4 text-center shadow-soft transition hover:border-primary/50 hover:shadow-lg active:scale-[0.97]">
                <Icon3D name={it.icon} size={56} />
                <span className="font-heading text-lg font-extrabold leading-snug">{it.label}</span>
                <span className="text-sm leading-6 text-muted-foreground">{it.hint}</span>
                {it.min && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">للأدمن</span>}
              </Link>
            </BlurFade>
          </li>
        ))}
      </ul>
    </div>
  );
}
