"use client";
import { useState } from "react";
import { Reorder, useDragControls } from "motion/react";
import { ArrowDown, ArrowUp, GripVertical, Loader2, RotateCcw, Save } from "lucide-react";
import type { AdminSection, AdminVideo, LearnAudience } from "@/lib/learn";
import { Thumb } from "@/components/learn/learn-player";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type OrderView = "" | LearnAudience;
// ترتيب لسه ما اتحفظش: المفتاح «نوع الحساب:القسم»، وnull = ارجع للترتيب الأساسي
export type Drafts = Record<string, string[] | null>;
export const toOrders = (d: Drafts) => Object.entries(d).map(([k, ids]) => { const i = k.indexOf(":"); return { role: k.slice(0, i), section_id: k.slice(i + 1), ids }; });

// ترتيب خاص فوق الأساسي: اللي مش متذكر فيه (فيديو جديد) ييجي في الآخر
const apply = (base: string[], own?: string[] | null) => own?.length ? [...own.filter((i) => base.includes(i)), ...base.filter((i) => !own.includes(i))] : base;

// ترتيب الفيديوهات جوه كل قسم: أساسي لكل الناس، أو خاص بنوع حساب معين
export function OrderTab({ sections, videos, views, drafts, setDrafts, busy, onSave }: {
  sections: AdminSection[]; videos: AdminVideo[]; views: [LearnAudience, string][]; drafts: Drafts; setDrafts: React.Dispatch<React.SetStateAction<Drafts>>; busy: boolean; onSave: () => void;
}) {
  const [view, setView] = useState<OrderView>("");
  const byId = new Map(videos.map((v) => [v.video_id, v]));
  const dirty = Object.keys(drafts).length;
  const rows = sections.map((s) => {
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
      {rows.map(({ s, key, ids, custom }) => (
        <section key={key} aria-label={s.title} className="rounded-[24px] border bg-card p-3 shadow-soft">
          <div className="mb-2 flex min-h-11 flex-wrap items-center gap-2">
            <h2 className="font-heading text-lg font-extrabold">{s.title}</h2>
            {view && custom && <><span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold">ترتيب خاص</span>
              <button type="button" disabled={busy} onClick={() => set(key, null)} className="ms-auto flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-muted-foreground hover:bg-secondary"><RotateCcw className="size-4" /> ارجع للأساسي</button></>}
          </div>
          <Reorder.Group as="ol" axis="y" values={ids} onReorder={(x: string[]) => { if (!busy) set(key, x); }} aria-label={`ترتيب ${s.title}`} className="flex flex-col gap-2">
            {ids.map((id, i) => <Row key={id} id={id} v={byId.get(id)!} i={i} last={i === ids.length - 1} busy={busy}
              onMove={(by) => { const y = [...ids]; [y[i], y[i + by]] = [y[i + by], y[i]]; set(key, y); }} />)}
          </Reorder.Group>
        </section>
      ))}
      {dirty > 0 && (
        <div role="status" className="sticky bottom-28 z-20 flex items-center gap-2 rounded-[20px] border border-primary bg-card p-1 ps-4 shadow-soft lg:bottom-4">
          <span className="flex-1 text-sm font-bold">لسه ما اتحفظش</span>
          <Button variant="ghost" size="lg" className="h-11 rounded-2xl px-3" disabled={busy} onClick={() => setDrafts({})}>إلغاء</Button>
          <Button variant="hero" size="lg" className="h-11 rounded-2xl px-4" disabled={busy} onClick={onSave}>{busy ? <Loader2 className="animate-spin" /> : <Save />} حفظ الترتيب</Button>
        </div>
      )}
    </div>
  );
}

function Row({ id, v, i, last, busy, onMove }: { id: string; v: AdminVideo; i: number; last: boolean; busy: boolean; onMove: (by: number) => void }) {
  const drag = useDragControls();
  return (
    <Reorder.Item as="li" value={id} dragListener={false} dragControls={drag} className="relative flex items-center gap-1 rounded-2xl bg-secondary p-1.5">
      {/* السحب من المقبض بس، عشان الصفحة تتحرك عادي باللمس */}
      <span aria-hidden data-testid="drag" onPointerDown={(e) => { if (!busy) drag.start(e); }} className="grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground active:cursor-grabbing"><GripVertical className="size-5" /></span>
      <span className="pointer-events-none hidden aspect-video w-16 shrink-0 overflow-hidden rounded-xl sm:block"><Thumb v={v} /></span>
      <span className="line-clamp-2 min-w-0 flex-1 px-1 text-sm font-bold leading-6">{(i + 1).toLocaleString("ar-EG")}. {v.title}{!v.visible && <span className="text-destructive"> (مخفي)</span>}</span>
      <Button variant="ghost" size="icon-xl" disabled={busy || i === 0} aria-label={`طلّع ${v.title} لفوق`} onClick={() => onMove(-1)}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-xl" disabled={busy || last} aria-label={`نزّل ${v.title} لتحت`} onClick={() => onMove(1)}><ArrowDown /></Button>
    </Reorder.Item>
  );
}
