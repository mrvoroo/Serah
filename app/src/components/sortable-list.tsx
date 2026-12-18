"use client";
import type { ReactNode } from "react";
import { Reorder, useDragControls } from "motion/react";
import { ArrowDown, ArrowUp, GripVertical, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";

export type SortItem = { id: string; label: string; note?: string; media?: ReactNode };

// قايمة تترتب بالسحب من المقبض أو بالأسهم (إدارة المطوّر)
export function SortableList({ items, label, busy, onChange }: { items: SortItem[]; label: string; busy: boolean; onChange: (ids: string[]) => void }) {
  const ids = items.map((x) => x.id);
  const move = (i: number, by: number) => { const y = [...ids]; [y[i], y[i + by]] = [y[i + by], y[i]]; onChange(y); };
  return (
    <Reorder.Group as="ol" axis="y" values={ids} onReorder={(x: string[]) => { if (!busy) onChange(x); }} aria-label={label} className="flex flex-col gap-2">
      {items.map((it, i) => <Row key={it.id} it={it} i={i} last={i === items.length - 1} busy={busy} onMove={(by) => move(i, by)} />)}
    </Reorder.Group>
  );
}

function Row({ it, i, last, busy, onMove }: { it: SortItem; i: number; last: boolean; busy: boolean; onMove: (by: number) => void }) {
  const drag = useDragControls();
  return (
    <Reorder.Item as="li" value={it.id} dragListener={false} dragControls={drag} className="relative flex items-center gap-1 rounded-2xl bg-secondary p-1.5">
      {/* السحب من المقبض بس، عشان الصفحة تتحرك عادي باللمس */}
      <span aria-hidden data-testid="drag" onPointerDown={(e) => { if (!busy) drag.start(e); }} className="grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground active:cursor-grabbing"><GripVertical className="size-5" /></span>
      {it.media}
      <span className="line-clamp-2 min-w-0 flex-1 px-1 text-sm font-bold leading-6">{(i + 1).toLocaleString("ar-EG")}. {it.label}{it.note && <span className="text-destructive"> ({it.note})</span>}</span>
      <Button variant="ghost" size="icon-xl" disabled={busy || i === 0} aria-label={`طلّع ${it.label} لفوق`} onClick={() => onMove(-1)}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-xl" disabled={busy || last} aria-label={`نزّل ${it.label} لتحت`} onClick={() => onMove(1)}><ArrowDown /></Button>
    </Reorder.Item>
  );
}

export function SaveBar({ busy, onSave, onCancel }: { busy: boolean; onSave: () => void; onCancel: () => void }) {
  return (
    <div role="status" className="sticky bottom-28 z-20 flex items-center gap-2 rounded-[20px] border border-primary bg-card p-1 ps-4 shadow-soft lg:bottom-4">
      <span className="flex-1 text-sm font-bold">لسه ما اتحفظش</span>
      <Button variant="ghost" size="lg" className="h-11 rounded-2xl px-3" disabled={busy} onClick={onCancel}>إلغاء</Button>
      <Button variant="hero" size="lg" className="h-11 rounded-2xl px-4" disabled={busy} onClick={onSave}>{busy ? <Loader2 className="animate-spin" /> : <Save />} حفظ الترتيب</Button>
    </div>
  );
}
