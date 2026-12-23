"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Calendar, CheckCircle, Info, Search } from "lucide-react";
import { type EmployeeRecord, foldText } from "@/lib/employee-records";
import { type EmployeeListQuery, employeeListSearch } from "@/lib/employee-list-query";
import { PROVINCES } from "@/lib/provinces";
import { employeeAvatarUrl } from "@/lib/employee-avatar";
import { AddEmployeeButton } from "./add-employee-button";

type ChapterOption = { id: string; name: string };

function formatPhone(phone: string | null | undefined) {
  if (!phone) return "";
  return /^\d{10}$/.test(phone) ? phone.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3") : phone;
}

function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function EmployeeRowAvatar({ record }: { record: EmployeeRecord }) {
  const url = employeeAvatarUrl(record.id, record.avatarKey);
  const initials = (record.displayName ?? record.email)
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={36}
        height={36}
        className="rounded-full object-cover shrink-0"
        style={{ width: 36, height: 36 }}
      />
    );
  }
  return (
    <div
      className="sh-avatar sh-avatar--sm shrink-0 flex items-center justify-center rounded-full text-xs font-semibold"
      style={{ width: 36, height: 36 }}
    >
      {initials}
    </div>
  );
}

export function EmployeeRecordsList({
  records,
  chapters,
  initial,
  viewerId,
  viewerIsAdmin,
}: {
  records: EmployeeRecord[];
  chapters: ChapterOption[];
  initial: EmployeeListQuery;
  viewerId: string;
  viewerIsAdmin: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(initial.q);
  const [tab, setTab] = useState(initial.tab);
  const [chapter, setChapter] = useState(initial.chapter);
  const [hometown, setHometown] = useState(initial.hometown);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function navigate(next: Partial<EmployeeListQuery>) {
    const updated: EmployeeListQuery = { q, tab, chapter, hometown, page: 1, ...next };
    startTransition(() => {
      router.push("/admin/employees" + employeeListSearch(updated), { scroll: false });
    });
  }

  function onSearch(value: string) {
    setQ(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => navigate({ q: value }), 300);
  }

  const countWorking = records.filter((r) => r.status === "working" || r.status === "on_leave").length;
  const countLeft = records.filter((r) => r.status === "left").length;
  const countAll = records.length;

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (tab === "working" && r.status !== "working" && r.status !== "on_leave") return false;
      if (tab === "left" && r.status !== "left") return false;
      if (q) {
        const fold = foldText(q);
        if (!foldText(r.displayName ?? "").includes(fold) && !foldText(r.email).includes(fold))
          return false;
      }
      if (chapter && !r.chapters.some((c) => c.id === chapter)) return false;
      if (hometown && !foldText(r.hometown ?? "").includes(foldText(hometown))) return false;
      return true;
    });
  }, [records, q, tab, chapter, hometown]);

  const missingCount = records.filter((r) => !r.avatarKey).length;

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 style={{ fontSize: 20, fontWeight: 600, color: "var(--heading)" }}>Employees</h1>
          <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 2 }}>
            Current and former staff. Applicants stay in Candidates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AddEmployeeButton chapters={chapters} viewerIsAdmin={viewerIsAdmin} viewerId={viewerId} />
        </div>
      </div>

      {/* Tabs */}
      <div className="sh-tabs mb-4" role="tablist" aria-label="Employment status">
        {(
          [
            ["working", "Working", countWorking],
            ["left", "Former", countLeft],
            ["all", "All", countAll],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            type="button"
            className="sh-tab"
            onClick={() => {
              setTab(key);
              navigate({ tab: key });
            }}
          >
            {label} <span className="sh-tab__count">{count}</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="sh-input" style={{ flex: "0 1 300px" }}>
          <Search size={16} />
        <input
          type="search"
          placeholder="Search by name, email or phone"
          aria-label="Search by name, email or phone"
          value={q}
          onChange={(e) => onSearch(e.target.value)}
        />
        </label>
        <label className="sh-input" style={{ width: 160 }}>
        <select
          aria-label="Chapter"
          value={chapter}
          onChange={(e) => {
            setChapter(e.target.value);
            navigate({ chapter: e.target.value });
          }}
        >
          <option value="">All chapters</option>
          {chapters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        </label>
        <label className="sh-input" style={{ width: 180 }}>
        <select
          aria-label="Hometown"
          value={hometown}
          onChange={(e) => {
            setHometown(e.target.value);
            navigate({ hometown: e.target.value });
          }}
        >
          <option value="">All hometowns</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        </label>
      </div>

      {/* Banner */}
      {missingCount > 0 && (
        <div className="sh-banner sh-banner--neutral mb-4" role="status">
          <span className="sh-banner__icon" style={{ display: "flex", paddingTop: 2 }}>
            <Info size={16} />
          </span>
          <span>
            <span className="sh-banner__title">
              {missingCount} profile{missingCount !== 1 ? "s have" : " has"} no photo or introduction.
            </span>{" "}
            <span style={{ color: "var(--muted)" }}>
              It still appears in Meet the team, with initials in place of the photo.
            </span>
          </span>
        </div>
      )}

      {/* Table */}
      <div className="sh-table-wrap">
        <table className="sh-table sh-table--people">
          <thead>
            <tr>
              <th style={{ width: "28%" }}>Employee</th>
              <th style={{ width: "12%" }}>Chapter</th>
              <th style={{ width: "14%" }}>Date of birth</th>
              <th style={{ width: "14%" }}>Hometown</th>
              <th style={{ width: "16%" }}>Phone</th>
              <th style={{ width: "16%" }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="flex items-center gap-3 min-w-0" style={{ lineHeight: 1.4 }}>
                    <EmployeeRowAvatar record={r} />
                    <div className="min-w-0">
                      <Link
                        href={`/admin/employees?edit=${r.id}`}
                        className="block truncate hover:underline"
                        style={{ fontSize: 14, fontWeight: 600, color: "var(--fg)" }}
                      >
                        {r.displayName ?? r.email}
                      </Link>
                      <span
                        className="block truncate"
                        style={{ fontSize: 12, color: "var(--fg-2)" }}
                      >
                        {r.email}
                      </span>
                    </div>
                  </div>
                </td>
                <td>{r.chapters[0]?.name ?? ""}</td>
                <td>
                  {r.birthDate
                      ? formatDate(r.birthDate)
                    : r.birthYear
                      ? String(r.birthYear)
                      : ""}
                </td>
                <td>{r.hometown ?? ""}</td>
                <td>{formatPhone(r.phone)}</td>
                <td>
                  {r.status === "working" || r.status === "on_leave" ? (
                    <span className="sh-chip sh-chip--success inline-flex items-center gap-1">
                      <CheckCircle size={12} />
                      Working
                    </span>
                  ) : (
                    <span className="sh-chip sh-chip--neutral inline-flex items-center gap-1">
                      <Calendar size={12} />
                      Former
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="text-center py-8"
                  style={{ color: "var(--fg-2)", fontSize: 14 }}
                >
                  No employees match the current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
