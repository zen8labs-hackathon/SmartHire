"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/admin/toast-provider";
import { Button } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { missingProfileFields, profilePercent, type EmployeeChange, type EmployeeRecord } from "@/lib/employee-records";
import { Tabs } from "../../position-management-2/ext";
import { deleteEmployeeRecord } from "../actions";
import { AvatarField } from "./avatar-field";
import { HistoryTab } from "./history-tab";
import { PersonalSection } from "./personal-section";
import { StatusSection } from "./status-section";
import { WorkSection } from "./work-section";

export function EmployeeRecordForm({ record, changes, chapters, viewerIsAdmin, viewerId }: {
  record: EmployeeRecord;
  changes: EmployeeChange[];
  chapters: { id: string; name: string }[];
  viewerIsAdmin: boolean;
  viewerId: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState("profile");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isSelf = record.id === viewerId;
  const adminAccountLocked = record.role === "admin" && !viewerIsAdmin;
  const missing = missingProfileFields(record);
  const name = record.displayName ?? record.email;

  async function remove() {
    setDeleting(true);
    const result = await deleteEmployeeRecord(record.id);
    if (result.status === "ok") {
      toast.success(result.message);
      router.push("/admin/employees");
      return;
    }
    toast.error(result.message);
    setDeleting(false);
    setConfirming(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/employees" className="text-caption text-muted">← Danh sách nhân sự</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{name}</h1>
          <p className="text-caption text-muted">
            Hồ sơ hoàn thiện {profilePercent(record)}%{missing.length ? ` · Còn thiếu: ${missing.join(", ")}` : ""}
          </p>
        </div>
        {!isSelf && !adminAccountLocked && (
          <Button variant="danger-ghost" onClick={() => setConfirming(true)}>Xóa hồ sơ</Button>
        )}
      </header>
      <Tabs value={tab} onChange={setTab} variant="segmented"
        tabs={[{ id: "profile", label: "Hồ sơ" }, { id: "history", label: "Lịch sử", count: changes.length }]} />
      {/* Ẩn bằng CSS để không mất dữ liệu đang nhập khi đổi tab */}
      <div className={tab === "profile" ? "flex flex-col gap-4" : "hidden"}>
        <AvatarField id={record.id} name={name} avatarKey={record.avatarKey} />
        <PersonalSection record={record} aboutReadOnly={!viewerIsAdmin && !isSelf} />
        <WorkSection record={record} chapters={chapters} />
        <StatusSection record={record} readOnly={adminAccountLocked} isSelf={isSelf} />
      </div>
      {tab === "history" && <HistoryTab changes={changes} />}
      <ConfirmDialog
        open={confirming}
        title="Xóa hồ sơ nhân sự?"
        consequence={`Toàn bộ dữ liệu của ${name} sẽ bị xóa vĩnh viễn. Nếu người này đã nghỉ việc, hãy đổi trạng thái thay vì xóa.`}
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        destructive
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
