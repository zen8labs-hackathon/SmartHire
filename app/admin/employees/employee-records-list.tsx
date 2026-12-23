"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmployeeAvatar } from "./employee-profile";
import { RecordRowMenu } from "./record-row-menu";
import { employeeAvatarUrl } from "@/lib/employee-avatar";
import {
  EMPLOYMENT_STATUSES,
  STATUS_LABELS,
  foldText,
  missingProfileFields,
  profilePercent,
  type EmployeeRecord,
} from "@/lib/employee-records";
import { employeeListSearch, type EmployeeListQuery, type EmployeeSortKey } from "@/lib/employee-list-query";

const PAGE_SIZE = 25;
type SortKey = EmployeeSortKey;
export type ChapterOption = { id: string; name: string };

const formatDate = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");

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
  const [query, setQuery] = useState(initial.q);
  const [status, setStatus] = useState(initial.status);
  const [chapter, setChapter] = useState(initial.chapter);
  const [incomplete, setIncomplete] = useState(initial.incomplete);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: initial.sort, asc: initial.asc });
  const [page, setPage] = useState(initial.page);

  useEffect(() => {
    const search = employeeListSearch({ q: query, status, chapter, incomplete, sort: sort.key, asc: sort.asc, page });
    window.history.replaceState(null, "", `${window.location.pathname}${search}`);
  }, [query, status, chapter, incomplete, sort, page]);

  const rows = useMemo(() => {
    const needle = foldText(query.trim());
    const found = records.filter((r) => {
      if (status === "active" ? r.status === "left" : status !== "all" && r.status !== status) return false;
      if (chapter === "none" ? r.chapters.length > 0 : chapter !== "" && !r.chapters.some((c) => c.id === chapter)) return false;
      if (incomplete && missingProfileFields(r).length === 0) return false;
      return !needle || foldText(`${r.displayName ?? ""} ${r.email} ${r.phone ?? ""}`).includes(needle);
    });
    const direction = sort.asc ? 1 : -1;
    return found.sort((a, b) => {
      if (sort.key === "percent") return direction * (profilePercent(a) - profilePercent(b));
      if (sort.key === "joined") return direction * (a.joinedOn ?? "").localeCompare(b.joinedOn ?? "");
      return direction * (a.displayName ?? a.email).localeCompare(b.displayName ?? b.email, "vi");
    });
  }, [records, query, status, chapter, incomplete, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const reset = () => { setQuery(""); setStatus("active"); setChapter(""); setIncomplete(false); setPage(1); };  const sortHeader = (key: SortKey, label: string) => (
    <th aria-sort={sort.key === key ? (sort.asc ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => setSort({ key, asc: sort.key === key ? !sort.asc : true })}>
        {label} {sort.key === key ? (sort.asc ? "↑" : "↓") : ""}
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2" onChange={() => setPage(1)}>
        <input type="search" className="sh-select min-w-[240px]" placeholder="Tìm tên, email, số điện thoại" aria-label="Tìm nhân sự" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="sh-select" aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Đang làm + Nghỉ phép</option>
          {EMPLOYMENT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          <option value="all">Tất cả trạng thái</option>
        </select>
        <select className="sh-select" aria-label="Chapter" value={chapter} onChange={(e) => setChapter(e.target.value)}>
          <option value="">Tất cả Chapter</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="none">Chưa có Chapter</option>
        </select>
        <label className="flex items-center gap-2 text-caption">
          <input type="checkbox" checked={incomplete} onChange={(e) => setIncomplete(e.target.checked)} />
          Thiếu thông tin
        </label>
      </div>

      {rows.length === 0 ? (
        <div className="sh-card p-8 text-center">
          <p className="text-muted">Không có nhân sự phù hợp.</p>
          <button type="button" className="mt-2 underline" onClick={reset}>Xoá bộ lọc</button>
        </div>
      ) : (
        <div className="sh-table-wrap">
          <table className="sh-table min-w-[900px]">
            <thead>
              <tr>
                {sortHeader("name", "Họ tên")}
                <th>SĐT</th>
                <th>Chapter</th>
                <th>Chức danh</th>
                {sortHeader("joined", "Ngày vào")}
                <th>Trạng thái</th>
                {sortHeader("percent", "Hồ sơ")}
              <th>
                <span className="sr-only">Thao tác</span>
              </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const name = r.displayName ?? r.email;
                const missing = missingProfileFields(r);
                return (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/admin/employees?edit=${r.id}`} className="flex items-center gap-3">
                        <EmployeeAvatar person={{ username: name, avatar: employeeAvatarUrl(r.id, r.avatarKey) }} />
                        <span>
                          <span className="block font-medium">{name}</span>
                          <span className="block text-caption text-muted">{r.email}</span>
                        </span>
                      </Link>
                    </td>
                    <td>{r.phone ?? "—"}</td>
                    <td>{r.chapters.map((c) => c.name).join(", ") || "—"}</td>
                    <td>{r.jobTitle ?? "—"}</td>
                    <td>{formatDate(r.joinedOn)}</td>
                    <td>{STATUS_LABELS[r.status]}</td>
                    <td title={missing.length ? `Thiếu: ${missing.join(", ")}` : undefined}>{profilePercent(r)}%</td>
                  <td>
                    <RecordRowMenu record={r} viewerId={viewerId} viewerIsAdmin={viewerIsAdmin} />
                  </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between text-caption text-muted">
        <span>{rows.length} nhân sự · trang {current}/{pages}</span>
        <span className="flex gap-3">
          <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)}>Trước</button>
          <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)}>Sau</button>
        </span>
      </div>
    </div>
  );
}
