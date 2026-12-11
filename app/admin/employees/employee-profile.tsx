"use client";

import { Modal } from "@heroui/react";
import { AlignLeft, CalendarDays, Compass, Mail, Phone, Shield, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { useState, type FormEvent, type ReactNode } from "react";

import { Button, Chip } from "@/components/ui";

import { formatEmployeeDate, type Employee } from "./mock-employees";

export function EmployeeAvatar({
  person,
  size = 36,
}: {
  person: Pick<Employee, "avatar" | "username">;
  size?: number;
}) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const initials = person.username.trim().split(/[\s._-]+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return (
    <span className="sh-avatar" style={{ width: size, height: size }} aria-hidden>
      {person.avatar && person.avatar !== failedAvatar ? (
        <Image src={person.avatar} alt="" width={size} height={size} unoptimized className="h-full w-full object-cover"
          onError={() => setFailedAvatar(person.avatar)} />
      ) : initials}
    </span>
  );
}

function ProfileValue({ label, icon: Icon, children, className = "" }: {
  label: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative min-w-0 rounded-xl border border-divider bg-surface-subtle p-3 pl-10 ${className}`}>
      <dt className="text-caption font-semibold text-muted">
        <Icon size={16} className="absolute left-3 top-3.5 text-muted" aria-hidden />
        {label}
      </dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words text-body text-foreground">{children}</dd>
    </div>
  );
}

type ProfileProps = {
  person: Employee;
  onClose: () => void;
  onSave?: (person: Employee) => void;
};

export function EmployeeProfile({ person, onClose, onSave }: ProfileProps) {
  const [draft, setDraft] = useState(person);
  const [error, setError] = useState("");
  const [readingAvatar, setReadingAvatar] = useState(false);
  const current = onSave ? draft : person;
  const chapterHead = person.chapterHead && person.chapter ? person.chapter : "No chapter head assignments";
  const today = new Date().toLocaleDateString("en-CA");

  function pickAvatar(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPEG, PNG or WebP image up to 5 MB.");
      return;
    }
    setError("");
    setReadingAvatar(true);
    const reader = new FileReader();
    reader.onload = () => setDraft((previous) => ({ ...previous, avatar: String(reader.result) }));
    reader.onerror = () => setError("Couldn’t read the image. Choose another file.");
    reader.onloadend = () => setReadingAvatar(false);
    reader.readAsDataURL(file);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readingAvatar) return;
    const username = draft.username.trim();
    if (!username) {
      setError("Enter a display name.");
      return;
    }
    onSave?.({ ...draft, username, about: draft.about?.trim(), phone: draft.phone?.trim() });
  }

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => { if (!open) onClose(); }} className="z-[140] bg-black/55 backdrop-blur-sm">
      <Modal.Container className="z-[140] w-full max-w-[520px]">
        <Modal.Dialog className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-divider bg-surface p-0 shadow-2xl">
          <Modal.Header className="border-b border-divider bg-surface-subtle px-5 py-4">
            <div className="flex items-center gap-3">
              <EmployeeAvatar person={current} size={48} />
              <div className="min-w-0">
                <Modal.Heading className="break-words text-section font-semibold text-heading">
                  {onSave ? "Profile Settings" : person.username}
                </Modal.Heading>
                <p className="break-all text-caption text-muted">{person.email}</p>
              </div>
            </div>
          </Modal.Header>
          {onSave ? (
            <form onSubmit={save} className="flex min-h-0 flex-col">
              <Modal.Body className="space-y-3 overflow-y-auto px-5 py-4">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="sh-field min-w-0 flex-1">
                    <span className="sh-field__label">Avatar</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={readingAvatar}
                      onChange={(event) => {
                        pickAvatar(event.currentTarget.files?.[0]);
                        event.currentTarget.value = "";
                      }}
                      className="min-w-0 text-caption file:mr-2 file:rounded-md file:border file:border-divider file:bg-surface-subtle file:px-3 file:py-2" />
                  </label>
                  {draft.avatar && <Button variant="ghost" size="sm" disabled={readingAvatar} onClick={() => setDraft({ ...draft, avatar: undefined })}>Remove avatar</Button>}
                </div>
                <label className="sh-field">
                  <span className="sh-field__label">Display name</span>
                  <span className="sh-input"><input autoComplete="off" required maxLength={48} value={draft.username} onChange={(event) => setDraft({ ...draft, username: event.target.value })} /></span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="sh-field">
                    <span className="sh-field__label">Birth Date</span>
                    <span className="sh-input"><input type="date" max={today} value={draft.birthDate ?? ""} onChange={(event) => setDraft({ ...draft, birthDate: event.target.value })} /></span>
                  </label>
                  <label className="sh-field">
                    <span className="sh-field__label">Phone</span>
                    <span className="sh-input"><input type="tel" autoComplete="off" maxLength={32} value={draft.phone ?? ""} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} /></span>
                  </label>
                </div>
                <label className="sh-field">
                  <span className="sh-field__label">About</span>
                  <span className="sh-input h-auto py-2"><textarea rows={3} maxLength={500} value={draft.about ?? ""} onChange={(event) => setDraft({ ...draft, about: event.target.value })} /></span>
                </label>
                <dl className="grid gap-2 sm:grid-cols-2">
                  <ProfileValue label="Email Address" icon={Mail}>{person.email}</ProfileValue>
                  <ProfileValue label="Role" icon={Shield}>{person.role}</ProfileValue>
                  <ProfileValue label="Chapter Head" icon={Compass}>{chapterHead}</ProfileValue>
                </dl>
                {error && <p role="alert" className="sh-field__error">{error}</p>}
              </Modal.Body>
              <Modal.Footer className="border-t border-divider px-5 py-3">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button type="submit" loading={readingAvatar}>Save</Button>
              </Modal.Footer>
            </form>
          ) : (
            <>
              <Modal.Body className="overflow-y-auto px-5 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-body font-semibold text-heading">Profile Details</h3>
                  <Chip tone="outline">Read-only</Chip>
                </div>
                <dl className="grid gap-2 sm:grid-cols-2">
                  <ProfileValue label="Email Address" icon={Mail}>{person.email}</ProfileValue>
                  <ProfileValue label="Role" icon={Shield}>{person.role}</ProfileValue>
                  <ProfileValue label="Chapter Head" icon={Compass}>{chapterHead}</ProfileValue>
                  <ProfileValue label="Birth Date" icon={CalendarDays}>{person.birthDate ? formatEmployeeDate(person.birthDate) : "Not provided"}</ProfileValue>
                  <ProfileValue label="Phone" icon={Phone}>{person.phone || "Not provided"}</ProfileValue>
                  <ProfileValue label="About" icon={AlignLeft} className="sm:col-span-2">{person.about || "Not provided"}</ProfileValue>
                </dl>
              </Modal.Body>
              <Modal.Footer className="border-t border-divider px-5 py-3">
                <Button variant="secondary" onClick={onClose}>Close</Button>
              </Modal.Footer>
            </>
          )}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
