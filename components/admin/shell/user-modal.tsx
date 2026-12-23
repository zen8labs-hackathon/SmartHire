"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useOverlayTriggerState } from "react-stately";
import { Button, Input, Modal, Label } from "@heroui/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  getMyProfileDetails,
  removeMyAvatar,
  updateMyAvatar,
  updateMyEmployeeProfile,
  updateMyPassword,
  updateMyDisplayName,
  type MyProfileDetails,
} from "@/app/account/actions";
import { useToast } from "@/components/admin/toast-provider";
import { Loader2, Shield, Compass, Mail, Upload } from "lucide-react";
import { PROVINCES } from "@/lib/provinces";
import { logError } from "@/lib/logger";
import { MAX_AVATAR_BYTES } from "@/lib/employee-avatar";

const profileFieldClassName =
  "w-full rounded-xl border border-divider bg-surface-secondary/40 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/20";

export type UserModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userEmail: string;
};

export function UserModal({
  open,
  onOpenChange,
  userEmail,
}: UserModalProps) {
  const modalState = useOverlayTriggerState({
    isOpen: open,
    onOpenChange,
  });

  const { success: triggerSuccess, error: triggerError } = useToast();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    "details" | "edit" | "employee" | "password"
  >("details");
  const [displayName, setDisplayName] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [profileAccess, setProfileAccess] = useState<
    Pick<MyProfileDetails, "role" | "headedChapterNames">
  >();
  const [avatar, setAvatar] = useState<string>();
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const [employeeProfile, setEmployeeProfile] = useState<
    MyProfileDetails["employeeProfile"] | null
  >(null);
  // Password fields
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Fetch current profile details on open
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadProfile() {
      setLoadingProfile(true);
      setProfileAccess(undefined);
      setEmployeeProfile(null);
      setAvatar(undefined);
      try {
        const details = await getMyProfileDetails();
        if (cancelled || !details) return;
        setDisplayName(details.displayName);
        setProfileAccess({
          role: details.role,
          headedChapterNames: details.headedChapterNames,
        });
        setEmployeeProfile(details.employeeProfile);
        setAvatar(details.avatar);
      } catch (err) {
        logError(
          "Error loading user profile details",
          err instanceof Error ? err : undefined,
        );
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    }

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleUpdateProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loadingProfile || updating || !profileAccess) return;
    const name = new FormData(e.currentTarget).get("displayName");
    if (typeof name !== "string") return;
    setUpdating(true);
    try {
      const result = await updateMyDisplayName(name);
      if ("error" in result) {
        triggerError(result.error);
        return;
      }
      setDisplayName(result.displayName);
      router.refresh();
      triggerSuccess("Display name updated.");
      setActiveTab("details");
    } catch (err) {
      triggerError(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateAvatar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loadingProfile || updating) return;

    const form = e.currentTarget;
    const removing = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "remove";
    const formData = new FormData(form);
    const file = removing ? null : formData.get("avatar");
    if (file instanceof File && file.size > MAX_AVATAR_BYTES) {
      triggerError("Choose a photo up to 750 KB.");
      return;
    }

    setUpdating(true);
    try {
      const result = removing && avatar
        ? await removeMyAvatar(avatar)
        : await updateMyAvatar(formData);
      if ("error" in result) {
        triggerError(result.error);
        return;
      }

      setAvatar(result.avatar);
      form.reset();
      triggerSuccess(result.message);
      router.refresh();
    } catch (err) {
      logError("Error updating avatar", err instanceof Error ? err : undefined);
      triggerError("Could not save your avatar. Please try again.");
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateEmployeeProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!employeeProfile || loadingProfile || updating) return;

    const formData = new FormData(e.currentTarget);
    setUpdating(true);
    try {
      const result = await updateMyEmployeeProfile(formData);
      if ("error" in result) {
        triggerError(result.error);
        return;
      }
      setEmployeeProfile(result.employeeProfile);
      triggerSuccess(result.message);
      setActiveTab("details");
    } catch (err) {
      logError("Error saving employee profile", err instanceof Error ? err : undefined);
      triggerError("Failed to update profile. Please try again.");
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password.length < 8) {
      triggerError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      triggerError("Passwords do not match");
      return;
    }

    setUpdating(true);
    try {
      const result = await updateMyPassword(password);
      if (result?.error) {
        triggerError(result.error);
        return;
      }
      triggerSuccess(result?.message || "Password changed successfully!");
      setPassword("");
      setConfirmPassword("");
      setActiveTab("details");
    } catch (err) {
      triggerError(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setUpdating(false);
    }
  };

  // Generate initials for avatar
  const initials = Array.from(displayName || userEmail).slice(0, 2).join("").toUpperCase();

  return (
    <Modal state={modalState}>
      <Modal.Backdrop className="z-[140] bg-black/55 backdrop-blur-md">
        <Modal.Container className="z-[140] w-full max-w-[480px]">
          <Modal.Dialog className="max-h-[90vh] w-full overflow-hidden rounded-2xl border border-divider bg-surface-primary p-0 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <Modal.Header className="border-b border-divider bg-surface-secondary/40 px-6 py-5">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-highlight text-section font-semibold text-highlight-foreground">
                  {avatar && avatar !== failedAvatar ? (
                    <Image
                      src={avatar}
                      alt=""
                      width={48}
                      height={48}
                      unoptimized
                      className="h-full w-full object-cover"
                      onError={() => setFailedAvatar(avatar)}
                    />
                  ) : initials}
                </div>
                <div className="min-w-0">
                  <Modal.Heading className="line-clamp-2 break-all text-base font-semibold text-foreground">
                    {loadingProfile
                      ? "Loading profile..."
                      : displayName || "My Account"}
                  </Modal.Heading>
                  <p className="text-xs text-muted truncate mt-0.5">
                    {userEmail}
                  </p>
                </div>
              </div>
            </Modal.Header>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap border-b border-divider bg-surface-secondary/20 px-3">
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                className={`px-3 py-2.5 text-xs font-semibold tracking-wide border-b-2 transition-all duration-150 ${
                  activeTab === "details"
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                Profile Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("edit")}
                className={`px-3 py-2.5 text-xs font-semibold tracking-wide border-b-2 transition-all duration-150 ${
                  activeTab === "edit"
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                Edit Name
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("employee")}
                className={`px-3 py-2.5 text-xs font-semibold tracking-wide border-b-2 transition-all duration-150 ${
                  activeTab === "employee"
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("password")}
                className={`px-3 py-2.5 text-xs font-semibold tracking-wide border-b-2 transition-all duration-150 ${
                  activeTab === "password"
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                Security
              </button>
            </div>

            {/* Modal Body */}
            <Modal.Body className="min-h-0 overflow-y-auto px-6 py-6">
              {activeTab === "details" && (
                <div className="space-y-4">
                  {/* Email row */}
                  <div className="flex items-center justify-between rounded-xl border border-divider/60 bg-surface-secondary/30 p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Mail className="h-4 w-4 text-muted shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                          Email address
                        </p>
                        <p className="text-sm font-medium text-foreground mt-0.5 truncate">
                          {userEmail}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Role row */}
                  <div className="flex items-center justify-between rounded-xl border border-divider/60 bg-surface-secondary/30 p-3.5">
                    <div className="flex items-center gap-3">
                      <Shield className="h-4 w-4 text-muted shrink-0" />
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                          Role
                        </p>
                        <span className="inline-flex mt-1 items-center rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
                          {profileAccess?.role ?? (loadingProfile ? "Loading…" : "Unavailable")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Chapters row */}
                  <div className="flex items-center justify-between rounded-xl border border-divider/60 bg-surface-secondary/30 p-3.5">
                    <div className="flex items-center gap-3">
                      <Compass className="h-4 w-4 text-muted shrink-0" />
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                          Chapter Head
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {profileAccess?.headedChapterNames.length ? (
                            profileAccess.headedChapterNames.map((ch) => (
                              <span
                                key={ch}
                                className="inline-flex items-center rounded-lg bg-surface-tertiary border border-divider px-2 py-0.5 text-xs text-foreground"
                              >
                                {ch}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-muted font-medium">
                              {profileAccess
                                ? "No chapter head assignments"
                                : loadingProfile ? "Loading…" : "Unavailable"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  {employeeProfile && !loadingProfile && (
                    <dl className="grid gap-2 sm:grid-cols-2">
                      {[
                        { label: "Birth Date", value: employeeProfile.birthDate },
                        { label: "Phone", value: employeeProfile.phone },
                        { label: "Hometown", value: employeeProfile.hometown },
                        { label: "About", value: employeeProfile.about },
                      ].map(({ label, value }) => (
                        <div
                          key={label}
                          className="min-w-0 rounded-xl border border-divider/60 bg-surface-secondary/30 p-3.5 last:sm:col-span-2"
                        >
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                            {label}
                          </dt>
                          <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm text-foreground">
                            {value || "Not provided"}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              )}

              {activeTab === "edit" && (
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="account-display-name" className="text-xs font-semibold text-foreground/80 tracking-wide">
                      Display Name
                    </Label>
                    <Input
                      id="account-display-name"
                      name="displayName"
                      key={displayName}
                      defaultValue={displayName}
                      disabled={loadingProfile || updating || !profileAccess}
                      placeholder="Enter your name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-divider bg-surface-secondary/40 text-sm text-foreground outline-none transition-all duration-200 hover:border-accent/40 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:bg-background"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full py-2.5 bg-accent hover:bg-accent/90 text-accent-foreground rounded-xl text-sm font-semibold shadow-md transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer"
                    isDisabled={loadingProfile || updating || !profileAccess}
                  >
                    {updating && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save changes
                  </Button>
                </form>
              )}

              {activeTab === "employee" && employeeProfile && !loadingProfile && (
                <AvatarForm hasAvatar={!!avatar} updating={updating} onSubmit={handleUpdateAvatar} />
              )}

              {activeTab === "employee" && (
                loadingProfile ? (
                  <p className="text-sm text-muted" role="status">Loading profile...</p>
                ) : employeeProfile ? (
                  <form onSubmit={handleUpdateEmployeeProfile}>
                    <fieldset disabled={updating} className="space-y-4">
                      <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground/80">
                        Birth Date
                        <input
                          type="date"
                          name="birthDate"
                          defaultValue={employeeProfile.birthDate ?? ""}
                          className={profileFieldClassName}
                        />
                      </label>
                      <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground/80">
                        Phone
                        <input
                          type="tel"
                          autoComplete="tel"
                          name="phone"
                          maxLength={32}
                          defaultValue={employeeProfile.phone ?? ""}
                          className={profileFieldClassName}
                        />
                      </label>
                      <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground/80">
                        Hometown
                        <select
                          name="hometown"
                          defaultValue={employeeProfile.hometown ?? ""}
                          className={profileFieldClassName}
                        >
                          <option value="">Not specified</option>
                          {PROVINCES.map((province) => (
                            <option key={province} value={province}>
                              {province}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground/80">
                        About
                        <textarea
                          name="about"
                          rows={3}
                          maxLength={500}
                          defaultValue={employeeProfile.about ?? ""}
                          className={profileFieldClassName}
                        />
                      </label>
                      <Button
                        type="submit"
                        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-sm font-semibold text-accent-foreground shadow-md hover:bg-accent/90"
                        isDisabled={updating}
                      >
                        {updating && <Loader2 className="h-4 w-4 animate-spin" />}
                        Save changes
                      </Button>
                    </fieldset>
                  </form>
                ) : (
                  <p className="text-sm text-muted" role="status">
                    Unable to load your profile. Close and reopen Profile Settings to try again.
                  </p>
                )
              )}

              {activeTab === "password" && (
                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-semibold text-foreground/80 tracking-wide">
                      New Password
                    </Label>
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-divider bg-surface-secondary/40 text-sm text-foreground outline-none transition-all duration-200 hover:border-accent/40 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:bg-background"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-semibold text-foreground/80 tracking-wide">
                      Confirm New Password
                    </Label>
                    <Input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-divider bg-surface-secondary/40 text-sm text-foreground outline-none transition-all duration-200 hover:border-accent/40 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:bg-background"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full py-2.5 bg-accent hover:bg-accent/90 text-accent-foreground rounded-xl text-sm font-semibold shadow-md transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer"
                    isDisabled={updating}
                  >
                    {updating && <Loader2 className="h-4 w-4 animate-spin" />}
                    Update Password
                  </Button>
                </form>
              )}
            </Modal.Body>

            {/* Modal Footer */}
            <Modal.Footer className="border-t border-divider bg-surface-secondary/40 px-6 py-4 flex items-center justify-end">
              <Button
                variant="secondary"
                onClick={() => onOpenChange(false)}
                className="px-4 py-2 border border-divider hover:bg-surface-tertiary rounded-xl text-xs font-medium"
              >
                Close
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function AvatarForm({ hasAvatar, updating, onSubmit }: {
  hasAvatar: boolean;
  updating: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [filename, setFilename] = useState("");

  return (
    <form onSubmit={onSubmit} onReset={() => setFilename("")} className="mb-5 space-y-3 border-b border-divider pb-5">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-foreground/80">Avatar</p>
        <div className="flex min-w-0 items-center gap-3">
          <label className="relative shrink-0 rounded-lg focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2">
            <input
              type="file"
              name="avatar"
              accept="image/jpeg,image/png,image/webp"
              required
              disabled={updating}
              onChange={(event) => setFilename(event.target.files?.[0]?.name ?? "")}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
            <span className="sh-btn sh-btn--secondary sh-btn--sm pointer-events-none">
              <Upload size={14} aria-hidden />
              Choose photo
            </span>
          </label>
          <span className="min-w-0 truncate text-xs text-muted" title={filename} aria-live="polite">
            {filename || "No file selected"}
          </span>
        </div>
        <p className="text-xs text-muted">JPEG, PNG, or WebP up to 750 KB.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" variant="primary" isDisabled={updating || !filename}>
          Save Avatar
        </Button>
        {hasAvatar && (
          <Button type="submit" size="sm" value="remove" formNoValidate variant="danger-soft" isDisabled={updating}>
            Remove Avatar
          </Button>
        )}
      </div>
    </form>
  );
}
