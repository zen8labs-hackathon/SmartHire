"use client";

import { Modal } from "@heroui/react";
import {
  Briefcase,
  Ellipsis,
  Eye,
  Mail,
  Presentation,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Button as MenuButton,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
} from "react-aria-components";
import { deleteEmployee } from "@/app/admin/actions";
import { useToast } from "@/components/admin/toast-provider";
import { PageHeader } from "@/components/admin/shell/page-header";
import { Button, Chip, EmptyState } from "@/components/ui";
import { employeeSlidesUrl } from "@/lib/employee-details";

import { Select, Tabs } from "../position-management-2/ext";
import { EmployeeAvatar, EmployeeProfile } from "./employee-profile";
import {
  EMPLOYMENT_TYPES,
  ROLES,
  formatEmployeeDate,
  type Employee,
} from "./employee-types";

const NO_FILTERS = { chapter: "", employmentType: "", role: "" };

type DirectoryData = {
  employees: readonly Employee[];
  chapters: readonly { id: string; name: string }[];
};

export function EmployeesDirectory({
  data,
  hasLocalSlides = false,
  canManageEmployees,
  currentUserId,
}: {
  data: DirectoryData;
  hasLocalSlides?: boolean;
  canManageEmployees: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [view, setView] = useState<"Table" | "Card">("Table");
  const [profileId, setProfileId] = useState<string>();
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);
  const people = data.employees;
  const matches = people.filter(
    (person) =>
      (!filters.chapter || filters.chapter === person.chapter?.id) &&
      (!filters.employmentType ||
        filters.employmentType === person.employmentType) &&
      (!filters.role || filters.role === person.role),
  );
  const { error, success } = useToast();
  const filterFields = [
    {
      key: "chapter",
      label: "Chapter",
      all: "All chapters",
      options: data.chapters.map(({ id, name }) => ({ value: id, label: name })),
    },
    {
      key: "employmentType",
      label: "Employment Type",
      all: "All types",
      options: EMPLOYMENT_TYPES.map((value) => ({ value, label: value })),
    },
    {
      key: "role",
      label: "Role",
      all: "All roles",
      options: ROLES.map((value) => ({ value, label: value })),
    },
  ] as const;
  const hasFilters = Object.values(filters).some(Boolean);
  const resetFilters = () => setFilters(NO_FILTERS);

  async function handleDeleteConfirm() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    try {
      const result = await deleteEmployee(deleteTarget.id);

      if (result.status === "deleted") {
        setDeleteTarget(null);
        success(result.message);
        return;
      }

      error(result.message);
      if (result.status === "not_found") {
        setDeleteTarget(null);
        router.refresh();
      }
    } catch {
      error("Could not delete this user. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  function actions(person: Employee) {
    const label = `Actions for ${person.username}`;
    return (
      <MenuTrigger>
        <MenuButton
          id={`employee-actions-${person.id}`}
          className="sh-iconbtn sh-iconbtn--sm sh-iconbtn--outline"
          aria-label={label}
        >
          <Ellipsis size={16} aria-hidden />
        </MenuButton>
        <Popover
          placement="bottom end"
          offset={5}
          className="sh-popover z-[80]"
        >
          <Menu aria-label={label} className="sh-menu outline-none">
            <MenuItem
              className="sh-menu__item outline-none data-[focused]:bg-surface-subtle"
              onAction={() => setProfileId(person.id)}
              textValue="View Profile"
            >
              <Eye size={15} aria-hidden /> View Profile
            </MenuItem>
            {canManageEmployees &&
              person.id !== currentUserId &&
              person.role !== "Admin" && (
                <MenuItem
                  className="sh-menu__item text-danger outline-none data-[focused]:bg-surface-subtle"
                  onAction={() => setDeleteTarget(person)}
                  textValue="Delete User"
                >
                  <Trash2 size={15} aria-hidden /> Delete User
                </MenuItem>
              )}
          </Menu>
        </Popover>
      </MenuTrigger>
    );
  }

  return (
    <>
      <PageHeader
        title="Employees"
        description="Browse employees by chapter, employment type and role."
      />

      <section aria-label="Employee directory">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {filterFields.map(({ key, label, all, options }) => (
            <Select
              key={key}
              size="sm"
              aria-label={label}
              value={filters[key]}
              onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}
              options={[{ value: "", label: all }, ...options]}
              style={{ width: key === "chapter" ? 180 : 150, maxWidth: "100%" }}
            />
          ))}
          <Button
            variant="ghost"
            size="sm"
            icon={RotateCcw}
            onClick={resetFilters}
            disabled={!hasFilters}
          >
            Reset
          </Button>
          <div className="ml-auto flex flex-wrap items-center gap-2" role="group" aria-label="Employee display">
            <Tabs
              variant="segmented"
              value={view}
              onChange={(next) => setView(next === "Card" ? "Card" : "Table")}
              tabs={["Table", "Card"]}
            />
            <Button
              size="sm"
              variant="secondary"
              icon={Presentation}
              disabled={!matches.length && (hasFilters || !hasLocalSlides)}
              onClick={() => window.open(employeeSlidesUrl(filters), "_blank", "noopener,noreferrer")}
            >
              Employee Details
            </Button>
          </div>
        </div>

        <div aria-live="polite">
          <p className="mb-2 text-caption text-muted">
            {matches.length === people.length
              ? `${people.length} employees`
              : `${matches.length} of ${people.length} employees`}
          </p>
          {!people.length ? (
            <div className="sh-card">
              <EmptyState
                title="No employees yet"
                icon={Users}
                description="Employees appear here after their first company sign-in."
              />
            </div>
          ) : !matches.length ? (
            <div className="sh-card">
              <EmptyState
                title="No employees match your filters"
                icon={Users}
              />
            </div>
          ) : view === "Table" ? (
            <div className="sh-table-wrap">
              <table className="sh-table min-w-[790px]">
                <caption className="sr-only">Employees</caption>
                <thead>
                  <tr>
                    {[
                      "User Name",
                      "Email Address",
                      "Role",
                      "Added Date",
                      "Chapter",
                      "Employment Type",
                      "Action",
                    ].map((label) => (
                      <th
                        key={label}
                        scope="col"
                        className={label === "Action" ? "w-18" : undefined}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matches.map((person) => (
                    <tr key={person.id}>
                      <td>
                        <span className="flex items-center gap-2.5 font-medium">
                          <EmployeeAvatar person={person} size={32} />
                          <span className="max-w-64 truncate" title={person.username}>{person.username}</span>
                        </span>
                      </td>
                      <td>{person.email}</td>
                      <td>
                        <Chip
                          tone={
                            person.role === "Admin" || person.role === "HR"
                              ? "brand"
                              : "neutral"
                          }
                        >
                          {person.role}
                        </Chip>
                      </td>
                      <td>
                        <time dateTime={person.addedDate}>
                          {formatEmployeeDate(person.addedDate)}
                        </time>
                      </td>
                      <td>
                        {person.chapter?.name ?? (
                          <span className="text-muted">None assigned</span>
                        )}
                      </td>
                      <td>
                        {person.employmentType ?? (
                          <span className="text-muted">Not specified</span>
                        )}
                      </td>
                      <td>{actions(person)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,235px),1fr))] gap-3">
              {matches.map((person) => (
                <article
                  className="sh-card relative flex min-w-0 flex-col p-4"
                  key={person.id}
                >
                  <div className="absolute right-3 top-3">
                    {actions(person)}
                  </div>
                  <div className="flex flex-col items-center py-3 text-center">
                    <EmployeeAvatar person={person} size={56} />
                    <h2 className="mt-2 line-clamp-2 max-w-full break-all text-section font-semibold text-heading">
                      {person.username}
                    </h2>
                    <p className="text-caption text-muted">
                      {person.chapter?.name ?? "None assigned"}
                    </p>
                  </div>
                  <div className="mt-1 space-y-2 rounded-lg border border-divider bg-surface-subtle p-3 text-caption">
                    <p className="flex items-center gap-2">
                      <Mail
                        size={14}
                        className="shrink-0 text-muted"
                        aria-hidden
                      />
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {person.email}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Briefcase
                        size={14}
                        className="shrink-0 text-muted"
                        aria-hidden
                      />
                      <span>{person.employmentType ?? "Not specified"}</span>
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {profileId && (
        <EmployeeProfile
          key={profileId}
          person={people.find((person) => person.id === profileId)}
          canManageEmployees={canManageEmployees}
          onClose={() => {
            setProfileId(undefined);
            requestAnimationFrame(() => document.getElementById(`employee-actions-${profileId}`)?.focus());
          }}
        />
      )}

      {deleteTarget && (
        <Modal.Backdrop
          isOpen
          isDismissable={!deleting}
          isKeyboardDismissDisabled={deleting}
          onOpenChange={(open) => {
            if (!open && !deleting) setDeleteTarget(null);
          }}
          className="z-[140] bg-black/55 backdrop-blur-sm"
        >
          <Modal.Container className="z-[140] w-full max-w-sm">
            <Modal.Dialog className="rounded-2xl border border-divider bg-surface p-0 shadow-2xl">
              <Modal.Header className="border-b border-divider px-5 py-4">
                <Modal.Heading className="font-semibold">Delete User</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="space-y-2 px-5 py-4 text-body">
                <p>
                  Remove <strong className="break-all">{deleteTarget.username}</strong>{" "}
                  (<strong className="break-all">{deleteTarget.email}</strong>) from SmartHire?
                </p>
                <p className="text-caption text-muted">
                  This removes their account from Employees. Signing in again with
                  their company account may create a new SmartHire account.
                </p>
              </Modal.Body>
              <Modal.Footer className="border-t border-divider px-5 py-4">
                <Button
                  variant="secondary"
                  autoFocus
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <Button variant="danger" loading={deleting} onClick={handleDeleteConfirm}>
                  Delete User
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      )}
    </>
  );
}
