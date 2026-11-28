"use client";
import { useEffect, useState } from "react";
import { Download, MoreVertical, PlusSquare, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { installKind, promptInstall, type InstallKind } from "@/lib/install";
import { useTour } from "./tour-provider";

// التثبيت على الجهاز: المنصة تعرف الجهاز لوحدها، وتسأل فقط لو مش عارفة
type Device = "android" | "ios" | "desktop";
const Row = ({ n, children }: { n: string; children: React.ReactNode }) => (
  <li className="flex items-center gap-2 rounded-2xl bg-secondary/70 p-2.5 text-sm leading-6"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-gold font-heading font-extrabold text-[#3D2600]">{n}</span><span>{children}</span></li>
);

export function InstallSteps({ onDone }: { onDone: () => void }) {
  const tour = useTour();
  const t = (m: string, f: string) => tour?.txt({ m, f }) ?? f;
  const [kind, setKind] = useState<InstallKind>("unknown");
  const [picked, setPicked] = useState<Device | null>(null);
  useEffect(() => {
    const f = () => setKind(installKind());
    f();
    window.addEventListener("serah-install-ready", f);
    return () => window.removeEventListener("serah-install-ready", f);
  }, []);
  useEffect(() => { if (kind === "installed") onDone(); }, [kind, onDone]);

  const k: InstallKind = kind === "unknown" && picked ? (picked === "android" ? "android-manual" : picked === "ios" ? "ios-safari" : "unknown") : kind;
  if (k === "android-prompt" || k === "desktop-prompt") {
    return <Button variant="gold" size="lg2" className="w-full" data-testid="install-now" onClick={async () => { if ((await promptInstall()) === "accepted") onDone(); }}><Download /> {t("ثبّت المنصة دلوقتي", "ثبّتي المنصة دلوقتي")}</Button>;
  }
  if (k === "ios-safari" || k === "ios-other") {
    return (
      <ol data-testid="install-ios" className="flex flex-col gap-1.5">
        <Row n="١">{k === "ios-safari" ? t("اضغط زرار المشاركة (تحت في الآيفون، وفوق في الآيباد)", "اضغطي زرار المشاركة (تحت في الآيفون، وفوق في الآيباد)") : t("اضغط زرار المشاركة فوق جنب العنوان", "اضغطي زرار المشاركة فوق جنب العنوان")} <Share className="inline size-4 text-gold" /></Row>
        <Row n="٢">{t("انزل واختار «إضافة إلى الشاشة الرئيسية»", "انزلي واختاري «إضافة إلى الشاشة الرئيسية»")} <PlusSquare className="inline size-4 text-gold" /></Row>
        <Row n="٣">{t("اضغط «إضافة»، وافتح المنصة من أيقونتها وسجّل دخول تاني جواها", "اضغطي «إضافة»، وافتحي المنصة من أيقونتها وسجّلي دخول تاني جواها")}</Row>
      </ol>
    );
  }
  if (k === "mac-safari") {
    return <ol className="flex flex-col gap-1.5"><Row n="١">{t("من قائمة «ملف» فوق اختار «إضافة إلى Dock»", "من قائمة «ملف» فوق اختاري «إضافة إلى Dock»")}</Row><Row n="٢">{t("وافتح المنصة من الـ Dock زي أي برنامج", "وافتحي المنصة من الـ Dock زي أي برنامج")}</Row></ol>;
  }
  if (k === "android-manual") {
    return (
      <ol data-testid="install-android" className="flex flex-col gap-1.5">
        <Row n="١">{t("اضغط قائمة المتصفح (التلات نقط)", "اضغطي قائمة المتصفح (التلات نقط)")} <MoreVertical className="inline size-4 text-gold" /></Row>
        <Row n="٢">{t("اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق»", "اختاري «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق»")}</Row>
      </ol>
    );
  }
  // متصفح مش معروف: نسأل عن الجهاز ثم نوري الطريقة
  return (
    <div data-testid="install-pick" className="flex flex-col gap-2">
      <p className="text-sm font-bold">{t("بتفتح المنصة من إيه؟", "بتفتحي المنصة من إيه؟")}</p>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" size="lg2" onClick={() => setPicked("android")}>أندرويد</Button>
        <Button variant="secondary" size="lg2" onClick={() => setPicked("ios")}>آيفون</Button>
        <Button variant="secondary" size="lg2" onClick={() => setPicked("desktop")}>كمبيوتر</Button>
      </div>
      {picked === "desktop" && <p className="rounded-2xl bg-secondary p-3 text-sm leading-7">{t("افتح المنصة من كروم أو إيدج، وهيظهرلك زرار التثبيت فوق في شريط العنوان.", "افتحي المنصة من كروم أو إيدج، وهيظهرلك زرار التثبيت فوق في شريط العنوان.")}</p>}
    </div>
  );
}
