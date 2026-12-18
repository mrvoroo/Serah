// اللينكات في الرسائل والإعلانات: تحويل النص لأجزاء (نص/لينك)، ومعرفة إذا كان اللينك ينفع يتعرض جوه المنصة.
// القاعدة: https بس، والعرض جوه المنصة من قايمة ثابتة (يوتيوب، درايف/مستندات جوجل، صورة مباشرة)، وأي حاجة تانية كارت عادي.

export type Seg = { t: "text"; v: string } | { t: "link"; href: string; label: string };
export type Embed =
  | { kind: "youtube"; id: string; src: string; thumb: string }
  | { kind: "drive"; id: string; src: string }
  | { kind: "image"; src: string };

const URL_RE = /https:\/\/[^\s<>"'`\\]+/g;
// علامات الترقيم في آخر اللينك مش جزء منه (، . ! ؟ وأقواس)
const TRAIL = /[.,!?؟،؛:)\]}»”'"]+$/;

export function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || !u.hostname || u.username || u.password) return null;
    return u;
  } catch { return null; }
}

export function splitLinks(text: string): Seg[] {
  const out: Seg[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    let href = m[0];
    const trail = TRAIL.exec(href)?.[0] ?? "";
    if (trail) href = href.slice(0, -trail.length);
    const at = m.index ?? 0;
    if (!safeUrl(href)) continue;
    if (at > last) out.push({ t: "text", v: text.slice(last, at) });
    out.push({ t: "link", href, label: shortLabel(href) });
    last = at + href.length;
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out;
}

export const hostOf = (href: string) => safeUrl(href)?.hostname.replace(/^www\./, "") ?? "";
function shortLabel(href: string) {
  const u = safeUrl(href);
  if (!u) return href;
  const path = u.pathname === "/" ? "" : u.pathname;
  const s = u.hostname.replace(/^www\./, "") + path;
  return s.length > 42 ? s.slice(0, 40) + "…" : s;
}

const IMG_HOSTS = ["googleusercontent.com", "ytimg.com", "imuntaha.com"];
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const DRIVE_ID = /^[A-Za-z0-9_-]{10,100}$/;

// يوتيوب (عادي، مختصر، شورتس، لايف، embed) ← عرض من youtube-nocookie من غير اقتراحات
// درايف (ملف، open?id=، مستندات/عروض/جداول) ← صفحة المعاينة الرسمية
// صورة https مباشرة ← <img>
export function embedOf(href: string): Embed | null {
  const u = safeUrl(href);
  if (!u) return null;
  const h = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
  let yt = "";
  if (h === "youtu.be") yt = u.pathname.slice(1).split("/")[0];
  else if (h === "youtube.com" || h === "music.youtube.com" || h === "youtube-nocookie.com") {
    const p = u.pathname.split("/").filter(Boolean);
    if (p[0] === "watch") yt = u.searchParams.get("v") ?? "";
    else if (["shorts", "embed", "live", "v"].includes(p[0] ?? "")) yt = p[1] ?? "";
  }
  if (YT_ID.test(yt)) return { kind: "youtube", id: yt, src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1&playsinline=1`, thumb: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` };
  if (h === "drive.google.com") {
    const p = u.pathname.split("/").filter(Boolean);
    const id = p[0] === "file" && p[1] === "d" ? p[2] : u.pathname === "/open" || p[0] === "uc" ? u.searchParams.get("id") ?? "" : "";
    if (id && DRIVE_ID.test(id)) return { kind: "drive", id, src: `https://drive.google.com/file/d/${id}/preview` };
  }
  if (h === "docs.google.com") {
    const p = u.pathname.split("/").filter(Boolean);
    if (["document", "presentation", "spreadsheets"].includes(p[0] ?? "") && p[1] === "d" && DRIVE_ID.test(p[2] ?? "")) return { kind: "drive", id: p[2], src: `https://docs.google.com/${p[0]}/d/${p[2]}/preview` };
  }
  // صور من أماكن موثوقة بس (أي سيرفر تاني ممكن يسجّل بيانات الأطفال لما الصورة تتحمّل) — غيرها كارت لينك عادي
  if (IMG_HOSTS.some((x) => h === x || h.endsWith("." + x)) && (h.endsWith("googleusercontent.com") || /\.(png|jpe?g|webp|gif)$/i.test(u.pathname))) return { kind: "image", src: u.href };
  return null;
}

// أول لينك ينفع يتعرض في الرسالة (للمعاينة تحت النص)
export function firstEmbed(...texts: (string | undefined)[]): { href: string; embed: Embed } | null {
  for (const t of texts) {
    if (!t) continue;
    for (const s of splitLinks(t)) if (s.t === "link") { const e = embedOf(s.href); if (e) return { href: s.href, embed: e }; }
  }
  return null;
}
