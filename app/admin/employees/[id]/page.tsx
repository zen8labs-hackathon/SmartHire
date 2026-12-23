import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/shell/page-header";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { getPool } from "@/lib/db/config/client";
import { listChapters } from "@/lib/db/chapters";
import { getEmployeeRecord, listEmployeeChanges } from "@/lib/db/employee-records";
import { EmployeeRecordForm } from "./employee-record-form";

export default async function EmployeeRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, access } = await getRequestAuth();
  if (!user) redirect(`/login?next=/admin/employees/${encodeURIComponent(id)}`);
  if (!access?.isHr) redirect("/employees");

  const db = getPool();
  const record = /^[0-9a-f-]{36}$|^\d+$/i.test(id) ? await getEmployeeRecord(db, id) : null;
  if (!record) notFound();
  const [changes, chapters] = await Promise.all([listEmployeeChanges(db, id), listChapters(db)]);

  return (
    <>
      <PageHeader
        title={record.displayName || record.email}
        breadcrumbItems={[{ label: "Hồ sơ nhân sự", href: "/admin/employees" }, { label: record.displayName || record.email }]}
      />
      <EmployeeRecordForm
        key={String(record.updatedAt)}
        record={record}
        changes={changes}
        chapters={chapters.map((c) => ({ id: c.id, name: c.name }))}
        viewerIsAdmin={access.isAdmin}
        viewerId={user.id}
      />
    </>
  );
}
