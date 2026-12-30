import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

// زر «من نحن» الواضح: صغير (compact) فوق في شاشات الدخول حتى يظهر على الموبايل من غير نزول، وكبير في رئيسية الطفل
export function AboutButton({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/about/" className={cn("group inline-flex shrink-0 items-center whitespace-nowrap justify-center rounded-full border-2 border-gold bg-gold/15 font-heading font-extrabold text-foreground shadow-soft backdrop-blur-md transition-all hover:bg-gold/30 focus-visible:ring-3 focus-visible:ring-gold/50 focus-visible:outline-none active:scale-95", compact ? "h-10 gap-1 px-3 text-base" : "h-12 gap-2 px-7 text-lg", className)}>
      <Sparkles aria-hidden className={compact ? "size-4 text-gold" : "size-5 text-gold"} /> من نحن {!compact && <ArrowLeft aria-hidden className="size-5 transition-transform group-hover:-translate-x-1" />}
    </Link>
  );
}
