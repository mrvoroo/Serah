"use client";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { KidBuddy } from "@/components/kid-buddy";
import { useTour } from "./tour-provider";

// ترحيب أول مرة: الشخصية تعرض رحلة التعلّم (مرة واحدة لكل يوزر)
export function TourWelcome({ onStart, onLater }: { onStart: () => void; onLater: () => void }) {
  const tour = useTour();
  const t = (m: string, f: string) => tour?.txt({ m, f }) ?? f;
  const kid = tour?.role === "kid";
  return (
    <Dialog open onOpenChange={(o) => !o && onLater()}>
      <DialogContent data-testid="tour-welcome" className="rounded-[28px] text-center sm:max-w-sm">
        <div className="mx-auto"><KidBuddy mood="helping" size={130} /></div>
        <DialogHeader className="items-center text-center">
          <DialogTitle className="font-heading text-2xl font-extrabold">{kid ? t("أهلًا يا بطل! 👋", "أهلًا يا قمورة! 👋") : "رحلة التعلّم 🌙"}</DialogTitle>
          <DialogDescription className="text-base leading-8">
            {kid ? t("تعالَ أوريك المنصة خطوة خطوة، هتبقى سهلة خالص!", "تعالي أوريكِ المنصة خطوة خطوة، هتبقى سهلة خالص!")
              : t("تحب أوريك المنصة خطوة خطوة؟ هنمشي مع بعض مرحلة مرحلة، وكل مرحلة تخلصها تفتح اللي بعدها.", "تحبي أوريكِ المنصة خطوة خطوة؟ هنمشي مع بعض مرحلة مرحلة، وكل مرحلة تخلصيها تفتح اللي بعدها.")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button variant="hero" size="xl" onClick={onStart} data-testid="tour-welcome-start"><Sparkles /> يلا نبدأ</Button>
          <Button variant="ghost" size="lg2" onClick={onLater} data-testid="tour-welcome-later">بعدين</Button>
          <p className="text-xs text-muted-foreground">{t("تلاقي الرحلة في أي وقت من البطاقة في الصفحة الرئيسية.", "تلاقي الرحلة في أي وقت من البطاقة في الصفحة الرئيسية.")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
