"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AvatarCircle } from "@/components/about/profile-page";
import { Contacts, hasContacts } from "@/components/about/contacts";
import type { PublicPerson } from "@/lib/about";
import photo from "./abdullah.jpg";

// كارت عبد الله في «من نحن»: الملف ده وصورته بيتحمّلوا بس لما المطوّر يظهره
export default function AbdullahCard({ person }: { person: PublicPerson }) {
  return (
    <section aria-label="عبد الله" className="flex w-full flex-col items-center gap-4 rounded-[32px] border border-white/15 bg-white/[0.06] p-6 text-center backdrop-blur-md sm:p-8">
      <div className="size-40 rounded-full bg-gradient-to-tr from-[#2FD3C0] via-[#9C8BFF] to-[#FFC24D] p-1.5"><AvatarCircle src={photo.src} name="عبد الله" className="size-full rounded-full" /></div>
      <h2 className="font-heading text-3xl font-extrabold">عبد الله</h2>
      <p className="text-white/80">أمن سيبراني · برمجة · ذكاء اصطناعي</p>
      <p className="font-bold">أحمد وعبد الله — صحاب وشركاء الحلم 🤝</p>
      {hasContacts(person) && <Contacts person={person} name="عبد الله" />}
      <Link href="/about/abdullah/" className="inline-flex items-center gap-1 font-bold text-[#FFC24D] underline underline-offset-4">اعرف عنه أكتر <ArrowLeft className="size-4" /></Link>
    </section>
  );
}
