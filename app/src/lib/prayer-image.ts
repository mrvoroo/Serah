// صورة جدول صلاة الأطفال للمعلمة: بتترسم على الجهاز نفسه (مفيش بيانات بتخرج)، بخطوط المنصة، عرض ١٠٨٠ وطولها على قد الأطفال.
// إيجابية بس: اللي صلّاه الطفل بيتلوّن، واليوم الفاضي نقطة خفيفة (مفيش ✗)، والترتيب أبجدي (مفيش مسابقة على الصلاة).
import { PRAYER_IDS, iso } from "@/lib/prayer";
import { withBase } from "@/lib/api";

export type PrayerView = "day" | "week" | "month";
export type ImgKid = { name: string; days: Record<string, string[]> };
export type ImgInput = { view: PrayerView; kids: ImgKid[]; dates: Date[]; className: string; teacher: string; period: string };

const W = 1080, PAD = 52;
const C = { bg: "#130B33", row: "#1F1550", gold1: "#FFD36B", gold2: "#F2A81D", goldEdge: "#B9740A", mid: "#5B47C9", low: "#3A2C8A", soft: "#CFC6FF", dim: "#8E84C8", dot: "#5E549B", ink: "#3A2400" };
const PR_SHORT: Record<string, string> = { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };
const ar = (n: number) => n.toLocaleString("ar-EG");
// الاسم الأول والتاني (عشان اللي أساميهم زي بعض يبانوا)
export const twoNames = (s: string) => String(s || "").trim().split(/\s+/).slice(0, 2).join(" ");

function fam(v: string, fb: string) { const f = getComputedStyle(document.body).getPropertyValue(v).trim(); return f ? `${f}, ${fb}` : fb; }
function rr(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(l + r, t); x.lineTo(l + w - r, t); x.quadraticCurveTo(l + w, t, l + w, t + r); x.lineTo(l + w, t + h - r); x.quadraticCurveTo(l + w, t + h, l + w - r, t + h);
  x.lineTo(l + r, t + h); x.quadraticCurveTo(l, t + h, l, t + h - r); x.lineTo(l, t + r); x.quadraticCurveTo(l, t, l + r, t); x.closePath();
}
function loadImg(src: string) { return new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }); }

export async function prayerImage(o: ImgInput): Promise<Blob> {
  const cairo = fam("--font-cairo", "sans-serif"), baloo = fam("--font-baloo", cairo);
  await Promise.all([`800 40px ${baloo}`, `700 30px ${cairo}`, `400 30px ${cairo}`].map((f) => document.fonts.load(f, "صلاة ٠١٢")));
  const logo = await loadImg(withBase("/brand/logo-256.png"));
  const kids = [...o.kids].sort((a, b) => twoNames(a.name).localeCompare(twoNames(b.name), "ar"));
  const month = o.view === "month";
  const rowH = month ? 70 : 88, gap = month ? 10 : 12, headH = month ? 60 : 74;
  const top = 360, tableH = headH + kids.length * (rowH + gap);
  const H = top + tableH + 370;
  // دقة أعلى لو المساحة تسمح (آيفون عنده حد لحجم الصورة)
  const scale = Math.min(1.5, Math.sqrt(15e6 / (W * H)));
  const cv = document.createElement("canvas");
  cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
  // على المعالج مش كارت الشاشة: تحويلها لصورة بيبقى سريع وثابت (من كارت الشاشة كان بيعلّق بعد كذا صورة)
  const x = cv.getContext("2d", { willReadFrequently: true })!;
  x.scale(scale, scale);
  try { (x as CanvasRenderingContext2D & { direction: string }).direction = "rtl"; } catch { /* المتصفح القديم: النص العربي بيتظبط لوحده */ }
  const text = (s: string, px: number, py: number, font: string, color: string, align: CanvasTextAlign = "right") => { x.font = font; x.fillStyle = color; x.textAlign = align; x.textBaseline = "middle"; x.fillText(s, px, py); };

  // الخلفية
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W * 0.8, -40, 40, W * 0.8, -40, 900); glow.addColorStop(0, "#4B2FD0"); glow.addColorStop(1, "rgba(19,11,51,0)");
  x.fillStyle = glow; x.fillRect(0, 0, W, 700);

  // الراس: اللوجو والاسم يمين، والفصل شمال
  const R = W - PAD;
  if (logo) { x.save(); x.beginPath(); x.arc(R - 46, 102, 46, 0, Math.PI * 2); x.clip(); x.drawImage(logo, R - 92, 56, 92, 92); x.restore(); }
  text("المنتهى", R - 112, 88, `800 44px ${baloo}`, "#fff");
  text("M U N T A H A", R - 112, 128, `700 18px ${cairo}`, "#F5C04A");
  x.font = `800 26px ${cairo}`; const pw = Math.min(420, x.measureText(o.className || "الفصل").width + 56);
  const g = x.createLinearGradient(0, 70, 0, 130); g.addColorStop(0, C.gold1); g.addColorStop(1, C.gold2);
  rr(x, PAD, 74, pw, 56, 28); x.fillStyle = g; x.fill();
  text(o.className || "الفصل", PAD + pw / 2, 103, `800 26px ${cairo}`, C.ink, "center");
  text("صلاة أبطالنا وقموراتنا 🕌", R, 222, `800 58px ${baloo}`, "#fff");
  text(`${o.period}${o.teacher ? " · " + o.teacher : ""}`, R, 296, `400 29px ${cairo}`, C.soft);

  // الجدول
  const nameW = month ? 240 : o.view === "day" ? 280 : 250, totW = 110;
  const nameR = R - 24, cellsR = R - nameW, cellsL = PAD + totW, totX = PAD + totW / 2;
  const cols = o.view === "day" ? PRAYER_IDS.length : o.dates.length, cw = (cellsR - cellsL) / cols;
  const colX = (i: number) => cellsR - cw * (i + 0.5);
  // راس الأعمدة
  const hy = top + headH / 2;
  text("الاسم", nameR, hy, `700 24px ${cairo}`, C.dim);
  text(o.view === "day" ? "من ٥" : "أيام", totX, hy - (o.view === "day" ? 0 : 12), `700 22px ${cairo}`, C.dim, "center");
  if (o.view !== "day") text("الخمسة", totX, hy + 14, `700 18px ${cairo}`, C.dim, "center");
  if (o.view === "day") PRAYER_IDS.forEach((p, i) => text(PR_SHORT[p], colX(i), hy, `700 24px ${cairo}`, C.soft, "center"));
  else if (o.view === "week") o.dates.forEach((d, i) => { text(d.toLocaleDateString("ar-EG", { weekday: "long" }).replace("يوم ", ""), colX(i), hy - 13, `700 21px ${cairo}`, C.soft, "center"); text(ar(d.getDate()), colX(i), hy + 16, `400 19px ${cairo}`, C.dim, "center"); });
  else o.dates.forEach((d, i) => { if (i === 0 || d.getDate() % 5 === 0) text(ar(d.getDate()), colX(i), hy + 8, `700 18px ${cairo}`, C.soft, "center"); });

  kids.forEach((k, r) => {
    const y = top + headH + r * (rowH + gap), cy = y + rowH / 2;
    rr(x, PAD, y, W - 2 * PAD, rowH, 22); x.fillStyle = C.row; x.fill();
    const nm = twoNames(k.name); let fs = month ? 27 : 30; x.font = `800 ${fs}px ${cairo}`;
    while (fs > 18 && x.measureText(nm).width > nameW - 34) { fs -= 1; x.font = `800 ${fs}px ${cairo}`; }
    text(nm, nameR, cy, `800 ${fs}px ${cairo}`, "#fff");
    const counts = o.dates.map((d) => (k.days[iso(d)] ?? []).length);
    if (o.view === "day") {
      const done = k.days[iso(o.dates[0])] ?? [];
      PRAYER_IDS.forEach((p, i) => {
        const on = done.includes(p), cx = colX(i);
        x.beginPath(); x.arc(cx, cy + (on ? 3 : 0), 27, 0, Math.PI * 2);
        if (on) { x.fillStyle = C.goldEdge; x.fill(); x.beginPath(); x.arc(cx, cy, 27, 0, Math.PI * 2); const gg = x.createLinearGradient(0, cy - 27, 0, cy + 27); gg.addColorStop(0, C.gold1); gg.addColorStop(1, C.gold2); x.fillStyle = gg; x.fill(); text("✓", cx, cy + 1, `800 30px ${cairo}`, C.ink, "center"); }
        else { x.fillStyle = C.low; x.fill(); }
      });
      text(ar(done.length), totX, cy, `800 36px ${baloo}`, "#F5C04A", "center");
      return;
    }
    if (o.view === "week") {
      counts.forEach((c, i) => {
        const cx = colX(i), s = 56;
        if (!c) { rr(x, cx - 18, cy - 18, 36, 36, 11); x.strokeStyle = "#3A2F78"; x.lineWidth = 2; x.stroke(); return; }
        if (c === 5) { rr(x, cx - s / 2, cy - s / 2 + 5, s, s, 16); x.fillStyle = C.goldEdge; x.fill(); }
        rr(x, cx - s / 2, cy - s / 2, s, s, 16);
        if (c === 5) { const gg = x.createLinearGradient(0, cy - s / 2, 0, cy + s / 2); gg.addColorStop(0, C.gold1); gg.addColorStop(1, C.gold2); x.fillStyle = gg; } else x.fillStyle = c >= 3 ? C.mid : C.low;
        x.fill(); text(ar(c), cx, cy + 1, `800 30px ${baloo}`, c === 5 ? C.ink : c >= 3 ? "#fff" : C.soft, "center");
      });
    } else {
      const s = Math.min(22, cw - 4);
      counts.forEach((c, i) => {
        const cx = colX(i); rr(x, cx - s / 2, cy - s / 2, s, s, 5);
        if (!c) { x.strokeStyle = "#2E2468"; x.lineWidth = 1.5; x.stroke(); return; }
        if (c === 5) { const gg = x.createLinearGradient(0, cy - s / 2, 0, cy + s / 2); gg.addColorStop(0, C.gold1); gg.addColorStop(1, C.gold2); x.fillStyle = gg; } else x.fillStyle = c >= 3 ? C.mid : C.low;
        x.fill();
      });
    }
    text(ar(counts.filter((c) => c === 5).length), totX, cy, `800 34px ${baloo}`, "#F5C04A", "center");
  });

  // دليل الألوان والختام
  let y = top + tableH + 40;
  const legend: [string, string][] = o.view === "day" ? [[C.gold2, "صلّاها"], [C.low, "لسه ما اتعلّمتش"]] : [[C.gold2, "الخمس صلوات"], [C.mid, "٣ أو ٤"], [C.low, "١ أو ٢"]];
  x.font = `400 24px ${cairo}`;
  const widths = legend.map(([, l]) => x.measureText(l).width + 46), total = widths.reduce((a, b) => a + b, 0) + (legend.length - 1) * 30;
  let lx = W / 2 + total / 2;
  legend.forEach(([col, l], i) => { rr(x, lx - 30, y - 15, 30, 30, 9); x.fillStyle = col; x.fill(); text(l, lx - 42, y, `400 24px ${cairo}`, C.soft); lx -= widths[i] + 30; });
  y += 78;
  // نص الحديث كما في صحيح البخاري (527)، ومراجَع شرعيًا
  text("عن ابن مسعود رضي الله عنه: سألتُ النبيَّ ﷺ:", W / 2, y, `700 28px ${cairo}`, C.soft, "center");
  text("أيُّ العملِ أحبُّ إلى الله؟ قال: «الصلاةُ على وقتِها»", W / 2, y + 48, `800 31px ${cairo}`, "#fff", "center");
  text("(رواه البخاري ومسلم)", W / 2, y + 92, `400 22px ${cairo}`, C.dim, "center");
  text("ربنا يتقبّل منكم يا أبطال ويا قمورات", W / 2, y + 146, `700 29px ${cairo}`, "#F5C04A", "center");
  text("imuntaha.com", W / 2, y + 196, `400 24px ${cairo}`, "#9C92D6", "center");

  const png = await toPng(cv);
  cv.width = cv.height = 0; // نفضّي الذاكرة على طول (مهم على آيفون)
  return png;
}

// على الموبايل: شاشة المشاركة (حفظ الصورة / واتساب). على الكمبيوتر: تنزيل
export async function shareOrSave(blob: Blob, name: string): Promise<"shared" | "saved" | "cancelled"> {
  const file = new File([blob], name, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
    try { await nav.share({ files: [file], title: name.replace(/\.png$/, "") }); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return "saved";
}

// تحويل الرسمة لملف PNG. toBlob أحيانًا ما بيردّش (اتشاف بعد كذا صورة ورا بعض)، فلو اتأخر بنحوّل بطريقة مضمونة
function toPng(cv: HTMLCanvasElement): Promise<Blob> {
  const viaUrl = () => { const u = cv.toDataURL("image/png"), bin = atob(u.slice(u.indexOf(",") + 1)), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: "image/png" }); };
  return new Promise((ok, bad) => {
    let done = false;
    const finish = (b: Blob | null) => { if (done) return; done = true; if (b) return ok(b); try { ok(viaUrl()); } catch { bad(new Error("تعذّر عمل الصورة")); } };
    const t = setTimeout(() => finish(null), 3000);
    try { cv.toBlob((b) => { clearTimeout(t); finish(b); }, "image/png"); } catch { clearTimeout(t); finish(null); }
  });
}
