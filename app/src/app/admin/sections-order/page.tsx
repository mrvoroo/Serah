"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { orderGroups, sortBy, type OrderRole, type RoleOrders } from "@/lib/home-order";
import { Head } from "@/components/learn/learn-order";
import { SaveBar, SortableList } from "@/components/sortable-list";
import { Icon3D } from "@/components/icon3d";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const ROLES: [OrderRole, string][] = [["student", "الأطفال"], ["parent", "أولياء الأمور"], ["teacher", "المعلمات"], ["admin", "المعلمات الأدمن"]];

// ترتيب أقسام المنصة عند كل نوع حساب (المطوّر بس)
export default function SectionsOrder() {
  const { data, error, reload } = useApi<Partial<Record<OrderRole, RoleOrders>>>("homeOrderAdmin");
  const [role, setRole] = useState<OrderRole>("student");
  const [drafts, setDrafts] = useState<Record<string, string[] | null>>({}); // «النوع:المجموعة»، وnull = الترتيب الأصلي
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api("homeOrderSave", { orders: Object.entries(drafts).map(([k, ids]) => { const [r, group] = k.split(":"); return { role: r, group, ids }; }) });
      await reload(); setDrafts({}); toast.success("الترتيب اتحفظ، وهيظهر لهم أول ما يفتحوا المنصة");
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/" className="flex h-11 w-fit items-center gap-2 rounded-2xl bg-secondary px-4 font-bold"><ArrowRight className="size-5" /> لوحة المطوّر</Link>
      <div className="flex items-center gap-3"><Icon3D name="clipboard" size={52} float /><div><h1 className="font-heading text-2xl font-extrabold">ترتيب الأقسام</h1><p className="text-sm text-muted-foreground">كل نوع حساب ليه ترتيبه، والتغيير عند نوع ما بيأثرش على التاني</p></div></div>
      <div role="group" aria-label="نوع الحساب" className="flex flex-wrap gap-2">
        {ROLES.map(([k, l]) => <button key={k} type="button" aria-pressed={role === k} onClick={() => setRole(k)} className={cn("h-11 rounded-full border px-4 text-sm font-bold transition active:scale-95", role === k ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{l}</button>)}
      </div>
      {error && <p role="alert" className="rounded-2xl bg-destructive/10 p-3 font-bold text-destructive">{error} <button type="button" onClick={reload} className="underline">إعادة المحاولة</button></p>}
      {!data ? !error && <Skeleton className="h-80 rounded-[24px]" /> : orderGroups(role).map((gr) => {
        const key = `${role}:${gr.id}`, own = drafts[key] === undefined ? data[role]?.[gr.id] : drafts[key];
        return (
          <section key={key} aria-label={gr.title} className="rounded-[24px] border bg-card p-3 shadow-soft">
            <Head title={gr.title} custom={!!own?.length} busy={busy} onReset={() => setDrafts((d) => ({ ...d, [key]: null }))} />
            <SortableList label={`ترتيب ${gr.title}`} busy={busy} onChange={(ids) => setDrafts((d) => ({ ...d, [key]: ids }))}
              items={sortBy(gr.items, (x) => x.id, own).map((x) => ({ id: x.id, label: x.label, media: <span className="pointer-events-none shrink-0"><Icon3D name={x.icon} size={32} /></span> }))} />
          </section>
        );
      })}
      {Object.keys(drafts).length > 0 && <SaveBar busy={busy} onSave={save} onCancel={() => setDrafts({})} />}
    </div>
  );
}
