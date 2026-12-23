"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Calendar, CheckCircle, TriangleAlert } from "lucide-react";
import { type EmployeeRecord, foldText } from "@/lib/employee-records";
import { type EmployeeListQuery, employeeListSearch } from "@/lib/employee-list-query";
import { PROVINCES } from "@/lib/provinces";
import { employeeAvatarUrl } from "@/lib/employee-avatar";
import { AddEmployeeButton } from "./add-employee-button";

type ChapterOption = { id: string; name: string };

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
  const [intro, setIntro] = useState(initial.intro);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function navigate(next: Partial<EmployeeListQuery>) {
    const updated: EmployeeListQuery = { q, tab, chapter, hometown, intro, page: 1, ...next };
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
      if (intro === "written" && !r.about) return false;
      if (intro === "missing" && r.about) return false;
      return true;
    });
  }, [records, q, tab, chapter, hometown, intro]);

  const missingCount = records.filter((r) => !r.avatarKey || !r.about).length;

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--fg)" }}>Employees</h1>
          <p style={{ fontSize: 14, color: "var(--fg-2)", marginTop: 2 }}>
            Hồ sơ nhân sự đã và đang làm việc tại công ty
          </p>
        </div>
        <AddEmployeeButton />
      </div>

      {/* Tabs */}
      <div className="sh-tabs mb-4" role="tablist">
        {(
          [
            ["all", "All", countAll],
            ["working", "Working", countWorking],
            ["left", "Former", countLeft],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            className={`sh-tab${tab === key ? " sh-tab--active" : ""}`}
            onClick={() => {
              setTab(key);
              navigate({ tab: key });
            }}
          >
            {label} ({count})
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        <input
          type="search"
          placeholder="Search…"
          className="sh-input"
          style={{ flex: "0 1 300px" }}
          value={q}
          onChange={(e) => onSearch(e.target.value)}
        />
        <select
          className="sh-input"
          style={{ width: 160 }}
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
        <select
          className="sh-input"
          style={{ width: 180 }}
          value={hometown}
          onChange={(e) => {
            setHometown(e.target.value);
            navigate({ hometown: e.target.value });
          }}
        >
          <option value="">All cities</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          className="sh-input"
          style={{ width: 200 }}
          value={intro}
          onChange={(e) => {
            const val = e.target.value as EmployeeListQuery["intro"];
            setIntro(val);
            navigate({ intro: val });
          }}
        >
          <option value="any">Any introduction</option>
          <option value="written">Written</option>
          <option value="missing">Missing</option>
        </select>
      </div>

      {/* Banner */}
      {missingCount > 0 && (
        <div className="sh-banner sh-banner--neutral mb-4">
          {missingCount} profile{missingCount !== 1 ? "s have" : " has"} no photo or introduction. It
          still appears in Meet the team, with initials in place of the photo.
        </div>
      )}

      {/* Table */}
      <div className="sh-table-wrap">
        <table className="sh-table">
          <thead>
            <tr>
              <th style={{ width: "23%" }}>Employee</th>
              <th style={{ width: "9%" }}>Chapter</th>
              <th style={{ width: "11%" }}>Date of birth</th>
              <th style={{ width: "11%" }}>Hometown</th>
              <th style={{ width: "12%" }}>Phone</th>
              <th style={{ width: "12%" }}>Introduction</th>
              <th style={{ width: "11%" }}>Status</th>
              <th style={{ width: "11%" }}>Last updated</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="flex items-center gap-2 min-w-0">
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
                    ? r.birthDate.slice(0, 4)
                    : r.birthYear
                      ? String(r.birthYear)
                      : ""}
                </td>
                <td>{r.hometown ?? ""}</td>
                <td>{r.phone ?? ""}</td>
                <td>
                  {r.about ? (
                    <span className="sh-chip sh-chip--outline inline-flex items-center gap-1">
                      <CheckCircle size={14} />
                      Written
                    </span>
                  ) : (
                    <span className="sh-chip sh-chip--warning inline-flex items-center gap-1">
                      <TriangleAlert size={14} />
                      Missing
                    </span>
                  )}
                </td>
                <td>
                  {r.status === "working" || r.status === "on_leave" ? (
                    <span className="sh-chip sh-chip--success">Working</span>
                  ) : (
                    <span className="sh-chip sh-chip--neutral inline-flex items-center gap-1">
                      <Calendar size={14} />
                      Former
                    </span>
                  )}
                </td>
                <td style={{ color: "var(--fg-2)" }}>{formatDate(r.updatedAt)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={8}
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
