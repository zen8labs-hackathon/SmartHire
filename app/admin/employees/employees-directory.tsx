"use client";

import {
  Briefcase,
  ChevronDown,
  Ellipsis,
  Eye,
  LayoutGrid,
  List,
  Mail,
  RotateCcw,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Button as MenuButton,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
} from "react-aria-components";
import { useToast } from "@/components/admin/toast-provider";
import { PageHeader } from "@/components/admin/shell/page-header";
import { Button, Chip, EmptyState } from "@/components/ui";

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

type ProfileDetails = Pick<
  Employee,
  "birthDate" | "about" | "phone" | "chapterHead" | "avatar"
>;

export function EmployeesDirectory({ data }: { data: DirectoryData }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [view, setView] = useState<"Table" | "Card">("Table");
  const [profileId, setProfileId] = useState<string>();
  const people = data.employees;
  const matches = people.filter(
    (person) =>
      (!filters.chapter || filters.chapter === person.chapter?.id) &&
      (!filters.employmentType ||
        filters.employmentType === person.employmentType) &&
      (!filters.role || filters.role === person.role),
  );
  const { error } = useToast();
  const [loadedProfile, setLoadedProfile] = useState<{
    id: string;
    details: ProfileDetails;
  }>();

  const selectedPerson = people.find((person) => person.id === profileId);
  const activePerson =
    selectedPerson && loadedProfile?.id === selectedPerson.id
      ? { ...selectedPerson, ...loadedProfile.details }
      : undefined;

  useEffect(() => {
    if (!profileId) return;

    const id = profileId;
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const response = await fetch(`/api/admin/employees/${id}`, {
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("Profile unavailable");

        const details: ProfileDetails = await response.json();
        if (!controller.signal.aborted) {
          setLoadedProfile({ id, details });
        }
      } catch {
        if (!controller.signal.aborted) {
          error("Couldn’t load this profile. Please try again.");
          setProfileId(undefined);
        }
      }
    }

    void loadProfile();
    return () => controller.abort();
  }, [profileId, error]);
  const filterFields = [
    {
      key: "chapter",
      label: "Chapter",
      all: "All chapters",
      options: data.chapters.map(({ id, name }) => ({ value: id, text: name })),
    },
    {
      key: "employmentType",
      label: "Employment Type",
      all: "All types",
      options: EMPLOYMENT_TYPES.map((value) => ({ value, text: value })),
    },
    {
      key: "role",
      label: "Role",
      all: "All roles",
      options: ROLES.map((value) => ({ value, text: value })),
    },
  ] as const;
  const resetFilters = () => setFilters(NO_FILTERS);

  function actions(person: Employee) {
    const label = `Actions for ${person.username}`;
    return (
      <MenuTrigger>
        <MenuButton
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
              onAction={() => {
                setLoadedProfile(undefined);
                setProfileId(person.id);
              }}
              textValue="View Profile"
            >
              <Eye size={15} aria-hidden /> View Profile
            </MenuItem>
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
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            {filterFields.map(({ key, label, all, options }) => (
              <div className="sh-field min-w-[130px]" key={key}>
                <label
                  htmlFor={`employees-filter-${key}`}
                  className="sh-field__label"
                >
                  {label}
                </label>
                <span className="sh-input text-body">
                  <select
                    id={`employees-filter-${key}`}
                    value={filters[key]}
                    onChange={(event) =>
                      setFilters({ ...filters, [key]: event.target.value })
                    }
                  >
                    <option value="">{all}</option>
                    {options.map(({ value, text }) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    className="pointer-events-none text-muted"
                    aria-hidden
                  />
                </span>
              </div>
            ))}
            <Button
              variant="ghost"
              icon={RotateCcw}
              onClick={resetFilters}
              disabled={!Object.values(filters).some(Boolean)}
            >
              Reset
            </Button>
          </div>
          <div
            className="sh-segmented"
            role="group"
            aria-label="Employee display"
          >
            {(["Table", "Card"] as const).map((option) => {
              const Icon = option === "Table" ? List : LayoutGrid;
              return (
                <button
                  key={option}
                  type="button"
                  className={`sh-tab ${view === option ? "bg-surface text-foreground ring-1 ring-divider" : ""}`}
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                >
                  <Icon size={15} aria-hidden />
                  {option}
                </button>
              );
            })}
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
                action={
                  <Button variant="secondary" onClick={resetFilters}>
                    Reset
                  </Button>
                }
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
                          {person.username}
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
                    <h2 className="mt-2 break-words text-section font-semibold text-heading">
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

      {profileId && !activePerson && (
        <p role="status" className="mt-3 text-caption text-muted">
          Loading profile…
        </p>
      )}

      {activePerson && (
        <EmployeeProfile
          key={activePerson.id}
          person={activePerson}
          onClose={() => setProfileId(undefined)}
        />
      )}
    </>
  );
}
