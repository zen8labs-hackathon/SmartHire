"use client";

import { EmptyState } from "@/components/ui";
import { FIELD_LABELS, type EmployeeChange } from "@/lib/employee-records";

const timeFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function HistoryTab({ changes }: { changes: EmployeeChange[] }) {
  if (changes.length === 0) {
    return <EmptyState title="Chưa có thay đổi nào" />;
  }
  const labels: Partial<Record<string, string>> = FIELD_LABELS;
  return (
    <div className="sh-table-wrap">
      <table className="sh-table">
        <thead>
          <tr>
            <th>Thời gian</th>
            <th>Người sửa</th>
            <th>Trường</th>
            <th>Giá trị cũ</th>
            <th>Giá trị mới</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((change) => (
            <tr key={change.id}>
              <td>{timeFormat.format(new Date(change.changedAt))}</td>
              <td>{change.editor ?? "Hệ thống"}</td>
              <td>{labels[change.field] ?? change.field}</td>
              <td>{change.oldValue || "—"}</td>
              <td>{change.newValue || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
