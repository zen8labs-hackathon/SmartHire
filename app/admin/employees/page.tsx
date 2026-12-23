import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/shell/page-header";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { listChapters } from "@/lib/db/chapters";
import { getPool } from "@/lib/db/config/client";
import { getEmployeeRecord, listEmployeeChanges, listEmployeeRecords } from "@/lib/db/employee-records";
import { parseEmployeeListQuery } from "@/lib/employee-list-query";
import { AddEmployeeButton } from "./add-employee-button";
import { EditEmployeeDialog } from "./edit-employee-dialog";
import { EmployeeRecordsList } from "./employee-records-list";

export const metadata: Metadata = { title: "Hồ sơ nhân sự | Smart Hire" };

export default async function EmployeeRecordsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, access } = await getRequestAuth();
  if (!user) redirect("/login?next=/admin/employees");
  if (!access?.isHr) redirect("/employees");

  const params = await searchParams;
  const { edit, ...rest } = params;
  const editId = typeof edit === "string" && /^[0-9a-f-]{36}$/i.test(edit) ? edit : null;

  const closeParams = new URLSearchParams(
    Object.entries(rest).flatMap(([k, v]) =>
      Array.isArray(v) ? v.map((x) => [k, x]) : v ? [[k, v]] : [],
    ),
  );
  const closeHref = "/admin/employees" + (closeParams.size ? "?" + closeParams : "");

  const db = getPool();
  const initial = parseEmployeeListQuery(params);
  const [records, chapters] = await Promise.all([listEmployeeRecords(db), listChapters(db)]);

  const chapterOptions = chapters.map((c) => ({ id: c.id, name: c.name }));

  const [editRecord, editChanges] = editId
    ? await Promise.all([getEmployeeRecord(db, editId), listEmployeeChanges(db, editId)])
    : [null, []];

  return (
    <>
      <PageHeader title="Hồ sơ nhân sự" description="Dữ liệu nhân sự đã và đang làm việc tại công ty" />
      <AddEmployeeButton />
      <EmployeeRecordsList
        records={records}
        chapters={chapterOptions}
        initial={initial}
        viewerId={user.id}
        viewerIsAdmin={access.isAdmin}
      />
      {editRecord && (
        <EditEmployeeDialog
          key={String(editRecord.updatedAt)}
          record={editRecord}
          changes={editChanges}
          chapters={chapterOptions}
          viewerIsAdmin={access.isAdmin}
          viewerId={user.id}
          closeHref={closeHref}
        />
      )}
    </>
  );
}
