import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/admin/shell/page-header";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { listChapters } from "@/lib/db/chapters";
import { getPool } from "@/lib/db/config/client";
import { listEmployeeRecords } from "@/lib/db/employee-records";
import { parseEmployeeListQuery } from "@/lib/employee-list-query";
import { AddEmployeeButton } from "./add-employee-button";
import { EmployeeRecordsList } from "./employee-records-list";

export const metadata: Metadata = { title: "Employee records | Smart Hire" };

export default async function EmployeeRecordsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, access } = await getRequestAuth();
  if (!user) redirect("/login?next=/admin/employees");
  if (!access?.isHr) redirect("/employees");

  const initial = parseEmployeeListQuery(await searchParams);
  const [records, chapters] = await Promise.all([listEmployeeRecords(getPool()), listChapters(getPool())]);

  return (
    <>
      <PageHeader title="Hồ sơ nhân sự" description="Dữ liệu nhân sự đã và đang làm việc tại công ty" />
      <AddEmployeeButton />
      <EmployeeRecordsList
        records={records}
        chapters={chapters.map((c) => ({ id: c.id, name: c.name }))}
        initial={initial}
        viewerId={user.id}
        viewerIsAdmin={access.isAdmin}
      />
    </>
  );
}
