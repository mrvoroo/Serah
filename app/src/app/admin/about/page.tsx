"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { COUNTRIES, DEFAULT_EDIT, LINK_TYPES, cleanNumber, countryName, flag, toPublic, type AboutEdit, type EditPerson, type LinkType } from "@/lib/about";
import { Contacts, hasContacts } from "@/components/about/contacts";
import { Icon3D } from "@/components/icon3d";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

const field = "h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-base";

// «تعديل من نحن» (المطوّر بس): إظهار عبد الله، ولينكات ورقم لكل واحد
export default function AboutAdmin() {
  const { data, error, reload } = useApi<AboutEdit | null>("aboutAdmin");
  const [draft, setDraft] = useState<AboutEdit | null>(null);
  const [busy, setBusy] = useState(false);
  const v = draft ?? (data === undefined ? null : data ?? DEFAULT_EDIT());
  const save = async () => {
    if (!v) return;
    setBusy(true);
    try { await api("aboutSave", v); await reload(); setDraft(null); toast.success("اتحفظ، وظهر في صفحة من نحن"); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const person = (k: "ahmad" | "abdullah") => (p: EditPerson) => v && setDraft({ ...v, people: { ...v.people, [k]: p } });
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/" className="flex h-11 w-fit items-center gap-2 rounded-2xl bg-secondary px-4 font-bold"><ArrowRight className="size-5" /> لوحة المطوّر</Link>
      <div className="flex flex-wrap items-center gap-3"><Icon3D name="sparkles" size={52} float /><div className="flex-1"><h1 className="font-heading text-2xl font-extrabold">تعديل من نحن</h1><p className="text-sm text-muted-foreground">مين يظهر في الصفحة، وطرق التواصل</p></div>
        <Link href="/about/" target="_blank" className="flex h-11 items-center gap-2 rounded-2xl bg-secondary px-4 font-bold">افتح الصفحة <ExternalLink className="size-4" /></Link></div>
      {error && <p role="alert" className="rounded-2xl bg-destructive/10 p-3 font-bold text-destructive">{error} <button type="button" onClick={reload} className="underline">إعادة المحاولة</button></p>}
      {!v ? !error && <Skeleton className="h-80 rounded-[24px]" /> : <>
        <label className="flex items-center gap-3 rounded-[24px] border bg-card p-4 shadow-soft">
          <span className="flex-1 font-heading text-lg font-extrabold">إظهار عبدالله<span className="block font-sans text-sm font-normal text-muted-foreground">{v.abdullah ? "ظاهر: كارته وصفحته ولينكاته" : "مخفي، وبياناته محفوظة هنا"}</span></span>
          <Switch checked={v.abdullah} disabled={busy} onCheckedChange={(x) => setDraft({ ...v, abdullah: x })} aria-label="إظهار عبدالله" className="scale-150" />
        </label>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <PersonCard title="م. احمد" p={v.people.ahmad} busy={busy} onChange={person("ahmad")} />
          <PersonCard title="عبدالله" p={v.people.abdullah} busy={busy} onChange={person("abdullah")} note={v.abdullah ? undefined : "مش هيظهر حاجة من هنا طول ما عبدالله مخفي"} />
        </div>
      </>}
      {draft && (
        <div role="status" className="sticky bottom-28 z-20 flex items-center gap-2 rounded-[20px] border border-primary bg-card p-1 ps-4 shadow-soft lg:bottom-4">
          <span className="flex-1 text-sm font-bold">لسه ما اتحفظش</span>
          <Button variant="ghost" size="lg" className="h-11 rounded-2xl px-3" disabled={busy} onClick={() => setDraft(null)}>إلغاء</Button>
          <Button variant="hero" size="lg" className="h-11 rounded-2xl px-4" disabled={busy} onClick={save}>{busy ? <Loader2 className="animate-spin" /> : <Save />} حفظ</Button>
        </div>
      )}
    </div>
  );
}

function PersonCard({ title, p, busy, note, onChange }: { title: string; p: EditPerson; busy: boolean; note?: string; onChange: (p: EditPerson) => void }) {
  const setLink = (i: number, x: Partial<EditPerson["links"][number]>) => onChange({ ...p, links: p.links.map((l, j) => (j === i ? { ...l, ...x } : l)) });
  const move = (i: number, by: number) => { const y = [...p.links]; [y[i], y[i + by]] = [y[i + by], y[i]]; onChange({ ...p, links: y }); };
  const ph = p.phone, setPhone = (x: Partial<typeof ph>) => onChange({ ...p, phone: { ...ph, ...x } });
  const pub = toPublic(p);
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-4 rounded-[24px] border bg-card p-4 shadow-soft">
      <div><h2 className="font-heading text-xl font-extrabold">{title}</h2>{note && <p className="text-sm text-muted-foreground">{note}</p>}</div>

      <div role="group" aria-label={`رقم ${title}`} className="flex flex-col gap-2 rounded-2xl bg-secondary p-3">
        <label className="flex items-center gap-3 font-bold"><span className="flex-1">رقم التواصل <span className="text-sm font-normal text-muted-foreground">({ph.on ? "ظاهر" : "مخفي"})</span></span>
          <Switch checked={ph.on} disabled={busy} onCheckedChange={(on) => setPhone({ on })} aria-label={`إظهار رقم ${title}`} className="scale-125" /></label>
        <div className="grid gap-2 sm:grid-cols-2">
          <select aria-label="الدولة" disabled={busy} value={ph.iso} onChange={(e) => { const c = COUNTRIES.find((x) => x.iso === e.target.value)!; setPhone({ iso: c.iso, code: c.code }); }} className={field}>
            {COUNTRIES.map((c) => <option key={c.iso} value={c.iso}>{flag(c.iso)} {countryName(c.iso)} (+{c.code})</option>)}
          </select>
          <div dir="ltr" className="flex min-w-0 items-center gap-2"><span className="font-bold">+{ph.code}</span>
            <Input aria-label="الرقم" inputMode="tel" disabled={busy} value={ph.num} placeholder="5XXXXXXXX" onChange={(e) => setPhone({ num: cleanNumber(e.target.value, ph.code) })} className="h-11 rounded-xl bg-background text-base" /></div>
        </div>
        <div className="flex flex-wrap gap-5">
          {([["wa", "زرار واتساب"], ["call", "زرار اتصال"]] as const).map(([k, l]) => <label key={k} className="flex min-h-11 items-center gap-2 font-bold"><input type="checkbox" className="size-5 accent-primary" disabled={busy} checked={ph[k]} onChange={(e) => setPhone({ [k]: e.target.checked })} /> {l}</label>)}
        </div>
      </div>

      <ol aria-label={`لينكات ${title}`} className="flex flex-col gap-2">
        {p.links.map((l, i) => (
          <li key={i} className="flex flex-col gap-2 rounded-2xl bg-secondary p-3">
            <div className="flex items-center gap-1">
              <select aria-label="نوع اللينك" disabled={busy} value={l.type} onChange={(e) => setLink(i, { type: e.target.value as LinkType })} className={field}>
                {Object.entries(LINK_TYPES).map(([k, t]) => <option key={k} value={k}>{k === "portfolio" ? "بورتفوليو" : k === "link" ? "لينك تاني" : t.name}</option>)}
              </select>
              <Button variant="ghost" size="icon-xl" disabled={busy || i === 0} aria-label="طلّع لفوق" onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button variant="ghost" size="icon-xl" disabled={busy || i === p.links.length - 1} aria-label="نزّل لتحت" onClick={() => move(i, 1)}><ArrowDown /></Button>
              <Button variant="ghost" size="icon-xl" disabled={busy} aria-label="امسح اللينك" onClick={() => onChange({ ...p, links: p.links.filter((_, j) => j !== i) })}><Trash2 /></Button>
            </div>
            <Input dir="ltr" aria-label={l.type === "email" ? "الإيميل" : "اللينك"} inputMode={l.type === "email" ? "email" : "url"} disabled={busy} maxLength={400} value={l.value} placeholder={LINK_TYPES[l.type].hint} onChange={(e) => setLink(i, { value: e.target.value })} className="h-11 rounded-xl bg-background text-base" />
            <div className="flex items-center gap-3">
              <Input aria-label="الاسم على الزرار" disabled={busy} maxLength={30} value={l.label} placeholder={`الاسم على الزرار: ${LINK_TYPES[l.type].name}`} onChange={(e) => setLink(i, { label: e.target.value })} className="h-11 rounded-xl bg-background text-base" />
              <label className="flex shrink-0 items-center gap-3 pe-1 text-sm font-bold">{l.on ? "ظاهر" : "مخفي"} <Switch checked={l.on} disabled={busy} onCheckedChange={(on) => setLink(i, { on })} aria-label={`إظهار ${LINK_TYPES[l.type].name}`} className="scale-125" /></label>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="lg2" disabled={busy || p.links.length >= 12} onClick={() => onChange({ ...p, links: [...p.links, { type: "portfolio", value: "", label: "", on: true }] })}><Plus /> ضيف لينك</Button>

      <div role="group" aria-label={`معاينة ${title}`} className="rounded-2xl bg-[#0B0620] p-4 text-center text-white">
        <p className="mb-3 text-sm text-white/70">معاينة اللي هيظهر للناس</p>
        {hasContacts(pub) ? <Contacts person={pub} name={title} /> : <p className="text-sm">مفيش حاجة ظاهرة</p>}
      </div>
    </section>
  );
}
