"use client";

import { CalendarDays, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { EmployeeAvatar } from "@/app/admin/employees/employee-profile";
import type { EmployeeDetails } from "@/lib/employee-details";

function Contact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="relative pl-14">
      <dt className="text-sm font-medium text-muted">
        <span className="absolute top-1 left-0 grid size-10 place-items-center rounded-full bg-emerald-50 text-heading">
          <Icon aria-hidden size={19} strokeWidth={1.8} />
        </span>
        {label}
      </dt>
      <dd className="mt-0.5 text-lg font-semibold [overflow-wrap:anywhere]">{value || "—"}</dd>
    </div>
  );
}

function Portrait({ person }: { person: EmployeeDetails }) {
  const [failed, setFailed] = useState<string>();
  return (
    <div className="relative grid min-h-48 place-items-center overflow-hidden bg-[#064c37] p-6 sm:p-10 lg:min-h-[32rem]">
      <div aria-hidden className="absolute -right-1/3 -bottom-1/3 aspect-square w-[155%] rounded-full border border-white/15 shadow-[0_0_0_40px_#ffffff08,0_0_0_80px_#ffffff08,0_0_0_120px_#ffffff08]" />
      <div className="relative w-40 sm:w-52 lg:w-full lg:max-w-80">
        <div className="relative grid aspect-square place-items-center overflow-hidden rounded-[2rem] rounded-tr-[45%] border-4 border-white/90 bg-emerald-100 shadow-xl lg:aspect-[4/5]">
          {person.avatar && failed !== person.avatar ? (
            <Image src={person.avatar} alt={person.username} fill unoptimized
              className="object-cover" onError={() => setFailed(person.avatar)} />
          ) : (
            <EmployeeAvatar person={{ username: person.username }} size={128} />
          )}
        </div>
        <svg aria-hidden viewBox="0 0 80 80" className="absolute -bottom-4 -left-4 size-14 text-[#ffbd4a] lg:-bottom-6 lg:-left-6 lg:size-20">
          {[0, 30, 60, 90, 120, 150].map(angle => (
            <path key={angle} d="M40 2V78" transform={"rotate(" + angle + " 40 40)"} stroke="currentColor" strokeWidth="9" />
          ))}
        </svg>
      </div>
    </div>
  );
}

export function EmployeeDetailView({ person }: { person: EmployeeDetails }) {
  const { birthYear, hometown, phone, about } = person.fields;
  return (
    <article className="grid overflow-hidden rounded-3xl border border-divider bg-surface shadow-sm lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="order-last flex min-w-0 flex-col justify-center p-6 sm:p-10 lg:order-first xl:p-16">
        <span className="sh-chip sh-chip--outline mb-4 inline-flex">Nhân viên</span>
        <h2 className="text-3xl leading-[1.1] font-bold tracking-tight whitespace-pre-wrap text-heading [overflow-wrap:anywhere] sm:text-4xl xl:text-5xl">
          <span>{person.username}</span>
        </h2>
        <div aria-hidden className="mt-5 h-1 w-14 rounded-full bg-[#f6b344]" />
        <dl className="mt-8 grid gap-5">
          <Contact icon={CalendarDays} label="Năm sinh" value={birthYear} />
          <Contact icon={MapPin} label="Quê quán" value={hometown} />
          <Contact icon={Phone} label="Số điện thoại" value={phone} />
          <Contact icon={Mail} label="Email" value={person.email} />
        </dl>
        {about.trim() && (
          <section className="mt-8 border-t border-divider pt-6">
            <h3 className="text-lg font-semibold text-heading">Giới thiệu</h3>
            <p className="mt-2 leading-relaxed whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{about}</p>
          </section>
        )}
      </div>
      <Portrait person={person} />
    </article>
  );
}
