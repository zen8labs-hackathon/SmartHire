"use client";

import { Mail, Phone } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { EmployeeDetails } from "@/lib/employee-details";

function initials(username: string) {
  return username.trim().split(/[\s._-]+/).filter(Boolean).slice(0, 2)
    .map(w => Array.from(w)[0]).join("").toUpperCase() || Array.from(username)[0];
}

export function EmployeeDetailView({
  person,
  isOwnSlide,
  editHref,
}: {
  person: EmployeeDetails;
  isOwnSlide?: boolean;
  editHref?: string;
}) {
  const { birthYear, hometown, phone, about } = person.fields;
  const [failed, setFailed] = useState<string>();
  const noBio = !about.trim();
  const firstName = person.username.split(/\s+/)[0] ?? person.username;

  return (
    <div className="flex flex-wrap items-center gap-x-[72px] gap-y-10 px-6 py-8 md:px-12">
      {/* Portrait */}
      <div className="flex-[1_1_320px]" style={{ maxWidth: "460px" }}>
        {person.avatar && failed !== person.avatar ? (
          <Image
            src={person.avatar}
            alt={`Portrait of ${person.username}`}
            width={460}
            height={575}
            unoptimized
            className="block w-full rounded-lg border border-divider object-cover"
            style={{ aspectRatio: "4/5" }}
            onError={() => setFailed(person.avatar)}
          />
        ) : (
          <div
            className="grid w-full place-items-center rounded-lg border border-divider bg-emerald-100 text-[120px] font-semibold leading-none text-emerald-800"
            style={{ aspectRatio: "4/5" }}
          >
            {initials(person.username)}
          </div>
        )}
      </div>

      {/* Bio */}
      <article
        className="flex flex-[1_1_380px] flex-col gap-7"
        style={{ maxWidth: "580px" }}
        aria-live="polite"
      >
        <div className="flex flex-col items-start gap-3">
          {isOwnSlide && <span className="sh-chip sh-chip--highlight">This is you</span>}
          <h2 className="m-0 text-balance text-5xl font-semibold leading-[1.2] tracking-[-0.02em] text-heading">
            {person.username}
          </h2>
          <div className="flex flex-col gap-1 text-lg">
            {person.chapter && (
              <p className="m-0 font-semibold text-[var(--accent)]">{person.chapter} chapter</p>
            )}
            {(birthYear || hometown) && (
              <p className="m-0 text-muted">
                {birthYear && `Born ${birthYear}`}
                {birthYear && hometown ? ", " : ""}
                {hometown && `from ${hometown}`}
              </p>
            )}
          </div>
        </div>

        {noBio ? (
          <p className="m-0 text-lg leading-relaxed text-muted">
            {firstName} hasn&apos;t written an introduction yet. Say hello and ask in person.
          </p>
        ) : (
          <p className="m-0 text-pretty text-xl leading-[1.7]" lang="vi">
            {about}
          </p>
        )}

        <div className="flex flex-wrap gap-x-7 gap-y-1 border-t border-divider pt-5 text-muted">
          <a
            href={`mailto:${person.email}`}
            className="flex items-center gap-1.5 hover:text-foreground"
          >
            <Mail aria-hidden size={16} strokeWidth={1.8} />
            {person.email}
          </a>
          {phone && (
            <a
              href={`tel:${phone.replace(/\s/g, "")}`}
              className="flex items-center gap-1.5 hover:text-foreground"
            >
              <Phone aria-hidden size={16} strokeWidth={1.8} />
              {phone}
            </a>
          )}
        </div>

        {isOwnSlide && editHref && (
          <div>
            <a href={editHref} className="sh-btn sh-btn--secondary">
              Edit my profile
            </a>
          </div>
        )}
      </article>
    </div>
  );
}
