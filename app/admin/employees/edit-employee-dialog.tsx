"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/admin/toast-provider";
import { Button } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { missingProfileFields, profilePercent, type EmployeeChange, type EmployeeRecord } from "@/lib/employee-records";
import { Tabs } from "../position-management-2/ext";
import { deleteEmployeeRecord } from "./actions";
import { AvatarField } from "./[id]/avatar-field";
import { HistoryTab } from "./[id]/history-tab";
import { PersonalSection } from "./[id]/personal-section";
import { StatusSection } from "./[id]/status-section";
import { WorkSection } from "./[id]/work-section";

export function EditEmployeeDialog({
  record,
  changes,
  chapters,
  viewerIsAdmin,
  viewerId,
  closeHref,
}: {
  record: EmployeeRecord;
  changes: EmployeeChange[];
  chapters: { id: string; name: string }[];
  viewerIsAdmin: boolean;
  viewerId: string;
  closeHref: string;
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
    <div
      className="sh-backdrop"
      onMouseDown={(e) => { if (e.target === e.currentTarget) router.push(closeHref); }}
    >
      <div
        className="sh-dialog w-full max-w-2xl"
        style={{ maxHeight: "90vh", display: "flex", flexDirection: "column" }}
      >
        <div className="sh-dialog__head">
          <div className="flex flex-1 flex-col gap-0.5">
            <h2 className="sh-dialog__title">{name}</h2>
            <p className="text-caption text-muted">
              Hồ sơ hoàn thiện {profilePercent(record)}%
              {missing.length ? ` · Còn thiếu: ${missing.join(", ")}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isSelf && !adminAccountLocked && (
              <Button variant="danger-ghost" onClick={() => setConfirming(true)}>Xóa hồ sơ</Button>
            )}
            <button
              type="button"
              className="rounded-md px-2 py-1 text-muted hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Đóng"
              onClick={() => router.push(closeHref)}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-6 pb-6">
          <Tabs
            value={tab}
            onChange={setTab}
            variant="segmented"
            tabs={[
              { id: "profile", label: "Hồ sơ" },
              { id: "history", label: "Lịch sử", count: changes.length },
            ]}
          />
          <div className={tab === "profile" ? "flex flex-col gap-4 pt-4" : "hidden"}>
            <PersonalSection record={record} aboutReadOnly={!viewerIsAdmin && !isSelf} />
            <WorkSection record={record} chapters={chapters} />
            <StatusSection record={record} readOnly={adminAccountLocked} isSelf={isSelf} />
          </div>
          {tab === "history" && (
            <div className="pt-4">
              <HistoryTab changes={changes} />
            </div>
          )}
        </div>
      </div>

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
