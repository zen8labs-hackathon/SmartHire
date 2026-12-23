"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState, useTransition } from "react";
import { Camera, Lock, X } from "lucide-react";
import {
  removeMyAvatar,
  updateMyAvatar,
  updateMyDisplayName,
  updateMyEmployeeProfile,
  type MyProfileDetails,
} from "@/app/account/actions";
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
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [avatar, setAvatar] = useState(profile.avatar);
  const [initDisplayName] = useState(profile.displayName);
  const [about, setAbout] = useState(profile.employeeProfile.about ?? "");
  const [name, setName] = useState(profile.displayName);
  const [birthDate, setBirthDate] = useState(profile.employeeProfile.birthDate ?? "");
  const [phone, setPhone] = useState(profile.employeeProfile.phone ?? "");
  const [hometown, setHometown] = useState(profile.employeeProfile.hometown ?? "");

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

  const chapter = profile.headedChapterNames.join(", ");
  const year = birthDate.slice(0, 4);
  const subline = [chapter && `${chapter} chapter`, [year && `Born ${year}`, hometown && `from ${hometown}`].filter(Boolean).join(", ")].filter(Boolean);
  const initials = Array.from(name || email).slice(0, 2).join("").toUpperCase();
  const field = "sh-field min-w-0 flex-[1_1_240px]";

  return (
    <div
      className="sh-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && !pending && close()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="My profile"
        className="sh-dialog flex max-h-full w-full flex-col overflow-hidden"
        style={{ maxWidth: 1040 }}
        onKeyDown={(e) => e.key === "Escape" && !pending && close()}
      >
        <div className="sh-dialog__head items-center border-b" style={{ padding: "14px 24px" }}>
          <h2 className="sh-dialog__title">My profile</h2>
          <button type="button" className="sh-btn sh-btn--ghost sh-btn--sm ml-auto" aria-label="Close" disabled={pending} onClick={close}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submit} className="flex min-h-0 flex-col">
          <div className="flex min-h-0 flex-wrap gap-8 overflow-y-auto" style={{ padding: "22px 24px" }}>
            <div className="flex min-w-0 flex-[2_1_480px] flex-col gap-[18px]">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="my-about" className="text-base font-semibold">Introduction</label>
                <span className="text-sm text-[var(--fg-2)]">
                  What do you work on? What do you do after work? What can people come to you for?
                </span>
                <textarea
                  id="my-about"
                  name="about"
                  rows={4}
                  maxLength={Math.max(320, profile.employeeProfile.about?.length ?? 0)}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  disabled={pending}
                  className="block w-full resize-y rounded-md border border-[var(--border-field)] bg-white px-3 py-2.5 text-base leading-[1.6]"
                />
                <span className="self-end text-xs text-[var(--fg-2)]">{about.length} of 320 characters</span>
              </div>

              <div className="flex items-center gap-5">
                <button
                  type="button"
                  className="sh-photo-picker"
                  aria-label={avatar ? "Replace photo" : "Upload photo"}
                  title={avatar ? "Replace photo" : "Upload photo"}
                  onClick={() => fileRef.current?.click()}
                  disabled={pending}
                >
                  <span className="sh-photo-picker__overlay">
                    <Camera size={18} />
                  </span>
                  <span className="relative flex h-[90px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-lg border text-lg font-semibold">
                    {avatar ? <Image src={avatar} alt="" fill unoptimized className="object-cover" /> : initials}
                  </span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={pending}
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
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold">Photo</span>
                  <div className="flex flex-wrap gap-2">
                    {avatar && (
                      <button
                        type="button"
                        className="sh-btn sh-btn--danger-ghost sh-btn--sm"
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
                        Remove
                      </button>
                    )}
                  </div>
                  <span className="sh-field__hint">Click the photo to change it. Portrait, cropped to 4:5.</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-3.5 border-t pt-[18px]">
                <label className={field}>
                  <span className="sh-field__label">Full name</span>
                  <span className="sh-input">
                    <input name="displayName" value={name} onChange={(e) => setName(e.target.value)} disabled={pending} required />
                  </span>
                  <span className="sh-field__hint">Visible to everyone in the company.</span>
                </label>
                <label className={field}>
                  <span className="sh-field__label">Date of birth</span>
                  <span className="sh-input">
                    <input type="date" name="birthDate" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} disabled={pending} />
                  </span>
                  <span className="sh-field__hint">Colleagues only see {year || "the year"}.</span>
                </label>
                <label className={field}>
                  <span className="sh-field__label">Hometown</span>
                  <span className="sh-input">
                    <select name="hometown" value={hometown} onChange={(e) => setHometown(e.target.value)} disabled={pending}>
                      <option value="">Not set</option>
                      {PROVINCES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </span>
                  <span className="sh-field__hint">One of the 34 current provinces or cities.</span>
                </label>
                <label className={field}>
                  <span className="sh-field__label">Phone</span>
                  <span className="sh-input">
                    <input type="tel" name="phone" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={pending} />
                  </span>
                  <span className="sh-field__hint">Visible to everyone in the company.</span>
                </label>
                <label className={field}>
                  <span className="sh-field__label">Chapter</span>
                  <span className="sh-input sh-input--readonly">
                    <input readOnly value={chapter || "—"} />
                    <Lock size={14} />
                  </span>
                  <span className="sh-field__hint">Set by HR. Ask them if it looks wrong.</span>
                </label>
                <label className={field}>
                  <span className="sh-field__label">Company email</span>
                  <span className="sh-input sh-input--readonly">
                    <input readOnly value={email} />
                    <Lock size={14} />
                  </span>
                  <span className="sh-field__hint">Your Azure AD sign-in, so it stays fixed.</span>
                </label>
              </div>
            </div>

            <aside aria-label="Preview" className="flex max-w-[320px] flex-[1_1_280px] flex-col gap-2.5 self-start">
              <span className="sh-field__label">What colleagues see</span>
              <div className="sh-card overflow-hidden">
                <div className="relative flex h-[270px] items-center justify-center text-4xl font-semibold">
                  {avatar ? <Image src={avatar} alt="" fill unoptimized className="object-cover object-[50%_40%]" /> : initials}
                </div>
                <div className="flex flex-col gap-3" style={{ padding: "18px 20px" }}>
                  <span className="text-xl font-semibold">{name}</span>
                  {subline.map((line) => (
                    <span key={line} className="text-sm">{line}</span>
                  ))}
                  {about && <p className="whitespace-pre-line break-words text-sm leading-[1.65]">{about}</p>}
                  <div className="flex flex-col gap-1 break-all border-t pt-3 text-[13px] text-[var(--fg-2)]">
                    <span>{email}</span>
                    {phone && <span>{phone}</span>}
                  </div>
                </div>
              </div>
            </aside>
          </div>

          <div className="sh-dialog__foot items-center border-t" style={{ padding: "12px 24px" }}>
            <span className="mr-auto text-xs text-[var(--fg-2)]">This is how new colleagues get to know you.</span>
            <button type="button" className="sh-btn sh-btn--secondary" disabled={pending} onClick={close}>
              Cancel
            </button>
            <button type="submit" className="sh-btn sh-btn--primary" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
