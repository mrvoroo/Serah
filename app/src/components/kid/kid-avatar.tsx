"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Icon3D, type Icon3DName } from "@/components/icon3d";
import { useMotionAllowed } from "@/lib/tier";
import { cn } from "@/lib/utils";

// أشكال الأطفال: أيقونة ثلاثية الأبعاد (تُخزَّن «3d:اسم») أو إيموجي، بنفس الحركة: ظل، وتطفو، وتكبر عند المرور وتصغر عند الضغط
const ICONS_3D: Icon3DName[] = ["moon", "star", "glowing-star", "sparkles", "trophy", "books", "open-book", "headphone", "game", "bulb",
  "gift", "fire", "kaaba", "mosque", "calendar", "chart", "clipboard", "memo", "bell", "students", "mic", "check", "party", "gem", "rocket",
  "beads", "hourglass", "cap", "thinking", "package", "gear", "key", "speech", "medal1", "medal2", "medal3", "crown", "wave", "sun"];

// البنات: حاجات ناعمة وجميلة. الولاد: أشكال قوية
export const GIRL_AVATARS = ["3d:sparkles", "3d:gem", "3d:moon", "3d:crown", "🎀", "🦋", "🌸", "🌷", "🌹", "🌺", "💐", "🌼", "🧕", "👧", "🦄", "🌈",
  "💖", "💜", "🍓", "🍒", "🧁", "🐰", "🐱", "🦢", "🕊️", "🐝", "🐞", "🍭"];
export const BOY_AVATARS = ["3d:star", "3d:rocket", "3d:trophy", "3d:sun", "🦁", "🦅", "🐯", "🐆", "🐺", "🐻", "🐘", "🐎", "🦈", "🦖", "🐊", "🦏",
  "⭐", "🌟", "⚡", "💪", "🛡️", "⚽", "🏀", "🚀", "✈️", "🚂", "⛰️", "👦"];
export const avatarsFor = (gender?: string) => (gender === "f" ? GIRL_AVATARS : BOY_AVATARS);

// أول حرف مرئي فقط (الإيموجي المركّب زي 🕊️ و👨‍👩‍👧 حرف واحد)، ولازم يكون إيموجي مش حروف أو أرقام
export function cleanEmoji(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  const first = typeof Intl !== "undefined" && "Segmenter" in Intl
    ? (new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)[Symbol.iterator]().next().value?.segment ?? "")
    : Array.from(s)[0] ?? "";
  return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(first) && !/[\p{L}\p{N}]/u.test(first) ? first : "";
}

// يحوّل أي قيمة محفوظة لشكل صالح: أيقونة معروفة، أو إيموجي، أو بديل. يصلح القديم المقصوص (3d:spark → sparkles) وكلمات أولياء الأمور
export function resolveAvatar(value?: string): { icon?: Icon3DName; emoji: string } {
  const v = String(value ?? "").trim();
  if (v.startsWith("3d:")) {
    const n = v.slice(3);
    const hit = ICONS_3D.find((i) => i === n) ?? (n.length >= 3 ? ICONS_3D.find((i) => i.startsWith(n)) : undefined);
    return hit ? { icon: hit, emoji: "" } : { emoji: "⭐" };
  }
  if (v === "mother") return { emoji: "👩" };
  if (v === "father") return { emoji: "👨" };
  return { emoji: cleanEmoji(v) || "⭐" };
}

export function KidAvatar({ value, size = 48, className, float = false, delay = 0 }: { value?: string; size?: number; className?: string; float?: boolean; delay?: number }) {
  const animate = useMotionAllowed();
  const r = resolveAvatar(value);
  if (r.icon) return <Icon3D name={r.icon} size={size} className={className} float={float} delay={delay} />;
  return (
    <motion.span aria-hidden="true" data-avatar-emoji=""
      className={cn("pointer-events-auto grid shrink-0 select-none place-items-center leading-none drop-shadow-[0_8px_14px_rgba(0,0,0,0.25)]", className)}
      style={{ width: size, height: size, fontSize: size * 0.78 }}
      animate={animate && float ? { y: [0, -5, 0], rotate: [0, -3, 0] } : undefined}
      transition={animate && float ? { duration: 3.2, repeat: Infinity, ease: "easeInOut", delay } : undefined}
      whileHover={animate ? { scale: 1.12, rotate: -8 } : undefined}
      whileTap={animate ? { scale: 0.9, rotate: 6 } : undefined}>
      {r.emoji}
    </motion.span>
  );
}

// اختيار شكل الطفل في الإضافة والتعديل: أشكال البنات أو الولاد، وخانة لإيموجي من اختيار المعلمة
export function AvatarPicker({ gender, value, onChange }: { gender: "m" | "f"; value: string; onChange: (v: string) => void }) {
  const list = avatarsFor(gender);
  const custom = !list.includes(value) && !value.startsWith("3d:") ? value : "";
  const [text, setText] = useState(custom);
  const [bad, setBad] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="الشكل" className="grid max-h-56 grid-cols-6 gap-2 overflow-y-auto p-1">
        {list.map((a) => (
          <button key={a} type="button" role="radio" aria-label={`شكل ${resolveAvatar(a).emoji || a.slice(3)}`} aria-checked={value === a} onClick={() => { onChange(a); setText(""); setBad(false); }}
            className={cn("grid aspect-square place-items-center rounded-2xl bg-secondary/60 transition", value === a && "bg-primary/20 ring-2 ring-primary")}>
            <KidAvatar value={a} size={30} />
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm font-bold">
        <span className="shrink-0">أو إيموجي من اختيارك:</span>
        <input aria-label="إيموجي مخصص" value={text} placeholder="🐬" inputMode="text"
          onChange={(e) => { const t = e.target.value; setText(t); const em = cleanEmoji(t); setBad(!!t.trim() && !em); if (em) onChange(em); }}
          className={cn("h-11 w-20 rounded-xl border bg-background text-center text-2xl", custom && value === custom && "ring-2 ring-primary", bad && "border-destructive")} />
        {bad ? <span className="text-xs font-normal text-destructive">اكتبي إيموجي واحد بس</span> : <span className="text-xs font-normal text-muted-foreground">من كيبورد الإيموجي</span>}
      </label>
    </div>
  );
}
