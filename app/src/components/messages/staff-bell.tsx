"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Lightbulb, Mic } from "lucide-react";
import { api } from "@/lib/api";
import { KidAvatar } from "@/components/kid/kid-avatar";
import { cn } from "@/lib/utils";

// جرس الكادر: «زيد رفع تلاوة…»، «حبيبة سمّعت حديث…»، «أ. فلانة بعتت اقتراح…»
// بيتحدّث كل دقيقة (وفورًا لما المعلمة ترجع للتاب)، والسيرفر يرد «مفيش جديد» من غير ما يقرا الجداول.
// إشعارات فصل المعلمة الأدمن نفسها بحواف دهبي علشان تميّزها وسط باقي الفصول.
export type StaffNotice = { sn_id: string; kind: "rec" | "sug" | "rem"; text: string; url: string; ref: string; at: string; read: boolean; name: string; avatar: string; gender: "m" | "f"; role: string; class_id: string; class_name: string; own: boolean };
type Data = { unread: number; items: StaffNotice[] };

let store: { data: Data | null } = { data: null };
const subs = new Set<() => void>();
let timer = 0, inflight = false, ver = "";
const emit = () => subs.forEach((f) => f());
export async function refreshBell(force = false) {
  if (inflight || (typeof document !== "undefined" && document.hidden)) return;
  inflight = true;
  try {
    const d = await api<Data & { same?: boolean; ver?: string }>("staffNotices", !force && ver && store.data ? { since: ver } : {});
    if (d?.ver) ver = d.ver;
    if (!d?.same && Array.isArray(d?.items)) store = { data: { unread: d.unread || 0, items: d.items } };
  } catch { /* نجرب في الدورة الجاية */ } finally { inflight = false; emit(); }
}
const onVisible = () => { if (!document.hidden) void refreshBell(); };
function subscribe(f: () => void) {
  subs.add(f);
  if (subs.size === 1) { void refreshBell(); timer = window.setInterval(refreshBell, 60_000); document.addEventListener("visibilitychange", onVisible); window.addEventListener("focus", onVisible); }
  return () => { subs.delete(f); if (!subs.size) { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); } };
}
const snap = () => store;
// يتعلّم مقروء هنا على طول، والسيرفر بعدها
function markRead(id: string) {
  const d = store.data;
  if (d) store = { data: { unread: Math.max(0, d.unread - 1), items: d.items.map((i) => (i.sn_id === id ? { ...i, read: true } : i)) } };
  emit();
  void api("staffNoticeRead", { sn_id: id }).then(() => refreshBell(true)).catch(() => {});
}
const when = (d: string) => { try { return new Date(d).toLocaleString("ar-EG", { weekday: "short", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
// الرابط بيفتح على فصل الطفل (للأدمن والمطوّر اللي بيشوفوا كل الفصول)
export const noticeHref = (n: StaffNotice) => (n.class_id && n.url.startsWith("/teacher/") ? `${n.url}?class=${encodeURIComponent(n.class_id)}` : n.url);

export function StaffBell({ className }: { className?: string }) {
  const st = useSyncExternalStore(subscribe, snap, snap);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const items = st.data?.items ?? [], n = st.data?.unread ?? 0;
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const go = async (x: StaffNotice) => {
    setOpen(false);
    if (!x.read) markRead(x.sn_id);
    const href = noticeHref(x), samePage = location.pathname.replace(/\/$/, "").endsWith(x.url.replace(/\/$/, ""));
    // نفس الصفحة بفصل تاني: تحميل جديد علشان اختيار الفصل يتقري من الرابط
    if (samePage && x.class_id) { try { localStorage.setItem("serah_class", x.class_id); } catch { /* لا شيء */ } location.assign(`${location.pathname}?class=${encodeURIComponent(x.class_id)}`); }
    else router.push(href);
  };
  const readAll = async () => { try { await api("staffNoticeRead", { all: true }); await refreshBell(true); } catch { /* لا شيء */ } };

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={n ? `الإشعارات (${n} جديدة)` : "الإشعارات"} data-testid="staff-bell"
        className={cn("relative grid size-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground", n > 0 && "text-amber-600 dark:text-amber-300", className)}>
        <Bell className={cn("size-5", n > 0 && "animate-pulse")} />
        {n > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{n > 99 ? "+٩٩" : n.toLocaleString("ar-EG")}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="الإشعارات" data-testid="bell-panel"
          className="fixed inset-x-3 top-20 z-50 flex max-h-[70vh] flex-col overflow-hidden rounded-[24px] border bg-card shadow-soft sm:absolute sm:inset-x-auto sm:end-0 sm:top-[calc(100%+10px)] sm:w-96">
          <div className="flex items-center justify-between gap-2 border-b p-3">
            <p className="font-heading text-lg font-extrabold">الإشعارات</p>
            {n > 0 && <button type="button" onClick={() => void readAll()} className="flex items-center gap-1 rounded-xl px-2 py-1 text-xs font-bold text-primary hover:bg-secondary"><CheckCheck className="size-4" /> علّمي الكل مقروء</button>}
          </div>
          {items.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">لسه مفيش إشعارات. أول ما طفل يرفع تلاوة أو حد يبعت اقتراح هيظهر هنا 🌱</p> : (
            <ul className="flex flex-col gap-2 overflow-y-auto p-2">
              {items.map((x) => (
                <li key={x.sn_id}>
                  <button type="button" onClick={() => void go(x)} data-testid="bell-item" data-own={x.own ? "1" : undefined}
                    className={cn("flex w-full items-start gap-2 rounded-2xl border p-2.5 text-start transition hover:bg-secondary",
                      x.own ? "border-2 border-amber-400 bg-amber-400/5 shadow-[0_0_0_1px_rgba(251,191,36,.35)]" : "border-transparent",
                      !x.read && !x.own && "bg-primary/5")}>
                    {x.role === "student" ? <KidAvatar value={x.avatar} size={36} /> : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary">{x.kind === "sug" ? <Lightbulb className="size-4" /> : <Mic className="size-4" />}</span>}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-6"><b>{x.kind === "rem" ? "⏰ تذكير:" : x.name || (x.kind === "rec" ? "طفل" : "حساب محذوف")}</b> {x.text}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                        <span>{x.kind === "rec" ? "🎙️" : x.kind === "rem" ? "⏰" : "💡"} {when(x.at)}</span>
                        {x.class_name && <span className={cn(x.own && "font-bold text-amber-600 dark:text-amber-300")}>{x.own ? "⭐ فصلك" : x.class_name}</span>}
                      </span>
                    </span>
                    {!x.read && <span aria-label="جديد" className="mt-2 size-2.5 shrink-0 rounded-full bg-red-500" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
