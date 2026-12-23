"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, Eye, Lock, Mail, Phone, X } from "lucide-react";
import { useToast } from "@/components/admin/toast-provider";
import { type EmployeeChange, type EmployeeRecord } from "@/lib/employee-records";
import { PROVINCES } from "@/lib/provinces";
import { employeeAvatarUrl } from "@/lib/employee-avatar";
import {
  createEmployee,
  removeEmployeeAvatar,
  saveEmployeeDialog,
  uploadEmployeeAvatar,
} from "./actions";

type ChapterOption = { id: string; name: string };
function formatDate(iso: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function statusChip(status: EmployeeRecord["status"]) {
  if (status === "working" || status === "on_leave") {
    return <span className="sh-chip sh-chip--success">Working</span>;
  }
  return <span className="sh-chip sh-chip--neutral">Former</span>;
}

export function EditEmployeeDialog({
  record,
  changes,
  chapters,
  viewerIsAdmin,
  viewerId,
  closeHref,
  onClose,
}: {
  record: EmployeeRecord | null;
  changes: EmployeeChange[];
  chapters: ChapterOption[];
  viewerIsAdmin: boolean;
  viewerId: string;
  closeHref?: string;
  onClose?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const creating = record === null;
  const close = () => (onClose ? onClose() : router.push(closeHref!));
  const initChapterId = record?.chapters[0]?.id ?? "";

  const [form, setForm] = useState({
    displayName: record?.displayName ?? "",
    birthDate: record?.birthDate ?? "",
    hometown: record?.hometown ?? "",
    phone: record?.phone ?? "",
    about: record?.about ?? "",
    email: record?.email ?? "",
    chapterId: initChapterId,
    status: (record?.status === "left" ? "left" : "working") as "working" | "left",
    leftOn: record?.leftOn ?? "",
    joinedOn: "",
    jobTitle: "",
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);

  const [photoUrl, setPhotoUrl] = useState<string | undefined>(
    record ? employeeAvatarUrl(record.id, record.avatarKey) : undefined,
  );
  const [photoUploading, setPhotoUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isHr = !viewerIsAdmin;
  const isSelf = record !== null && viewerId === record.id;
  const bioReadonly = isHr && !isSelf;
  const personName = record?.displayName;

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onPhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!record) {
      // No account yet: keep the file and upload it after the record is created.
      setPhotoFile(file);
      setPhotoUrl(URL.createObjectURL(file));
      return;
    }
    setPhotoUploading(true);
    const fd = new FormData();
    fd.append("avatar", file);
    const result = await uploadEmployeeAvatar(record.id, fd);
    setPhotoUploading(false);
    if (result.status === "ok" && result.id) {
      setPhotoUrl(result.id);
      toast.success("Photo updated.");
    } else {
      toast.error(result.message);
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function onRemovePhoto() {
    if (!record) {
      setPhotoFile(null);
      setPhotoUrl(undefined);
      return;
    }
    startTransition(async () => {
      const result = await removeEmployeeAvatar(record.id);
      if (result.status === "ok") {
        setPhotoUrl(undefined);
      } else {
        toast.error(result.message);
      }
    });
  }

  function onSave() {
    setError(null);
    setDuplicateId(null);
    startTransition(async () => {
      if (!record) {
        const created = await createEmployee(form);
        if (created.status !== "ok") {
          setError(created.message);
          setDuplicateId(created.id ?? null);
          return;
        }
        if (photoFile && created.id) {
          const fd = new FormData();
          fd.append("avatar", photoFile);
          const uploaded = await uploadEmployeeAvatar(created.id, fd);
          if (uploaded.status !== "ok") toast.error(uploaded.message);
        }
        toast.success(created.message);
        close();
        router.push(`/admin/employees?edit=${created.id}`);
        return;
      }
      const result = await saveEmployeeDialog(record.id, form, record.updatedAt);
      if (result.status === "ok") {
        toast.success(result.message);
        close();
      } else {
        setError(result.message);
      }
    });
  }

  // --- Live preview values ---
  const previewName = form.displayName || form.email || "New employee";
  const previewChapter = chapters.find((c) => c.id === form.chapterId)?.name ?? null;
  const previewBirthYear = form.birthDate
    ? form.birthDate.slice(0, 4)
    : record?.birthYear
      ? String(record.birthYear)
      : null;
  const previewMeta = [
    previewBirthYear ? `Born ${previewBirthYear}` : null,
    form.hometown ? `from ${form.hometown}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const lastChange = changes[0];

  return (
    <div
      className="sh-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && !pending && close()}
    >
      <div
        className="sh-dialog"
        style={{ maxWidth: 1040, width: "100%" }}
        onKeyDown={(e) => e.key === "Escape" && !pending && close()}
      >
        {/* Head */}
        <div className="sh-dialog__head" style={{ display: "flex", alignItems: "center", gap: 12, borderBottom: "1px solid var(--border)", padding: "14px 24px" }}>
          <h2
            className="sh-dialog__title"
            style={{ flex: 1, fontSize: 18, fontWeight: 600, margin: 0 }}
          >
            {record ? `Edit profile: ${record.displayName ?? record.email}` : "Add employee"}
          </h2>
          {statusChip(form.status === "left" ? "left" : record?.status ?? "working")}
          <button
            type="button"
            className="sh-iconbtn"
            onClick={() => close()}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div
          className="sh-dialog__body"
          style={{ display: "flex", flexWrap: "wrap", gap: 32, padding: "22px 24px" }}
        >
          {/* Form column */}
          <div style={{ flex: "2 1 480px", minWidth: 0 }}>
            {/* Photo */}
            <div className="mb-5" style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
              <button
                type="button"
                className="sh-photo-picker"
                aria-label={photoUrl ? "Replace photo" : "Upload photo"}
                title={photoUrl ? "Replace photo" : "Upload photo"}
                onClick={() => fileRef.current?.click()}
                disabled={photoUploading || pending}
              >
                <span className="sh-photo-picker__overlay">{photoUploading ? "Uploading…" : <Camera size={18} />}</span>
                <span
                  style={{
                    width: 72,
                    height: 90,
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    overflow: "hidden",
                    flexShrink: 0,
                    background: "var(--surface-2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <span style={{ fontSize: 20, fontWeight: 600, color: "var(--fg-2)" }}>
                      {previewName
                        .trim()
                        .split(/\s+/)
                        .slice(-2)
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase()}
                    </span>
                  )}
                </span>
              </button>
              <div>
                <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={onPhotoChange}
                  />
                  {photoUrl && (
                    <button
                      type="button"
                      className="sh-btn sh-btn--danger-ghost sh-btn--sm"
                      onClick={onRemovePhoto}
                      disabled={pending}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <p style={{ fontSize: 12, color: "var(--fg-2)", margin: 0 }}>
                  Click the photo to change it. Portrait, cropped to 4:5.
                </p>
              </div>
            </div>

            {/* Fields grid */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 16px" }}>
              {/* Full name */}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="sh-field__label">Full name</span>
                <input
                  className="sh-input"
                  value={form.displayName}
                  onChange={(e) => set("displayName", e.target.value)}
                  maxLength={100}
                  disabled={pending}
                />
              </label>

              {creating && (
                <>
                  <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                    <span className="sh-field__label">Date joined</span>
                    <input
                      className="sh-input"
                      type="date"
                      required
                      value={form.joinedOn}
                      onChange={(e) => set("joinedOn", e.target.value)}
                      disabled={pending}
                    />
                  </label>
                  <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                    <span className="sh-field__label">Job title (optional)</span>
                    <input
                      className="sh-input"
                      value={form.jobTitle}
                      onChange={(e) => set("jobTitle", e.target.value)}
                      maxLength={100}
                      disabled={pending}
                    />
                  </label>
                </>
              )}

              {/* Date of birth */}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="sh-field__label">Date of birth</span>
                <input
                  className="sh-input"
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => set("birthDate", e.target.value)}
                  disabled={pending}
                />
                <span style={{ fontSize: 12, color: "var(--fg-2)" }}>
                  Colleagues only see {form.birthDate.slice(0, 4) || "the year"}.
                </span>
              </label>

              {/* Hometown */}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="sh-field__label">Hometown</span>
                <select
                  className="sh-input"
                  value={form.hometown}
                  onChange={(e) => set("hometown", e.target.value)}
                  disabled={pending}
                >
                  <option value="">—</option>
                  {PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              {/* Chapter */}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="sh-field__label">Chapter</span>
                <select
                  className="sh-input"
                  value={form.chapterId}
                  onChange={(e) => set("chapterId", e.target.value)}
                  disabled={pending}
                >
                  <option value="">—</option>
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: 12, color: "var(--fg-2)" }}>
                  Shown under the name in Meet the team.
                </span>
              </label>

              {/* Phone */}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="sh-field__label">Phone</span>
                <input
                  className="sh-input"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  maxLength={32}
                  disabled={pending}
                />
              </label>

              {/* Company email */}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="sh-field__label">Company email</span>
                <input
                  className="sh-input"
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  maxLength={254}
                  disabled={pending || record?.hasSignedIn}
                />
                <span style={{ fontSize: 12, color: "var(--fg-2)" }}>
                  {record?.hasSignedIn
                    ? "Cannot change after the employee has signed in."
                    : "Must match the Azure AD sign-in."}
                </span>
              </label>

              {/* Employment status */}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="sh-field__label">Employment status</span>
                <select
                  className="sh-input"
                  value={form.status}
                  onChange={(e) => set("status", e.target.value as "working" | "left")}
                  disabled={pending || !record || (record.role === "admin" && !viewerIsAdmin) || record.id === viewerId}
                >
                  <option value="working">Working</option>
                  <option value="left">Former</option>
                </select>
                <span style={{ fontSize: 12, color: "var(--fg-2)" }}>
                  Former employees are removed from Meet the team.
                </span>
              </label>

              {/* Date left – shown only when Former */}
              {form.status === "left" && (
                <label
                  style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <span className="sh-field__label">Date left</span>
                  <input
                    className="sh-input"
                    type="date"
                    value={form.leftOn}
                    onChange={(e) => set("leftOn", e.target.value)}
                    disabled={pending}
                  />
                </label>
              )}
            </div>

            {/* Introduction */}
            <div className="mt-4">
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span className="sh-field__label" style={{ margin: 0 }}>
                  Introduction
                </span>
                {bioReadonly && (
                  <span className="sh-chip sh-chip--lock inline-flex items-center gap-1">
                    <Lock size={12} />
                    Read-only for HR
                  </span>
                )}
              </div>
              <textarea
                className="sh-input"
                style={{ width: "100%", minHeight: 100, resize: "vertical" }}
                value={form.about}
                onChange={(e) => set("about", e.target.value)}
                maxLength={500}
                readOnly={bioReadonly}
                disabled={pending}
              />
              <p style={{ fontSize: 12, color: "var(--fg-2)", marginTop: 4 }}>
                {creating
                    ? "The new employee writes this, or an Admin can."
                    : bioReadonly
                      ? `These are ${personName ?? "this person"}'s own words. Only ${personName ?? "they"} or an Admin can change them.`
                      : `Written by ${personName ?? record.email}. As Admin you can edit it.`}
              </p>
            </div>

            {/* Error */}
            {error && (
              <p role="alert" style={{ color: "var(--danger)", fontSize: 14, marginTop: 12 }}>
                {error}
                {duplicateId && (
                  <>
                    {" "}
                    <a href={`/admin/employees?edit=${duplicateId}`} style={{ textDecoration: "underline" }}>
                      Open record
                    </a>
                  </>
                )}
              </p>
            )}
          </div>

          {/* Preview column */}
          <div style={{ flex: "1 1 280px", maxWidth: 320 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                marginBottom: 12,
                fontSize: 14,
                fontWeight: 600,
                color: "var(--fg-2)",
              }}
            >
              <Eye size={16} />
              What colleagues see
            </div>
            <div className="sh-card" style={{ overflow: "hidden", padding: 0 }}>
              {/* Photo */}
              <div
                style={{
                  width: "100%",
                  height: 270,
                  background: "var(--surface-2)",
                  overflow: "hidden",
                }}
              >
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoUrl}
                    alt=""
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      objectPosition: "50% 40%",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 36,
                      fontWeight: 700,
                      color: "var(--fg-2)",
                    }}
                  >
                    {previewName
                      .trim()
                      .split(/\s+/)
                      .slice(-2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </div>
                )}
              </div>

              {/* Info */}
              <div style={{ padding: "16px 16px 12px" }}>
                <div
                  style={{ fontSize: 20, fontWeight: 600, color: "var(--fg)", marginBottom: 2 }}
                >
                  {previewName}
                </div>
                {previewChapter && (
                  <div
                    style={{ fontSize: 14, color: "var(--accent)", marginBottom: 4 }}
                  >
                    {previewChapter} chapter
                  </div>
                )}
                {previewMeta && (
                  <div
                    style={{ fontSize: 14, color: "var(--fg-2)", marginBottom: 8 }}
                  >
                    {previewMeta}
                  </div>
                )}
                {form.about && (
                  <p
                    style={{
                      fontSize: 14,
                      lineHeight: 1.65,
                      color: "var(--fg)",
                      margin: "0 0 10px",
                    }}
                  >
                    {form.about}
                  </p>
                )}
                <div
                  style={{
                    borderTop: "1px solid var(--border)",
                    paddingTop: 10,
                    fontSize: 13,
                    color: "var(--fg-2)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  {form.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail size={12} />
                      {form.email}
                    </span>
                  )}
                  {form.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone size={12} />
                      {form.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sh-dialog__foot" style={{ alignItems: "center", padding: "12px 24px" }}>
          <span style={{ fontSize: 12, color: "var(--fg-2)", marginRight: "auto" }}>
            {lastChange
              ? `Updated ${formatDate(lastChange.changedAt)} by ${lastChange.editor ?? "system"}`
              : record
              ? `Updated ${formatDate(record.updatedAt)}`
              : ""}
          </span>
          <button
            type="button"
            className="sh-btn sh-btn--secondary"
            disabled={pending}
            onClick={() => close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="sh-btn sh-btn--primary"
            disabled={pending}
            onClick={onSave}
          >
            {creating ? (pending ? "Adding…" : "Add employee") : pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
