"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { KID_ORDER, surahRef } from "@/lib/surahs";
import { cn } from "@/lib/utils";
import { g } from "@/lib/kid-text";

// ملاحظة تقييم التلاوة: المعلمة بتكتب فيها كل الأخطاء بالتفصيل (لحد ٥٠٠٠ حرف)، وممكن فيها آيات بالتشكيل وعلامات المصحف
export const NOTE_MAX = 5000;
// أي كلمة فيها تشكيل أو علامات مصحف بتتكتب بخط المصحف (خط المنصة العادي بيلخبط مكان التشكيل)
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0671\u08D3-\u08FF]/;
export const hasMarks = (s: string) => MARKS.test(s);
const ar = (n: number) => n.toLocaleString("ar-EG");

// عرض الملاحظة زي ما اتكتبت بالظبط: السطور، والتشكيل بخط المصحف، والنص كنص بس (مفيش HTML)
export function NoteText({ text, className }: { text: string; className?: string }) {
  return (
    <p dir="rtl" data-testid="review-note" className={cn("whitespace-pre-wrap break-words leading-9 [overflow-wrap:anywhere]", className)}>
      {text.split(/(\s+)/).map((w, i) => (hasMarks(w) ? <span key={i} className="font-quran text-[1.2em] leading-[2.2]">{w}</span> : w))}
    </p>
  );
}

type G = "m" | "f";
const EMOJI: { label: string; list: string[] }[] = [
  { label: "تشجيع", list: ["⭐", "🌟", "✨", "👏", "💪", "🏆", "🎉", "❤️", "🤲"] },
  { label: "تمام", list: ["✅", "👌", "💯"] },
  { label: "أخطاء وملاحظات", list: ["❌", "⚠️", "🔁", "✏️", "📖", "🎧", "👂"] },
];
const PHRASES: [string, string][] = [
  ["ما شاء الله، تلاوة جميلة 🌟", "ما شاء الله، تلاوة جميلة 🌟"],
  ["أحسنت، كمّل كده 💪", "أحسنتِ، كمّلي كده 💪"],
  ["بارك الله فيك 🤲", "بارك الله فيكِ 🤲"],
  ["الحفظ ممتاز، فاضل نظبط التجويد ✨", "الحفظ ممتاز، فاضل نظبط التجويد ✨"],
  ["❌ غلط في آية ", "❌ غلط في آية "],
  ["راجع الآية دي تاني 🔁", "راجعي الآية دي تاني 🔁"],
  ["⚠️ خلي بالك من المد", "⚠️ خلي بالك من المد"],
  ["⚠️ خلي بالك من التشكيل", "⚠️ خلي بالك من التشكيل"],
  ["ركّز في مخارج الحروف", "ركّزي في مخارج الحروف"],
  ["اسمع الشيخ وكرّر وراه 🎧", "اسمعي الشيخ وكرّري وراه 🎧"],
];

// المحرر: المربع بيكبر مع الكتابة، وتحته إيموجي وجُمل جاهزة بضغطة.
// الضغطة بتحط الإيموجي مكان المؤشر، والجملة في سطر جديد. على الموبايل الضغطة ما بتفتحش الكيبورد (إلا لو كانت مفتوحة)
export function NoteEditor({ value, onChange, gender = "m" }: { value: string; onChange: (v: string) => void; gender?: G }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const sel = useRef<[number, number]>([value.length, value.length]);
  const [tab, setTab] = useState<"emoji" | "phrase">("emoji");
  const grow = () => { const t = ta.current; if (!t) return; t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight + 2, Math.round(window.innerHeight * 0.45))}px`; };
  useEffect(grow, [value]);
  const remember = () => { const t = ta.current; if (t) sel.current = [t.selectionStart, t.selectionEnd]; };
  const insert = (raw: string, line: boolean) => {
    const t = ta.current, focused = typeof document !== "undefined" && document.activeElement === t;
    let [a, b] = focused && t ? [t.selectionStart, t.selectionEnd] : sel.current;
    a = Math.min(a, value.length); b = Math.min(Math.max(a, b), value.length);
    const before = value.slice(0, a), after = value.slice(b);
    let add = raw;
    if (line) { if (before && !before.endsWith("\n")) add = "\n" + add; }
    else { if (before && !/\s$/.test(before)) add = " " + add; if (!after || !/^\s/.test(after)) add += " "; }
    const room = NOTE_MAX - (before.length + after.length);
    if (room <= 0) return;
    add = add.slice(0, room);
    const next = before + add + after, at = before.length + add.length;
    onChange(next);
    sel.current = [at, at];
    requestAnimationFrame(() => { const x = ta.current; if (!x) return; if (focused) { x.focus(); x.setSelectionRange(at, at); } grow(); });
  };
  const left = NOTE_MAX - value.length;
  return (
    <div className="flex flex-col gap-2">
      <textarea ref={ta} dir="rtl" value={value} maxLength={NOTE_MAX} rows={4} aria-label="الملاحظة" data-testid="note-input"
        onChange={(e) => { onChange(e.target.value); sel.current = [e.target.selectionStart, e.target.selectionEnd]; }}
        onSelect={remember} onKeyUp={remember} onClick={remember} onBlur={remember}
        placeholder={"اكتبي كل الملاحظات، وكل خطأ في سطر. مثال:\n❌ غلط في آية ٣: …\n⚠️ خلي بالك من المد في «الضالين»"}
        className={cn("min-h-32 w-full resize-none rounded-2xl border bg-background px-4 py-3 text-base leading-8 outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          hasMarks(value) && "font-quran text-lg leading-[2.4]")} />
      <p aria-live="polite" className={cn("text-xs font-bold", left < 200 ? "text-destructive" : "text-muted-foreground")}>{ar(value.length)} / {ar(NOTE_MAX)} حرف</p>
      <div className="rounded-2xl border bg-secondary/30 p-2">
        <div role="tablist" aria-label="إضافة سريعة" className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
          {([["emoji", "😊 إيموجي"], ["phrase", "💬 جُمل جاهزة"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn("h-10 rounded-lg text-sm font-bold transition", tab === k ? "bg-card shadow-soft" : "text-muted-foreground")}>{l}</button>
          ))}
        </div>
        {tab === "emoji" ? (
          <div className="flex flex-col gap-2">
            {EMOJI.map((grp) => (
              <div key={grp.label} role="group" aria-label={grp.label}>
                <p className="mb-1 px-1 text-xs font-bold text-muted-foreground">{grp.label}</p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
                  {grp.list.map((e) => (
                    <button key={e} type="button" aria-label={`إضافة ${e}`} onMouseDown={(ev) => ev.preventDefault()} onClick={() => insert(e, false)}
                      className="grid h-11 place-items-center rounded-xl bg-card text-xl shadow-soft transition active:scale-90">{e}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div role="group" aria-label="جُمل جاهزة" className="flex flex-wrap gap-1.5">
            {PHRASES.map(([m, f]) => { const p = gender === "f" ? f : m; return (
              <button key={m} type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => insert(p, true)}
                className="min-h-11 max-w-full rounded-xl bg-card px-3 py-2 text-start text-sm font-bold leading-6 shadow-soft transition active:scale-95">{p.trim()}</button>
            ); })}
          </div>
        )}
      </div>
    </div>
  );
}

// زرار «راجع مع الشيخ»: سورة (الافتراضي سورة التلاوة) ومن آية (اختياري)
export function QuranLinkField({ on, surah, ayah, onChange }: { on: boolean; surah: number; ayah: string; onChange: (v: { on: boolean; surah: number; ayah: string }) => void }) {
  const s = surahRef(surah);
  const bad = !!ayah && (!/^[0-9٠-٩]+$/.test(ayah) || !s || toNum(ayah) < 1 || toNum(ayah) > s.ayahs);
  return (
    <fieldset className="flex flex-col gap-2 rounded-2xl border p-3">
      <label className="flex min-h-11 items-center justify-between gap-3 font-bold">
        <span className="flex items-center gap-2"><BookOpen className="size-5 text-primary" /> زرار «راجع مع الشيخ»</span>
        <input type="checkbox" checked={on} onChange={(e) => onChange({ on: e.target.checked, surah, ayah })} className="size-6 accent-[var(--primary)]" aria-label="زرار راجع مع الشيخ" />
      </label>
      {on && (
        <>
          <div className="grid grid-cols-[1fr_6.5rem] gap-2">
            <label className="flex min-w-0 flex-col gap-1 text-sm font-bold">السورة
              <select value={surah} onChange={(e) => onChange({ on, surah: Number(e.target.value), ayah: "" })} aria-label="سورة المراجعة" className="h-12 w-full min-w-0 rounded-xl border bg-background px-2 text-base">
                {KID_ORDER.map((x) => <option key={x.n} value={x.n}>سورة {x.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">من آية
              <input value={ayah} onChange={(e) => onChange({ on, surah, ayah: e.target.value.trim() })} inputMode="numeric" placeholder="الأول" aria-label="من آية" aria-invalid={bad}
                className={cn("h-12 w-full rounded-xl border bg-background px-3 text-center text-base", bad && "border-destructive")} />
            </label>
          </div>
          {bad ? <p role="alert" className="text-sm font-bold text-destructive">سورة {s?.name} آياتها من ١ لـ {ar(s?.ayahs ?? 0)}</p>
            : <p className="text-xs text-muted-foreground">الطفل هيلاقي زرار يفتح له شاشة القرآن على سورة {s?.name}{ayah && toNum(ayah) >= 1 ? ` من آية ${ar(toNum(ayah))}` : ""}.</p>}
        </>
      )}
    </fieldset>
  );
}
// أرقام عربي أو إنجليزي
export const toNum = (v: string) => Number(String(v).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))));
export const ayahOk = (surah: number, ayah: string) => !ayah || (/^[0-9٠-٩]+$/.test(ayah) && toNum(ayah) >= 1 && toNum(ayah) <= (surahRef(surah)?.ayahs ?? 0));

// الزرار عند الطفل
export function ReviewLink({ surah, ayah, name, className }: { surah: number; ayah: number; name: string; className?: string }) {
  if (!surah) return null;
  return (
    <Link href={`/kid/quran/?surah=${surah}${ayah > 1 ? `&ayah=${ayah}` : ""}`} data-testid="review-quran"
      className={cn("flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-hero px-4 py-2 text-center font-bold leading-7 text-white shadow-soft transition active:scale-[0.98]", className)}>
      📖 {g("راجع", "راجعي")} سورة {name || surahRef(surah)?.name}{ayah > 1 ? ` من آية ${ar(ayah)}` : ""} مع الشيخ
    </Link>
  );
}
