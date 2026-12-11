"use client";

import { Briefcase, ChevronDown, Ellipsis, Eye, LayoutGrid, List, LoaderCircle, Mail, RotateCcw, Settings, SlidersHorizontal, Trash2, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button as MenuButton, Header as MenuHeader, Menu, MenuItem, MenuSection, MenuTrigger, Popover } from "react-aria-components";

import { PageHeader } from "@/components/admin/shell/page-header";
import { useToast } from "@/components/admin/toast-provider";
import { Button, Chip, ConfirmDialog, EmptyState, ErrorState } from "@/components/ui";

import { EmployeeAvatar, EmployeeProfile } from "./employee-profile";
import {
  CHAPTERS, EMPLOYEES, EMPLOYMENT_TYPES, PREVIEW_VIEWERS, ROLES, SIGN_IN_EXAMPLES,
  formatEmployeeDate, type Employee, type Role,
} from "./mock-employees";

const FILTERS = [
  { key: "chapter", label: "Chapter", all: "All chapters", options: CHAPTERS },
  { key: "employmentType", label: "Employment Type", all: "All types", options: EMPLOYMENT_TYPES },
  { key: "role", label: "Role", all: "All roles", options: ROLES },
] as const;

const NO_FILTERS = { chapter: "", employmentType: "", role: "" };
const MENU_STYLE = "sh-menu__item outline-none data-[focused]:bg-surface-subtle data-[disabled]:cursor-default data-[disabled]:opacity-50";

type Dialog = { mode: "view" | "edit" | "delete"; id: string };
type DirectoryState = "ready" | "empty" | "error" | "loading";

function Popup({ children, button, label, className }: {
  children: ReactNode;
  button: ReactNode;
  label: string;
  className: string;
}) {
  return (
    <MenuTrigger>
      <MenuButton className={className} aria-label={label}>{button}</MenuButton>
      <Popover placement="bottom end" offset={5} className="sh-popover z-[80]">
        <Menu aria-label={label} className="sh-menu outline-none">{children}</Menu>
      </Popover>
    </MenuTrigger>
  );
}

function EmployeeActions({ person, canDelete, onSelect }: {
  person: Employee;
  canDelete: boolean;
  onSelect: (mode: "view" | "delete") => void;
}) {
  return (
    <Popup label={`Actions for ${person.username}`} className="sh-iconbtn sh-iconbtn--sm sh-iconbtn--outline" button={<Ellipsis size={16} aria-hidden />}>
      <MenuItem className={MENU_STYLE} onAction={() => onSelect("view")} textValue="View Profile">
        <Eye size={15} aria-hidden /> View Profile
      </MenuItem>
      {canDelete && (
        <MenuItem className={`${MENU_STYLE} sh-menu__item--danger`} onAction={() => onSelect("delete")} textValue="Delete User">
          <Trash2 size={15} aria-hidden /> Delete User
        </MenuItem>
      )}
    </Popup>
  );
}

export function EmployeesPreview() {
  const [people, setPeople] = useState(EMPLOYEES);
  const [viewerId, setViewerId] = useState(PREVIEW_VIEWERS.HR.id);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [view, setView] = useState<"Table" | "Card">("Table");
  const [directoryState, setDirectoryState] = useState<DirectoryState>("ready");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { success, error } = useToast();

  const viewer = people.find((person) => person.id === viewerId) ?? PREVIEW_VIEWERS.HR;
  const matches = people.filter((person) => FILTERS.every(({ key }) => !filters[key] || filters[key] === person[key]));
  const activePerson = dialog && people.find((person) => person.id === dialog.id);
  const canDelete = (person: Employee) => (viewer.role === "HR" || viewer.role === "Admin") && viewer.id !== person.id;
  const resetFilters = () => setFilters(NO_FILTERS);

  function simulateSignIn(kind: keyof typeof SIGN_IN_EXAMPLES) {
    const person = SIGN_IN_EXAMPLES[kind];
    setPeople((previous) => previous.some(({ id }) => id === person.id) ? previous : [...previous, person]);
    setViewerId(person.id);
    setDirectoryState("ready");
    resetFilters();
    success(`Signed in as ${person.email}`);
  }

  function switchViewer(role: Role) {
    setViewerId(PREVIEW_VIEWERS[role].id);
  }

  function resetPreview() {
    setPeople(EMPLOYEES);
    setViewerId(PREVIEW_VIEWERS.HR.id);
    resetFilters();
    setView("Table");
    setDirectoryState("ready");
  }

  function retry() {
    setDirectoryState("loading");
    window.setTimeout(() => setDirectoryState("ready"), 300);
  }

  function deleteEmployee(person: Employee) {
    if (!canDelete(person) || deleting) return;
    setDeleting(true);
    window.setTimeout(() => {
      setPeople((previous) => previous.filter(({ id }) => id !== person.id));
      setDialog(null);
      setDeleting(false);
      success(`${person.username} was removed from the preview.`);
      document.getElementById("employees-results")?.focus();
    }, 250);
  }

  function actions(person: Employee) {
    return <EmployeeActions person={person} canDelete={canDelete(person)} onSelect={(mode) => setDialog({ mode, id: person.id })} />;
  }

  return (
    <>
      <PageHeader
        title="Employees"
        description="Browse employees by chapter, employment type and role."
        actions={
          <div className="flex flex-wrap gap-2">
            <Popup
              label={`Mock preview · ${viewer.role}`}
              className="sh-btn sh-btn--secondary"
              button={<><SlidersHorizontal size={15} aria-hidden /> Preview as {viewer.role} <ChevronDown size={14} aria-hidden /></>}
            >
              <MenuSection>
                <MenuHeader className="px-2 py-1 text-caption font-semibold text-muted">Preview role</MenuHeader>
                {ROLES.map((role) => (
                  <MenuItem key={role} className={MENU_STYLE} isDisabled={!people.some(({ id }) => id === PREVIEW_VIEWERS[role].id)}
                    onAction={() => switchViewer(role)}>
                    {role}
                  </MenuItem>
                ))}
              </MenuSection>
              <MenuSection className="mt-1 border-t border-divider pt-1">
                <MenuHeader className="px-2 py-1 text-caption font-semibold text-muted">Mock scenarios</MenuHeader>
                <MenuItem className={MENU_STYLE} onAction={() => simulateSignIn("new")}>Simulate new sign-in</MenuItem>
                <MenuItem className={MENU_STYLE} onAction={() => simulateSignIn("invited")}>Simulate invited sign-in</MenuItem>
                <MenuItem className={MENU_STYLE} onAction={() => error("Couldn’t sign in with your company account.")}>Simulate failed sign-in</MenuItem>
                <MenuItem className={MENU_STYLE} onAction={() => setDirectoryState("empty")}>Show empty directory</MenuItem>
                <MenuItem className={MENU_STYLE} onAction={() => setDirectoryState("error")}>Show load error</MenuItem>
                <MenuItem className={MENU_STYLE} onAction={resetPreview}>Reset preview</MenuItem>
              </MenuSection>
            </Popup>
            <Button variant="secondary" icon={Settings} onClick={() => setDialog({ mode: "edit", id: viewer.id })}>Profile Settings</Button>
          </div>
        }
      />

      <section aria-label="Employee directory">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            {FILTERS.map(({ key, label, all, options }) => (
              <div className="sh-field min-w-[130px]" key={key}>
                <label htmlFor={`employees-filter-${key}`} className="sh-field__label">{label}</label>
                <span className="sh-input text-body">
                  <select id={`employees-filter-${key}`} value={filters[key]} onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}>
                    <option value="">{all}</option>
                    {options.map((option) => <option key={option}>{option}</option>)}
                  </select>
                  <ChevronDown size={14} className="pointer-events-none text-muted" aria-hidden />
                </span>
              </div>
            ))}
            <Button variant="ghost" icon={RotateCcw} onClick={resetFilters} disabled={!Object.values(filters).some(Boolean)}>Reset</Button>
          </div>
          <div className="sh-segmented" role="group" aria-label="Employee display">
            {(["Table", "Card"] as const).map((option) => {
              const Icon = option === "Table" ? List : LayoutGrid;
              return (
                <button key={option} type="button" className={`sh-tab ${view === option ? "bg-surface text-foreground ring-1 ring-divider" : ""}`}
                  aria-pressed={view === option} onClick={() => setView(option)}>
                  <Icon size={15} aria-hidden />{option}
                </button>
              );
            })}
          </div>
        </div>

        <div id="employees-results" tabIndex={-1} className="outline-none">
          {directoryState === "ready" && (
            <p className="mb-2 text-caption text-muted" aria-live="polite">
              {matches.length === people.length ? `${people.length} employees` : `${matches.length} of ${people.length} employees`}
            </p>
          )}
          {directoryState === "loading" ? (
            <div className="sh-card flex items-center justify-center gap-2 py-12 text-body text-muted" role="status">
              <LoaderCircle size={16} className="sh-spin" aria-hidden /> Loading employees…
            </div>
          ) : directoryState === "error" ? (
            <div className="sh-card"><ErrorState title="Couldn’t load employees" action={<Button variant="secondary" onClick={retry}>Retry</Button>} /></div>
          ) : directoryState === "empty" || !people.length ? (
            <div className="sh-card"><EmptyState title="No employees yet" icon={Users} description="Employees appear here after their first company sign-in." /></div>
          ) : !matches.length ? (
            <div className="sh-card"><EmptyState title="No employees match your filters" icon={Users}
              action={<Button variant="secondary" onClick={resetFilters}>Reset</Button>} /></div>
          ) : view === "Table" ? (
            <div className="sh-table-wrap">
              <table className="sh-table min-w-[790px]">
                <caption className="sr-only">Employees</caption>
                <thead>
                  <tr>
                    {["User Name", "Email Address", "Role", "Added Date", "Chapter", "Employment Type", "Action"].map((label) => (
                      <th key={label} scope="col" className={label === "Action" ? "w-18" : undefined}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matches.map((person) => (
                    <tr key={person.id}>
                      <td><span className="flex items-center gap-2.5 font-medium"><EmployeeAvatar person={person} size={32} />{person.username}</span></td>
                      <td>{person.email}</td>
                      <td><Chip tone={person.role === "Admin" || person.role === "HR" ? "brand" : "neutral"}>{person.role}</Chip></td>
                      <td><time dateTime={person.addedDate}>{formatEmployeeDate(person.addedDate)}</time></td>
                      <td>{person.chapter ?? <span className="text-muted">None assigned</span>}</td>
                      <td>{person.employmentType ?? <span className="text-muted">Not specified</span>}</td>
                      <td>{actions(person)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,235px),1fr))] gap-3">
              {matches.map((person) => (
                <article className="sh-card relative flex min-w-0 flex-col p-4" key={person.id}>
                  <div className="absolute right-3 top-3">{actions(person)}</div>
                  <div className="flex flex-col items-center py-3 text-center">
                    <EmployeeAvatar person={person} size={56} />
                    <h2 className="mt-2 break-words text-section font-semibold text-heading">{person.username}</h2>
                    <p className="text-caption text-muted">{person.chapter ?? "None assigned"}</p>
                  </div>
                  <div className="mt-1 space-y-2 rounded-lg border border-divider bg-surface-subtle p-3 text-caption">
                    <p className="flex items-center gap-2"><Mail size={14} className="shrink-0 text-muted" aria-hidden /><span className="min-w-0 [overflow-wrap:anywhere]">{person.email}</span></p>
                    <p className="flex items-center gap-2"><Briefcase size={14} className="shrink-0 text-muted" aria-hidden /><span>{person.employmentType ?? "Not specified"}</span></p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {activePerson && dialog.mode !== "delete" && (
        <EmployeeProfile key={`${dialog.mode}-${activePerson.id}`} person={activePerson} onClose={() => setDialog(null)}
          onSave={dialog.mode === "edit" ? (updated) => {
            setPeople((previous) => previous.map((person) => person.id === updated.id ? updated : person));
            setDialog(null);
            success("Profile saved in the preview.");
          } : undefined}
        />
      )}

      {activePerson && dialog.mode === "delete" && canDelete(activePerson) && (
        <ConfirmDialog
          open title="Delete User" confirmLabel="Delete User" destructive loading={deleting}
          consequence={<p>Remove <strong>{activePerson.username}</strong> (<span className="break-all">{activePerson.email}</span>) from this preview?</p>}
          onCancel={() => { if (!deleting) setDialog(null); }}
          onConfirm={() => deleteEmployee(activePerson)}
        />
      )}
    </>
  );
}
