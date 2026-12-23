"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Lock, Upload } from "lucide-react";
import {
  removeMyAvatar,
  updateMyAvatar,
  updateMyDisplayName,
  updateMyEmployeeProfile,
  type MyProfileDetails,
} from "@/app/account/actions";
import { inputClass } from "@/app/admin/employees/[id]/fields";
import { useToast } from "@/components/admin/toast-provider";
import { MAX_AVATAR_BYTES } from "@/lib/employee-avatar";
import { PROVINCES } from "@/lib/provinces";

type Props = {
  profile: MyProfileDetails;
  email: string;
  closeHref: string;
};

export function MyProfileDialog({ profile, email, closeHref }: Props) {
  const router = useRouter();
  const { success, error: showError } = useToast();
  const [pending, startTransition] = useTransition();
  const [avatar, setAvatar] = useState(profile.avatar);
  const [initDisplayName] = useState(profile.displayName);

  function close() {
    router.push(closeHref, { scroll: false });
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newName = (formData.get("displayName") as string | null)?.trim() ?? "";

    startTransition(async () => {
      const tasks: Promise<{ error: string } | unknown>[] = [
        updateMyEmployeeProfile(formData),
      ];
      if (newName !== initDisplayName) {
        tasks.push(updateMyDisplayName(newName));
      }

      const results = await Promise.all(tasks);
      for (const r of results) {
        if (r && typeof r === "object" && "error" in r) {
          showError((r as { error: string }).error);
          return;
        }
      }
      success("Đã lưu hồ sơ.");
      router.refresh();
      close();
    });
  }

  return (
    <div
      className="sh-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && !pending && close()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Hồ sơ của tôi"
        className="sh-dialog max-h-[90vh] w-full max-w-2xl overflow-y-auto"
        onKeyDown={(e) => e.key === "Escape" && !pending && close()}
      >
        <div className="sh-dialog__head">
          <h2 className="sh-dialog__title">Hồ sơ của tôi</h2>
        </div>
        <form onSubmit={submit}>
          <div className="grid gap-6 p-4 md:grid-cols-[200px_1fr]">
            {/* Left: avatar + bio */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col items-center gap-2">
                <div className="relative h-32 w-32 overflow-hidden rounded-full bg-surface-subtle">
                  {avatar ? (
                    <Image src={avatar} alt="" fill unoptimized className="object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-4xl font-semibold text-muted">
                      {Array.from(profile.displayName || email)
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </span>
                  )}
                </div>
                <label className="relative cursor-pointer rounded focus-within:ring-2 focus-within:ring-accent">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={pending}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > MAX_AVATAR_BYTES) {
                        showError("Chọn ảnh dưới 750 KB.");
                        return;
                      }
                      const fd = new FormData();
                      fd.append("avatar", file);
                      startTransition(async () => {
                        const result = await updateMyAvatar(fd);
                        if ("error" in result) showError(result.error);
                        else {
                          setAvatar(result.avatar);
                          success("Đã cập nhật ảnh.");
                          router.refresh();
                        }
                      });
                    }}
                  />
                  <span className="sh-btn sh-btn--secondary sh-btn--sm pointer-events-none">
                    <Upload size={12} aria-hidden /> Thay ảnh
                  </span>
                </label>
                {avatar && (
                  <button
                    type="button"
                    className="sh-btn sh-btn--secondary sh-btn--sm text-danger"
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        const result = await removeMyAvatar(avatar);
                        if ("error" in result) showError(result.error);
                        else {
                          setAvatar(undefined);
                          success("Đã xóa ảnh.");
                          router.refresh();
                        }
                      })
                    }
                  >
                    Xóa ảnh
                  </button>
                )}
              </div>
              <label className="flex flex-col gap-1 text-caption">
                <span className="text-muted">Giới thiệu bản thân</span>
                <textarea
                  name="about"
                  rows={6}
                  maxLength={500}
                  defaultValue={profile.employeeProfile.about ?? ""}
                  disabled={pending}
                  placeholder="Vài dòng về bạn..."
                  className={inputClass + " resize-none"}
                />
              </label>
            </div>

            {/* Right: form fields */}
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-caption">
                <span className="text-muted">Họ tên *</span>
                <input
                  name="displayName"
                  required
                  defaultValue={profile.displayName}
                  disabled={pending}
                  className={inputClass}
                  placeholder="Tên hiển thị"
                />
              </label>
              <label className="flex flex-col gap-1 text-caption">
                <span className="text-muted">Ngày sinh *</span>
                <input
                  type="date"
                  name="birthDate"
                  required
                  defaultValue={profile.employeeProfile.birthDate ?? ""}
                  disabled={pending}
                  className={inputClass}
                />
                <span className="text-muted">Đồng nghiệp chỉ thấy năm sinh</span>
              </label>
              <label className="flex flex-col gap-1 text-caption">
                <span className="text-muted">Số điện thoại *</span>
                <input
                  type="tel"
                  name="phone"
                  required
                  maxLength={32}
                  defaultValue={profile.employeeProfile.phone ?? ""}
                  disabled={pending}
                  className={inputClass}
                  placeholder="0901 234 567"
                />
              </label>
              <label className="flex flex-col gap-1 text-caption">
                <span className="text-muted">Quê quán *</span>
                <select
                  name="hometown"
                  required
                  defaultValue={profile.employeeProfile.hometown ?? ""}
                  disabled={pending}
                  className={inputClass}
                >
                  <option value="">— Chọn tỉnh/thành —</option>
                  {PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-col gap-1 text-caption">
                <span className="flex items-center gap-1 text-muted">
                  Email <Lock size={12} aria-hidden />
                </span>
                <div className={inputClass + " cursor-not-allowed opacity-60"}>{email}</div>
              </div>
              <div className="flex flex-col gap-1 text-caption">
                <span className="flex items-center gap-1 text-muted">
                  Chapter <Lock size={12} aria-hidden />
                </span>
                <div className={inputClass + " cursor-not-allowed opacity-60"}>
                  {profile.headedChapterNames.length
                    ? profile.headedChapterNames.join(", ")
                    : "—"}
                </div>
              </div>
            </div>
          </div>

          <div className="sh-dialog__foot">
            <button
              type="button"
              className="sh-btn sh-btn--secondary"
              disabled={pending}
              onClick={close}
            >
              Hủy
            </button>
            <button type="submit" className="sh-btn sh-btn--primary" disabled={pending}>
              {pending ? "Đang lưu…" : "Lưu"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
