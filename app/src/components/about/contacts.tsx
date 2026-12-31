import { Briefcase, Globe, Link2, Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import { LINK_TYPES, type LinkType, type PublicPerson } from "@/lib/about";
import { cn } from "@/lib/utils";

// أزرار التواصل: البورتفوليو والواتساب بارزين، والباقي أزرار هادية. الفاضي ما بيظهرش
const MARK: Partial<Record<LinkType, string>> = { linkedin: "in", x: "𝕏", facebook: "f" };
const ICON: Partial<Record<LinkType, LucideIcon>> = { portfolio: Briefcase, email: Mail, link: Link2 };
const pill = "inline-flex h-12 max-w-full items-center gap-2 rounded-full px-5 font-bold transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#FFC24D]/60";
const quiet = "border border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20";
const gold = "bg-gradient-to-l from-[#FFC24D] to-[#FF8FCB] text-[#2A1300]";

export const hasContacts = (p?: PublicPerson | null) => !!p && (p.links.length > 0 || (!!p.phone && (p.phone.wa || p.phone.call)));

export function Contacts({ person, name }: { person: PublicPerson; name: string }) {
  const ph = person.phone;
  const links = [...person.links].sort((a, b) => Number(b.type === "portfolio") - Number(a.type === "portfolio"));
  return (
    <ul aria-label={`طرق التواصل: ${name}`} className="flex flex-wrap justify-center gap-3">
      {ph?.wa && <li><a href={`https://wa.me/${ph.code}${ph.num}`} target="_blank" rel="noopener noreferrer" className={cn(pill, "bg-[#1FAF57] text-white")}><MessageCircle aria-hidden className="size-5" /> واتساب</a></li>}
      {ph?.call && <li><a href={`tel:+${ph.code}${ph.num}`} className={cn(pill, quiet)}><Phone aria-hidden className="size-5" /> <span dir="ltr">+{ph.code} {ph.num}</span></a></li>}
      {links.map((l, i) => {
        const Icon = ICON[l.type] ?? Globe, mark = MARK[l.type], mail = l.type === "email";
        return (
          <li key={i} className="max-w-full">
            <a href={mail ? `mailto:${l.value}` : /^https:\/\//i.test(l.value) ? l.value : `https://${l.value.replace(/^[a-z][a-z0-9+.-]*:\/*/i, "")}`} {...(mail ? {} : { target: "_blank", rel: "noopener noreferrer" })} className={cn(pill, l.type === "portfolio" ? gold : quiet)}>
              {mark ? <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-md bg-white font-sans text-sm font-black text-[#140B35]">{mark}</span> : <Icon aria-hidden className="size-5 shrink-0" />}
              <span className="truncate">{l.label || LINK_TYPES[l.type]?.name || "لينك"}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
