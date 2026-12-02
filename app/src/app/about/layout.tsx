import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/about/",
  title: "من نحن | المُنْتَهَى",
  description: "تعرّف على منصة المُنْتَهَى للأطفال: من أسسها ولماذا، وماذا تقدّم من قصص الأنبياء والقرآن الكريم والصلاة والأذكار ومحاضرات المعلمات، مع إجابات الأسئلة الشائعة.",
});

export default function AboutLayout({ children }: { children: ReactNode }) { return children; }
