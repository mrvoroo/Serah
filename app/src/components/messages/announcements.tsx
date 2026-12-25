"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Megaphone, Pin } from "lucide-react";
import { useApi, invalidate } from "@/hooks/use-api";
import { markRead, refreshInbox, useInbox, type Ann } from "@/components/messages/inbox";
import { Countdown } from "@/components/stories/countdown";
import { LoadFailed } from "@/components/messages/load-failed";
import { CtaButton, LinkEmbed, PollBox, QuickReplies, RichText, VoiceNote } from "@/components/messages/rich";
import { Icon3D } from "@/components/icon3d";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/* الإعلانات: أول ما المستخدم يدخل، الإعلان الجديد يظهر على الشاشة كلها (يتخطّى بعد عدد ثواني)،
 * وكلها في «لوحة الإعلانات» لحد ما تخلص مدتها. ما بتقاطعش الاختبار أو اللعب أو المحاضرة المباشرة */

const fmt = (d: string) => { try { return new Date(d).toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" }); } catch { return ""; } };
const until = (t: number) => { try { return new Date(t).toLocaleString("ar-EG", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
// صفحات ما ينفعش الإعلان يقاطعها
const QUIET = /\/(quiz|live|login|games\/play|messages|news)\b/;
const shown = new Set<string>();

function AnnBody({ a, autoload, onCta }: { a: Ann; autoload?: boolean; onCta?: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      {a.body && <RichText text={a.body} className="text-base leading-8" />}
      {a.link && <LinkEmbed href={a.link} autoload={autoload} />}
      {/* إعلان «قريبًا» بتاع حلقة: عدّاد لحد ما تنزل، وبعدها يختفي والإعلان بالحلقة نفسها يظهر */}
      {a.ref === "cd" && a.ends_at > 0 && (
        <div className="flex flex-col items-center gap-2 rounded-[24px] bg-gradient-to-b from-[#7C2D12] to-[#3A1406] p-4 text-white" data-testid="ann-countdown">
          <p className="font-heading text-lg font-extrabold">🎬 الحلقة بتنزل بعد</p>
          <Countdown to={a.ends_at} size="lg" onDone={() => { invalidate("annBoard"); void refreshInbox(true); }} />
        </div>
      )}
      {a.audio && <VoiceNote id={a.audio} />}
      {a.poll && <PollBox msgId={a.msg_id} poll={a.poll} onDone={() => invalidate("annBoard")} />}
      {a.cta && <CtaButton cta={a.ref === "cd" ? "stories" : a.cta} onGo={onCta} />}
    </div>
  );
}

// الإعلان على الشاشة كلها: عدّاد قبل «تخطي»
export function AnnGate() {
  const { data } = useInbox();
  const path = usePathname() || "";
  const [cur, setCur] = useState<Ann | null>(null);
  const [left, setLeft] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  // إعلان «قريبًا» مفتوح والحلقة نزلت: يتبدّل لوحده بإعلان الحلقة نفسها
  useEffect(() => {
    if (!cur || cur.ref !== "cd" || Date.now() < cur.ends_at) return;
    const live = (data?.anns ?? []).find((a) => a.cta === cur.cta && a.ref !== "cd" && !a.read && !shown.has(a.msg_id));
    if (!live) return;
    shown.add(live.msg_id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- الحلقة نزلت
    setCur(live); setLeft(0); void markRead([live.msg_id]);
  }, [data, cur]);
  useEffect(() => {
    if (cur || QUIET.test(path)) return;
    const next = (data?.anns ?? []).find((a) => !a.read && !shown.has(a.msg_id));
    if (!next) return;
    shown.add(next.msg_id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- إعلان جديد وصل من التحديث
    setCur(next); setLeft(Math.max(0, Number(next.skip) || 0));
    // بيتحسب «شافه» أول ما يظهر، فما يرجعش يظهر تاني حتى لو قفل الصفحة من غير «تخطي»
    void markRead([next.msg_id]);
  }, [data, path, cur]);
  useEffect(() => {
    if (!cur) return;
    box.current?.focus();
    if (left <= 0) return;
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cur, left]);
  if (!cur) return null;
  const close = () => { const id = cur.msg_id; setCur(null); void markRead([id]); };
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/60 p-3 backdrop-blur-sm sm:p-6" data-testid="ann-gate">
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="ann-title"
        onKeyDown={(e) => { if (e.key === "Escape" && left <= 0) close(); }}
        className="ann-in flex max-h-[92svh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] border bg-card shadow-2xl outline-none">
        <div className="flex items-center gap-3 border-b bg-gradient-to-l from-primary/15 to-amber-200/20 p-4">
          <Icon3D name="bell" size={44} float />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-amber-700 dark:text-amber-300">📢 إعلان من {cur.from || "المنتهى"}</p>
            <h2 id="ann-title" className="font-heading text-xl font-extrabold leading-8">{cur.title}</h2>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4"><AnnBody a={cur} onCta={close} /></div>
        <div className="flex flex-wrap items-center gap-2 border-t p-3">
          <QuickReplies msgId={cur.msg_id} value={cur.react ?? ""} className="flex-1" />
          <button type="button" onClick={close} disabled={left > 0} data-testid="ann-skip"
            className={cn("h-11 min-w-28 rounded-2xl px-4 font-bold transition", left > 0 ? "bg-secondary text-muted-foreground" : "bg-primary text-primary-foreground active:scale-95")}>
            {left > 0 ? `تخطي بعد ${left.toLocaleString("ar-EG")}` : "تخطي"}
          </button>
        </div>
      </div>
    </div>
  );
}

// أيقونة «الإعلانات» في الشريط اللي فوق بعدد الجديد
export function AnnButton({ href, className }: { href: string; className?: string }) {
  const { data } = useInbox();
  const n = Number(data?.annUnread) || 0;
  return (
    <Link href={href} aria-label={n ? `الإعلانات (${n} جديدة)` : "الإعلانات"} className={cn("relative grid size-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground", className)}>
      <Megaphone className="size-5" />
      {n > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[11px] font-bold text-white">{n.toLocaleString("ar-EG")}</span>}
    </Link>
  );
}

// لوحة الإعلانات: كل الإعلانات الشغالة، والفيديوهات والملفات تشتغل جوه المنصة
export function AnnBoard() {
  const { data: inbox } = useInbox();
  const b = useApi<Ann[]>("annBoard");
  const { reload } = b;
  const list = useMemo(() => (Array.isArray(b.data) ? b.data : []), [b.data]);
  // إعلان جديد وصل للمخزن = نحدّث اللوحة
  const ver = (inbox?.anns ?? []).map((a) => a.msg_id).join(",");
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } invalidate("annBoard"); reload(); }, [ver, reload]);
  // فتح اللوحة = قراءة الإعلانات (ما تظهرش تاني على الشاشة كلها)
  useEffect(() => { const ids = list.filter((a) => !a.read).map((a) => a.msg_id); ids.forEach((i) => shown.add(i)); if (ids.length) void markRead(ids); }, [list]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3"><Icon3D name="bell" size={52} float /><div><h1 className="font-heading text-2xl font-extrabold">لوحة الإعلانات</h1><p className="text-sm text-muted-foreground">كل الإعلانات والفيديوهات والملفات في مكان واحد</p></div></div>
      {b.loading && !b.data ? <Skeleton className="h-60 rounded-[24px]" /> : b.error && !b.data ? <LoadFailed text="مقدرناش نحمّل الإعلانات" busy={b.loading} onRetry={reload} /> : !list.length ? (
        <p className="rounded-[24px] border bg-card p-8 text-center text-muted-foreground">مفيش إعلانات دلوقتي 🌙</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2" aria-label="الإعلانات">
          {list.map((a) => (
            <li key={a.msg_id} className={cn("flex flex-col gap-3 rounded-[24px] border bg-card p-4 shadow-soft", a.pinned && "border-amber-400/70")}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="font-heading text-lg font-extrabold leading-8">{a.title}</h2>
                  <p className="text-xs text-muted-foreground">{a.from || "المنتهى"} · {fmt(a.at)}{a.ends_at ? ` · لحد ${until(a.ends_at)}` : ""}</p>
                </div>
                {a.pinned && <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"><Pin className="size-3" /> مثبّت</span>}
              </div>
              <AnnBody a={a} />
              {!a.own && <QuickReplies msgId={a.msg_id} value={a.react ?? ""} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
