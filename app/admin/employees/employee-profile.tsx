"use client";

import { Modal } from "@heroui/react";
import { AlignLeft, Briefcase, CalendarDays, Compass, Mail, Phone, Shield, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

import { Banner, Button, Chip } from "@/components/ui";

import { formatEmployeeDate, type Employee } from "./employee-types";
import { isEmptyProfile, requestProfile, type ProfileResult } from "./profile-request";
import { EmploymentTypeForm } from "./employment-types/employment-type-form";

export function EmployeeAvatar({
  person,
  size = 36,
}: {
  person: Pick<Employee, "avatar" | "username">;
  size?: number;
}) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const initials = person.username.trim().split(/[\s._-]+/).filter(Boolean).slice(0, 2)
    .map(word => Array.from(word)[0]).join("").toUpperCase() || Array.from(person.username)[0];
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
  person: Employee | undefined;
  canManageEmployees: boolean;
  onClose: () => void;
};

export function EmployeeProfile({ person: selected, canManageEmployees, onClose }: ProfileProps) {
  const [result, setResult] = useState<ProfileResult>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const id = selected?.id;

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void requestProfile(id, controller.signal).then((response) => {
      if (!controller.signal.aborted) setResult(response);
    });
    return () => controller.abort();
  }, [id, attempt]);

  function retry() {
    setResult({ status: "loading" });
    setAttempt((value) => value + 1);
  }

  const person = selected && result.status === "ready"
    ? { ...selected, ...result.details, avatar: result.details.avatar }
    : undefined;

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => { if (!open) onClose(); }} className="z-[140] bg-black/55 backdrop-blur-sm">
      <Modal.Container className="z-[140] w-full max-w-[520px]">
        <Modal.Dialog className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-divider bg-surface p-0 shadow-2xl">
          <Modal.Header className="border-b border-divider bg-surface-subtle px-5 py-4">
            {person ? (
              <div className="flex items-center gap-3">
                <EmployeeAvatar person={person} size={48} />
                <div className="min-w-0">
                  <Modal.Heading className="line-clamp-2 break-all text-section font-semibold text-heading">
                    {person.username}
                  </Modal.Heading>
                  <p className="break-all text-caption text-muted">{person.email}</p>
                </div>
              </div>
            ) : <Modal.Heading>View Profile</Modal.Heading>}
          </Modal.Header>
          <Modal.Body className="overflow-y-auto px-5 py-4">
            {!selected || result.status === "unavailable" ? (
              <Banner tone="warning">This profile is no longer available</Banner>
            ) : result.status === "error" ? (
              <Banner tone="danger">Couldn’t load this profile. Please try again.</Banner>
            ) : person && result.status === "ready" ? (
              <>
                {isEmptyProfile(result.details) && (
                  <Banner className="mb-3">This employee hasn’t added any profile details yet.</Banner>
                )}
                <ProfileDetails person={person} canManageEmployees={canManageEmployees} />
              </>
            ) : (
              <p role="status" className="text-body text-muted">Loading profile…</p>
            )}
          </Modal.Body>
          <Modal.Footer className="border-t border-divider px-5 py-3">
            <Button variant="secondary" onClick={onClose}>Close</Button>
            {selected && result.status === "error" && (
              <Button onClick={retry}>Retry</Button>
            )}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function ProfileDetails({ person, canManageEmployees }: { person: Employee; canManageEmployees: boolean }) {
  const chapterHead = person.chapterHead && person.chapter ? person.chapter.name : "No chapter head assignments";

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-body font-semibold text-heading">Profile Details</h3>
        {!canManageEmployees && <Chip tone="outline">Read-only</Chip>}
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">
        <ProfileValue label="Email Address" icon={Mail}>{person.email}</ProfileValue>
        <ProfileValue label="Role" icon={Shield}>{person.role}</ProfileValue>
        <ProfileValue label="Chapter Head" icon={Compass}>{chapterHead}</ProfileValue>
        <ProfileValue label="Birth Date" icon={CalendarDays}>{person.birthDate ? formatEmployeeDate(person.birthDate) : "Not provided"}</ProfileValue>
        <ProfileValue label="Phone" icon={Phone}>{person.phone?.trim() || "Not provided"}</ProfileValue>
        <ProfileValue label="Employment Type" icon={Briefcase} className="sm:col-span-2">
          {canManageEmployees ? (
            <EmploymentTypeForm
              employeeId={person.id}
              username={person.username}
              employmentType={person.employmentType}
            />
          ) : person.employmentType ?? "Not specified"}
        </ProfileValue>
        <ProfileValue label="About" icon={AlignLeft} className="sm:col-span-2">{person.about?.trim() ? person.about : "Not provided"}</ProfileValue>
      </dl>
    </>
  );
}
