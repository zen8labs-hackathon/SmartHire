"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EMPLOYMENT_STATUSES, STATUS_LABELS, type EmployeeRecord, type EmploymentStatus } from "@/lib/employee-records";
import { Field, GroupCard, TextInput, inputClass } from "./fields";
import { useGroup } from "./use-group";

export function StatusSection({
  record,
  readOnly,
  isSelf,
}: {
  record: EmployeeRecord;
  readOnly?: boolean;
  isSelf: boolean;
}) {
  const { values, set, dirty, error, saving, save } = useGroup(
    record.id,
    "status",
    { status: record.status as EmploymentStatus, leftOn: record.leftOn ?? "" },
    record.updatedAt,
  );
  const [confirming, setConfirming] = useState(false);
  const leaving = values.status === "left" && record.status !== "left";

  return (
    <>
      <GroupCard
        title="Trạng thái"
        dirty={dirty}
        saving={saving}
        error={error}
        readOnly={readOnly}
        onSave={() => (leaving ? setConfirming(true) : void save())}
      >
        <Field label="Trạng thái làm việc">
          <select className={inputClass} value={values.status} onChange={(e) => set("status", e.target.value as EmploymentStatus)}>
            {EMPLOYMENT_STATUSES.map((status) => (
              <option key={status} value={status} disabled={isSelf && status === "left"}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
        {values.status === "left" && (
          <Field label="Ngày nghỉ việc">
            <TextInput type="date" required min={record.joinedOn ?? undefined} value={values.leftOn} onChange={(e) => set("leftOn", e.target.value)} />
          </Field>
        )}
      </GroupCard>
      <ConfirmDialog
        open={confirming}
        title="Xác nhận nghỉ việc"
        consequence="Nhân sự sẽ bị đăng xuất, không đăng nhập được và không còn hiển thị trên trang giới thiệu. Hồ sơ vẫn được lưu."
        confirmLabel="Xác nhận"
        destructive
        loading={saving}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void save();
        }}
      />
    </>
  );
}
