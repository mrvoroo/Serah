// «تعلّم المنصة»: فيديوهات الشرح (يوتيوب أو جوجل درايف) في أقسام، وتعليقات خاصة بين المستخدم والمطوّر
export type LearnVideo = { video_id: string; title: string; description: string; kind: "youtube" | "drive"; ref: string; rkey: string; created_at: string; unread?: number };
export type LearnSection = { section_id: string; title: string; hint: string; videos: string[] };
export type LearnData = { sections: LearnSection[]; videos: LearnVideo[] };
export type LearnComment = { comment_id: string; body: string; at: string; mine: boolean; by: string };
export type LearnAudience = "student" | "parent" | "teacher" | "admin";
export type AdminVideo = LearnVideo & { audience: LearnAudience[]; visible: boolean; section_ids: string[] };
export type AdminSection = LearnSection & { visible: boolean; orders: Partial<Record<LearnAudience, string[]>> };
export type LearnAdmin = { unread: number; sectionOrders: Partial<Record<LearnAudience, string[]>>; sections: AdminSection[]; videos: AdminVideo[] };
export type LearnCheck = { ok: boolean | null; title: string; note: string; kind: "youtube" | "drive"; ref: string; rkey: string };
export type LearnInboxRow = { video_id: string; video: string; user_id: string; name: string; avatar: string; role: string; last: string; at: string; unread: number; answered: boolean };

type Src = Pick<LearnVideo, "kind" | "ref" | "rkey">;
export const thumbOf = (v: Src) => v.kind === "youtube"
  ? `https://i.ytimg.com/vi/${encodeURIComponent(v.ref)}/hqdefault.jpg`
  : `https://drive.google.com/thumbnail?id=${encodeURIComponent(v.ref)}&sz=w800${v.rkey ? `&resourcekey=${encodeURIComponent(v.rkey)}` : ""}`;
export const frameOf = (v: Src) => v.kind === "youtube"
  ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.ref)}?rel=0&modestbranding=1&playsinline=1&autoplay=1`
  : `https://drive.google.com/file/d/${encodeURIComponent(v.ref)}/preview${v.rkey ? `?resourcekey=${encodeURIComponent(v.rkey)}` : ""}`;
// رابط الفيديو الأصلي (للتعديل في الإدارة)
export const linkOf = (v: Src) => v.kind === "youtube"
  ? `https://www.youtube.com/watch?v=${v.ref}`
  : `https://drive.google.com/file/d/${v.ref}/view${v.rkey ? `?resourcekey=${v.rkey}` : ""}`;
export const fmtAt = (d: string) => { try { return new Date(d).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
