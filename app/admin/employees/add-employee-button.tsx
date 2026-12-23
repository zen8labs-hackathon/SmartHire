"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { useToast } from "@/components/admin/toast-provider";
import { Button } from "@/components/ui";
import { createEmployee } from "./actions";
import { inputClass } from "./[id]/fields";

const EMPTY = { displayName: "", email: "", joinedOn: "", jobTitle: "" };

export function AddEmployeeButton() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<{ message: string; id?: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function close() {
    setOpen(false);
    setForm(EMPTY);
    setError(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createEmployee(form);
      if (result.status === "ok") {
        toast.success(result.message);
        close();
        router.push(`/admin/employees/${result.id}`);
      } else {
        setError(result);
      }
    });
  }

  const field = (key: keyof typeof EMPTY, label: string, type = "text", required = true) => (
    <label className="mt-3 block">
      <span className="text-caption text-muted">{label}</span>
      <input
        className={inputClass}
        type={type}
        required={required}
        maxLength={key === "email" ? 254 : 100}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <div className="mb-4 flex justify-end gap-2">
      <Button variant="primary" onClick={() => setOpen(true)}>
        Thêm nhân sự
      </Button>
      {open && (
        <div className="sh-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !pending && close()}>
          <form
            className="sh-dialog max-w-[440px]"
            onSubmit={submit}
            onKeyDown={(e) => e.key === "Escape" && !pending && close()}
          >
            <div className="sh-dialog__head">
              <h2 className="sh-dialog__title">Thêm nhân sự</h2>
              {field("displayName", "Họ tên")}
              {field("email", "Email công ty", "email")}
              {field("joinedOn", "Ngày vào công ty", "date")}
              {field("jobTitle", "Chức danh (không bắt buộc)", "text", false)}
              {error && (
                <p role="alert" className="mt-3 text-danger">
                  {error.message}{" "}
                  {error.id && <Link href={`/admin/employees/${error.id}`}>Mở hồ sơ</Link>}
                </p>
              )}
            </div>
            <div className="sh-dialog__foot">
              <button type="button" className="sh-btn sh-btn--secondary" disabled={pending} onClick={close}>
                Hủy
              </button>
              <button type="submit" className="sh-btn sh-btn--primary" disabled={pending}>
                {pending ? "Đang thêm…" : "Thêm"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
