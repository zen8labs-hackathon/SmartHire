"use client";

import { Modal } from "@heroui/react";
import { AlignLeft, CalendarDays, Compass, Mail, Phone, Shield, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { useState, type ReactNode } from "react";

import { Button, Chip } from "@/components/ui";

import { formatEmployeeDate, type Employee } from "./employee-types";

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
};

export function EmployeeProfile({ person, onClose }: ProfileProps) {
  const chapterHead = person.chapterHead && person.chapter ? person.chapter.name : "No chapter head assignments";

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => { if (!open) onClose(); }} className="z-[140] bg-black/55 backdrop-blur-sm">
      <Modal.Container className="z-[140] w-full max-w-[520px]">
        <Modal.Dialog className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-divider bg-surface p-0 shadow-2xl">
          <Modal.Header className="border-b border-divider bg-surface-subtle px-5 py-4">
            <div className="flex items-center gap-3">
              <EmployeeAvatar person={person} size={48} />
              <div className="min-w-0">
                <Modal.Heading className="break-words text-section font-semibold text-heading">
                  {person.username}
                </Modal.Heading>
                <p className="break-all text-caption text-muted">{person.email}</p>
              </div>
            </div>
          </Modal.Header>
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
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
