"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { AdminSection, AdminVideo, LearnAudience } from "@/lib/learn";
import { Thumb } from "@/components/learn/learn-player";
import { SaveBar, SortableList } from "@/components/sortable-list";
import { cn } from "@/lib/utils";

export type OrderView = "" | LearnAudience;
// ترتيب لسه ما اتحفظش: المفتاح «نوع الحساب:القسم» (القسم * = ترتيب الأقسام نفسها)، وnull = ارجع للترتيب الأساسي
export type Drafts = Record<string, string[] | null>;
export const toOrders = (d: Drafts) => Object.entries(d).map(([k, ids]) => { const i = k.indexOf(":"); return { role: k.slice(0, i), section_id: k.slice(i + 1), ids }; });

// ترتيب خاص فوق الأساسي: اللي مش متذكر فيه (فيديو جديد) ييجي في الآخر
const apply = (base: string[], own?: string[] | null) => own?.length ? [...own.filter((i) => base.includes(i)), ...base.filter((i) => !own.includes(i))] : base;

// ترتيب الفيديوهات جوه كل قسم: أساسي لكل الناس، أو خاص بنوع حساب معين
export function OrderTab({ sections, sectionOrders, videos, views, drafts, setDrafts, busy, onSave }: {
  sections: AdminSection[]; sectionOrders: Partial<Record<LearnAudience, string[]>>; videos: AdminVideo[]; views: [LearnAudience, string][]; drafts: Drafts; setDrafts: React.Dispatch<React.SetStateAction<Drafts>>; busy: boolean; onSave: () => void;
}) {
  const [view, setView] = useState<OrderView>("");
  const byId = new Map(videos.map((v) => [v.video_id, v]));
  const dirty = Object.keys(drafts).length;
  // ترتيب الأقسام نفسها: أساسي، أو خاص بنوع الحساب
  const secKey = `${view}:*`, secBase = apply(sections.map((s) => s.section_id), drafts[":*"]);
  const secOwn = view ? (drafts[secKey] === undefined ? sectionOrders[view] : drafts[secKey]) : null;
  const secById = new Map(sections.map((s) => [s.section_id, s]));
  const rows = apply(secBase, secOwn).map((i) => secById.get(i)!).map((s) => {
    const key = `${view}:${s.section_id}`, draft = drafts[key];
    const base = apply(s.videos, drafts[`:${s.section_id}`]);
    const own = view ? (draft === undefined ? s.orders[view] : draft) : null;
    const ids = (view ? apply(base, own) : base).filter((i) => { const v = byId.get(i); return !!v && (!view || (v.visible && v.audience.includes(view))); });
    return { s, key, ids, custom: !!own?.length };
  }).filter((r) => r.ids.length && (!view || r.s.visible));
  const set = (key: string, ids: string[] | null) => setDrafts((d) => ({ ...d, [key]: ids }));

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="الترتيب عند مين" className="flex flex-wrap gap-2">
        {([["", "الترتيب الأساسي"], ...views] as [OrderView, string][]).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={cn("h-11 rounded-full border px-4 text-sm font-bold transition active:scale-95", view === k ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{l}</button>
        ))}
      </div>
      <p className="text-sm leading-7 text-muted-foreground">{view ? "دي الفيديوهات زي ما النوع ده بيشوفها. أي تغيير هنا ليهم هم بس." : "الترتيب ده عند كل الناس، إلا أي نوع حساب عملت له ترتيب خاص."}</p>
      {!rows.length && <p className="rounded-[24px] border bg-card p-8 text-center text-muted-foreground">مفيش فيديوهات تترتب هنا</p>}
      {rows.length > 1 && (
        <section aria-label="ترتيب الأقسام" className="rounded-[24px] border-2 border-primary/40 bg-card p-3 shadow-soft">
          <Head title="الأقسام نفسها" custom={!!view && !!secOwn?.length} busy={busy} onReset={() => set(secKey, null)} />
          <SortableList label="ترتيب الأقسام" busy={busy} onChange={(x) => set(secKey, x)} items={rows.map(({ s }) => ({ id: s.section_id, label: s.title, note: s.visible ? undefined : "مخفي" }))} />
        </section>
      )}
      {rows.map(({ s, key, ids, custom }) => (
        <section key={key} aria-label={s.title} className="rounded-[24px] border bg-card p-3 shadow-soft">
          <Head title={s.title} custom={!!view && custom} busy={busy} onReset={() => set(key, null)} />
          <SortableList label={`ترتيب ${s.title}`} busy={busy} onChange={(x) => set(key, x)}
            items={ids.map((id) => { const v = byId.get(id)!; return { id, label: v.title, note: v.visible ? undefined : "مخفي", media: <span className="pointer-events-none hidden aspect-video w-16 shrink-0 overflow-hidden rounded-xl sm:block"><Thumb v={v} /></span> }; })} />
        </section>
      ))}
      {dirty > 0 && <SaveBar busy={busy} onSave={onSave} onCancel={() => setDrafts({})} />}
    </div>
  );
}

export function Head({ title, custom, busy, onReset }: { title: string; custom: boolean; busy: boolean; onReset: () => void }) {
  return (
    <div className="mb-2 flex min-h-11 flex-wrap items-center gap-2">
      <h2 className="font-heading text-lg font-extrabold">{title}</h2>
      {custom && <><span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold">ترتيب خاص</span>
        <button type="button" disabled={busy} onClick={onReset} className="ms-auto flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-muted-foreground hover:bg-secondary"><RotateCcw className="size-4" /> ارجع للأساسي</button></>}
    </div>
  );
}
