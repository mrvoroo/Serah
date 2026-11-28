import type { Mood } from "@/components/zaid";
import type { Icon3DName } from "@/components/icon3d";

// رحلة التعلّم: أنواع المراحل والخطوات (المحتوى في content/tour/*.json)
export type TourRole = "teacher" | "admin" | "parent" | "kid";
// نص واحد، أو نصان للمذكر والمؤنث (ولي الأمر حسب نوعه، والطفل ولد أو بنت)
export type Txt = string | { m: string; f: string };
export type StepKind = "say" | "point" | "go" | "wait" | "done";
export type Step = {
  kind: StepKind;
  text: Txt;
  target?: string; // قيمة data-tour للعنصر المستهدف
  href?: string; // لخطوة go
  until?: string; // لخطوة wait: action:<x> | route:<path> | tg:linked | tg:practice | installed | push
  mood?: Mood;
  help?: Txt; // «مش شغال؟»
  widget?: "install" | "push" | "tg-link";
};
export type Stage = { id: string; title: Txt; icon: Icon3DName; practice: boolean; pages: string[]; steps: Step[]; after?: string };
export type TourProgress = { done: string[]; skipped: string[]; current: string; hidden: boolean; welcomed: boolean; updated_at?: number };
