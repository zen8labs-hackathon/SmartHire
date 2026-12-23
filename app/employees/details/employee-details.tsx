"use client";

import { Mail, Phone } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { EmployeeDetails, EmployeeSlideLink } from "@/lib/employee-details";

function initials(username: string) {
  return username.trim().split(/[\s._-]+/).filter(Boolean).slice(0, 2)
    .map(w => Array.from(w)[0]).join("").toUpperCase() || Array.from(username)[0];
}

export function PeekPhoto({
  slide,
  label,
  onClick,
  disabled,
}: {
  slide: EmployeeSlideLink;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="hidden min-w-0 flex-[0_1_260px] text-center transition-opacity hover:opacity-80 disabled:cursor-default md:block"
    >
      {slide.avatar && failed !== slide.avatar ? (
        <Image
          src={slide.avatar}
          alt=""
          width={260}
          height={325}
          unoptimized
          className="block w-full rounded-xl object-cover"
          style={{ aspectRatio: "4/5" }}
          onError={() => setFailed(slide.avatar)}
        />
      ) : (
        <span
          className="grid w-full place-items-center rounded-xl bg-emerald-100 text-6xl font-semibold text-emerald-800"
          style={{ aspectRatio: "4/5" }}
        >
          {initials(slide.username)}
        </span>
      )}
    </button>
  );
}

export function EmployeeDetailView({ person }: { person: EmployeeDetails }) {
  const { birthYear, hometown, phone, about } = person.fields;
  const [failed, setFailed] = useState<string>();
  const noBio = !about.trim();
  const firstName = person.username.split(/\s+/).pop() ?? person.username;

  return (
    <article
      className="min-w-0 overflow-hidden rounded-xl border border-divider bg-surface shadow-md"
      aria-live="polite"
    >
      <div className="relative h-[340px] overflow-hidden">
        {person.avatar && failed !== person.avatar ? (
          <Image
            src={person.avatar}
            alt={`Portrait of ${person.username}`}
            fill
            unoptimized
            className="object-cover"
            style={{ objectPosition: "50% 26%" }}
            onError={() => setFailed(person.avatar)}
          />
        ) : (
          <span className="grid h-full w-full place-items-center bg-emerald-100 text-8xl font-semibold text-emerald-800">
            {initials(person.username)}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-3.5 px-7 pb-5 pt-6">
        <div>
          <h2 className="text-[28px] font-semibold leading-snug text-heading [overflow-wrap:anywhere]">
            {person.username}
          </h2>
          {(birthYear || hometown) && (
            <p className="mt-0.5 text-sm text-muted">
              {birthYear && `Born ${birthYear}`}
              {birthYear && hometown && ", "}
              {hometown && `from ${hometown}`}
            </p>
          )}
        </div>

        {noBio ? (
          <p className="text-[15px] leading-relaxed text-muted">
            {firstName} hasn't written an introduction yet. Say hello and ask in person.
          </p>
        ) : (
          <p className="text-[15px] leading-[1.65] [overflow-wrap:anywhere]" lang="vi">
            {about}
          </p>
        )}

        <div className="flex flex-wrap gap-y-1.5 gap-x-5 border-t border-divider pt-3 text-sm text-muted">
          <a
            href={`mailto:${person.email}`}
            className="flex items-center gap-1.5 hover:text-foreground"
          >
            <Mail aria-hidden size={15} strokeWidth={1.8} />
            {person.email}
          </a>
          {phone && (
            <a
              href={`tel:${phone.replace(/\s/g, "")}`}
              className="flex items-center gap-1.5 hover:text-foreground"
            >
              <Phone aria-hidden size={15} strokeWidth={1.8} />
              {phone}
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
