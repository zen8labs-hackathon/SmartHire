"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { useToast } from "@/components/admin/toast-provider";
import { Button } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  EMPLOYMENT_STATUSES,
  STATUS_LABELS,
  type EmployeeRecord,
} from "@/lib/employee-records";

import { inputClass } from "./[id]/fields";
import { deleteEmployeeRecord, saveEmployee, type ActionResult } from "./actions";

type Dialog = "status" | "confirm-left" | "delete" | null;

const itemClass =
  "block w-full px-3 py-2 text-left text-sm hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/10";

export function RecordRowMenu({
  record,
  viewerId,
  viewerIsAdmin,
}: {
  record: EmployeeRecord;
  viewerId: string;
  viewerIsAdmin: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [status, setStatus] = useState(record.status);
  const [leftOn, setLeftOn] = useState(record.leftOn ?? "");
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const name = record.displayName || record.email;
  const isSelf = record.id === viewerId;
  const statusLocked = record.role === "admin" && !viewerIsAdmin;
  const canDelete = !isSelf && record.role !== "admin";

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    // The menu is fixed to the viewport, so it would drift away from its row.
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu]);

  function toggle() {
    if (menu) return setMenu(null);
    const rect = buttonRef.current!.getBoundingClientRect();
    setMenu({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
  }

  function open(next: Dialog) {
    setMenu(null);
    setStatus(record.status);
    setLeftOn(record.leftOn ?? "");
    setDialog(next);
  }

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const result = await action();
      if (result.status === "ok") {
        toast.success(result.message);
        setDialog(null);
        router.refresh();
      } else {
        toast.error(result.message);
        setDialog((current) => (current === "confirm-left" ? "status" : current));
      }
    });
  }

  const saveStatus = () =>
    run(() => saveEmployee(record.id, "status", { status, leftOn }, record.updatedAt));

  return (
    <div ref={rootRef} className="flex justify-end">
      <button
        ref={buttonRef}
        type="button"
        className="rounded-md px-2 py-1 hover:bg-black/5 dark:hover:bg-white/10"
        aria-label={`Thao tác với ${name}`}
        aria-haspopup="menu"
        aria-expanded={menu !== null}
        onClick={toggle}
      >
        ⋯
      </button>

      {menu && (
        <div
          role="menu"
          className="fixed z-50 min-w-44 rounded-md border bg-white py-1 shadow-lg dark:bg-neutral-900"
          style={menu}
        >
          <Link role="menuitem" className={itemClass} href={`/admin/employees?edit=${record.id}`}>
            Sửa
          </Link>
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            disabled={statusLocked}
            title={statusLocked ? "Chỉ Admin đổi được trạng thái tài khoản Admin" : undefined}
            onClick={() => open("status")}
          >
            Đổi trạng thái
          </button>
          {canDelete && (
            <button
              type="button"
              role="menuitem"
              className={`${itemClass} text-red-600`}
              onClick={() => open("delete")}
            >
              Xoá (hồ sơ tạo nhầm)
            </button>
          )}
        </div>
      )}

      {dialog === "status" && (
        <div
          className="sh-backdrop"
          onMouseDown={(e) => e.target === e.currentTarget && !pending && setDialog(null)}
        >
          <form
            className="sh-dialog max-w-[440px] text-left"
            onSubmit={(e) => {
              e.preventDefault();
              if (status === "left" && record.status !== "left") setDialog("confirm-left");
              else saveStatus();
            }}
          >
            <div className="sh-dialog__head">
              <h2 className="sh-dialog__title">Đổi trạng thái: {name}</h2>
            </div>
            <div className="flex flex-col gap-3 px-6 py-4">
              <label className="flex flex-col gap-1 text-sm">
                Trạng thái
                <select
                  className={inputClass}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EmployeeRecord["status"])}
                >
                  {EMPLOYMENT_STATUSES.map((s) => (
                    <option key={s} value={s} disabled={s === "left" && isSelf}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              {status === "left" && (
                <label className="flex flex-col gap-1 text-sm">
                  Ngày nghỉ việc
                  <input
                    type="date"
                    className={inputClass}
                    value={leftOn}
                    min={record.joinedOn ?? undefined}
                    required
                    onChange={(e) => setLeftOn(e.target.value)}
                  />
                </label>
              )}
            </div>
            <div className="sh-dialog__foot">
              <Button type="button" variant="secondary" disabled={pending} onClick={() => setDialog(null)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Đang lưu…" : "Lưu"}
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={dialog === "confirm-left"}
        title="Xác nhận nghỉ việc"
        consequence="Nhân sự sẽ bị đăng xuất, không đăng nhập được và không còn hiển thị trên trang giới thiệu. Hồ sơ vẫn được lưu."
        confirmLabel="Xác nhận"
        cancelLabel="Huỷ"
        destructive
        loading={pending}
        onConfirm={saveStatus}
        onCancel={() => setDialog("status")}
      />

      <ConfirmDialog
        open={dialog === "delete"}
        title={`Xoá hồ sơ ${name}?`}
        consequence="Chỉ dùng cho hồ sơ tạo nhầm. Tài khoản bị thu hồi và hồ sơ biến mất khỏi danh sách. Nhân sự nghỉ việc thì đổi trạng thái thay vì xoá."
        confirmLabel="Xoá"
        cancelLabel="Huỷ"
        destructive
        loading={pending}
        onConfirm={() => run(() => deleteEmployeeRecord(record.id))}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
