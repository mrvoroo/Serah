import teacher from "@/content/tour/teacher.json";
import admin from "@/content/tour/admin.json";
import parent from "@/content/tour/parent.json";
import kid from "@/content/tour/kid.json";
import type { Role } from "@/lib/api";
import type { Stage, TourRole, Txt } from "./types";

// مراحل كل دور: الأدمن = مراحل المعلمة، ومراحل الأدمن تدخل بعد المرحلة المذكورة في after
export const tourRole = (r?: Role): TourRole | null => (r === "teacher" ? "teacher" : r === "admin" ? "admin" : r === "parent" ? "parent" : r === "student" ? "kid" : null);

let override: Stage[] | null = null; // للاختبارات فقط
export const overrideStages = (s: Stage[] | null) => { override = s; };

export function stagesFor(role: TourRole): Stage[] {
  if (override) return override;
  const t = teacher as Stage[];
  if (role === "teacher") return t;
  if (role === "parent") return parent as Stage[];
  if (role === "kid") return kid as Stage[];
  const out = [...t];
  for (const a of admin as Stage[]) {
    const lastAdminAfter = out.map((s, i) => [s, i] as const).filter(([s]) => s.id === a.after || (s.after && s.after === a.after)).pop();
    const at = lastAdminAfter ? lastAdminAfter[1] + 1 : out.length;
    out.splice(at, 0, a);
  }
  return out;
}

// أول خطوة تلقائية في كل مرحلة تجربة
export const PRACTICE_INTRO: Record<TourRole, Txt> = {
  teacher: "دي بيانات تجريبية علشان تتعلمي براحتك 🌷 مفيش حاجة هتتحفظ، وكلها هتتمسح لما تخلصي.",
  admin: "دي بيانات تجريبية علشان تتعلمي براحتك 🌷 مفيش حاجة هتتحفظ، وكلها هتتمسح لما تخلصي.",
  parent: { m: "دي بيانات تجريبية علشان تتعلم براحتك 🌷 مفيش حاجة هتتحفظ، وكلها هتتمسح لما تخلص.", f: "دي بيانات تجريبية علشان تتعلمي براحتك 🌷 مفيش حاجة هتتحفظ، وكلها هتتمسح لما تخلصي." },
  kid: { m: "ده لعب تجريبي يا بطل! 😉 مش هيتحسب، جرّب براحتك.", f: "ده لعب تجريبي يا قمورة! 😉 مش هيتحسب، جرّبي براحتك." },
};
