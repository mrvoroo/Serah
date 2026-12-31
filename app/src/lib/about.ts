"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

// طرق التواصل في «من نحن»: المطوّر يعدّلها من /admin/about/ (الخلفية: aboutInfo للزوار، aboutAdmin وaboutSave للمطوّر)
export type LinkType = "portfolio" | "email" | "linkedin" | "instagram" | "youtube" | "tiktok" | "x" | "facebook" | "github" | "link";
export type AboutLink = { type: LinkType; value: string; label: string };
export type PublicPerson = { links: AboutLink[]; phone: { code: string; num: string; wa: boolean; call: boolean } | null };
export type AboutPublic = { ahmad: PublicPerson; abdullah: PublicPerson | null };
export type EditPhone = { iso: string; code: string; num: string; on: boolean; wa: boolean; call: boolean };
export type EditPerson = { links: (AboutLink & { on: boolean })[]; phone: EditPhone };
export type AboutEdit = { abdullah: boolean; people: { ahmad: EditPerson; abdullah: EditPerson } };

export const LINK_TYPES: Record<LinkType, { name: string; hint: string }> = {
  portfolio: { name: "شوف شغلي", hint: "لينك البورتفوليو" },
  email: { name: "الإيميل", hint: "name@example.com" },
  linkedin: { name: "لينكد إن", hint: "https://www.linkedin.com/in/…" },
  instagram: { name: "إنستجرام", hint: "https://www.instagram.com/…" },
  youtube: { name: "يوتيوب", hint: "https://www.youtube.com/@…" },
  tiktok: { name: "تيك توك", hint: "https://www.tiktok.com/@…" },
  x: { name: "إكس (تويتر)", hint: "https://x.com/…" },
  facebook: { name: "فيسبوك", hint: "https://www.facebook.com/…" },
  github: { name: "جيت هب", hint: "https://github.com/…" },
  link: { name: "لينك", hint: "https://…" },
};

const noPhone = (): EditPhone => ({ iso: "SA", code: "966", num: "", on: false, wa: true, call: true });
// الأساسي لحد أول حفظ (أو لو الخلفية ما ردّتش). ممنوع يتكتب هنا رقم أو أي حاجة مخفية: المستودع والموقع مفتوحين للكل
export const DEFAULT_EDIT = (): AboutEdit => ({
  abdullah: false,
  people: {
    ahmad: { links: [{ type: "email", value: "ahmad.a.asalia@gmail.com", label: "", on: true }, { type: "linkedin", value: "https://www.linkedin.com/in/ahmxash/", label: "", on: true }], phone: noPhone() },
    abdullah: { links: [], phone: noPhone() },
  },
});
// نفس اللي الخلفية بتخرجه للزوار (للأساسي وللمعاينة)
export const toPublic = (p: EditPerson): PublicPerson => ({
  links: p.links.filter((l) => l.on && l.value.trim()).map(({ type, value, label }) => ({ type, value, label })),
  phone: p.phone.on && p.phone.num ? { code: p.phone.code, num: p.phone.num, wa: p.phone.wa, call: p.phone.call } : null,
});

const FALLBACK: AboutPublic = { ahmad: toPublic(DEFAULT_EDIT().people.ahmad), abdullah: null };
// undefined = لسه بيحمّل
export function useAboutInfo() {
  const [info, setInfo] = useState<AboutPublic | undefined>();
  useEffect(() => {
    let on = true;
    api<AboutPublic | null>("aboutInfo").then((d) => on && setInfo(d?.ahmad ? d : FALLBACK)).catch(() => on && setInfo(FALLBACK));
    return () => { on = false; };
  }, []);
  return info;
}

// كود الدولة: الاسم العربي من المتصفح، والعلم من رمز الدولة
const DIAL = "SA966 EG20 AE971 KW965 QA974 BH973 OM968 YE967 JO962 PS970 LB961 SY963 IQ964 SD249 LY218 TN216 DZ213 MA212 MR222 SO252 DJ253 KM269 TR90 MY60 ID62 PK92 IN91 BD880 AF93 IR98 NG234 KE254 ET251 TD235 SN221 ZA27 GB44 IE353 DE49 FR33 IT39 ES34 PT351 NL31 BE32 CH41 AT43 SE46 NO47 DK45 FI358 PL48 GR30 CY357 RU7 UA380 US1 CA1 BR55 AR54 MX52 AU61 NZ64 CN86 JP81 KR82 SG65 TH66 PH63";
export const COUNTRIES = DIAL.split(" ").map((s) => ({ iso: s.slice(0, 2), code: s.slice(2) }));
const NAMES: Record<string, string> = { PS: "فلسطين", GB: "بريطانيا", US: "أمريكا" };
export function countryName(iso: string) {
  try { return NAMES[iso] ?? new Intl.DisplayNames(["ar"], { type: "region" }).of(iso) ?? iso; } catch { return iso; }
}
export const flag = (iso: string) => String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0)));
// أرقام عربية ومسافات وشرط، والصفر الأول، وكود الدولة لو اتكتب مع الرقم (+966…)
export function cleanNumber(raw: string, code: string) {
  const s = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  let n = s.replace(/\D/g, "");
  if (/^\s*(\+|00)/.test(s)) { n = n.replace(/^00/, ""); if (n.startsWith(code)) n = n.slice(code.length); }
  else if (n.length > 10 && n.startsWith(code)) n = n.slice(code.length); // 9665… من غير +
  return n.replace(/^0+/, "").slice(0, 13);
}
