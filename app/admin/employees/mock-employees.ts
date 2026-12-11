export const ROLES = ["Employees", "Recruiter", "HR", "Admin"] as const;
export const EMPLOYMENT_TYPES = ["Full-time", "Intern"] as const;
export const CHAPTERS = ["Backend", "Design", "Frontend", "People", "Platform", "QA"] as const;

export type Role = (typeof ROLES)[number];
export type Employee = {
  id: string;
  username: string;
  email: string;
  role: Role;
  addedDate: string;
  chapter?: (typeof CHAPTERS)[number];
  chapterHead?: boolean;
  employmentType?: (typeof EMPLOYMENT_TYPES)[number];
  avatar?: string;
  birthDate?: string;
  about?: string;
  phone?: string;
};

type EmployeeFixture = Omit<Employee, "email">;

function employee(fixture: EmployeeFixture): Employee {
  return { ...fixture, email: `${fixture.id}@smart-hire.example` };
}

export const EMPLOYEES = [
  employee({
    id: "linh.nguyen", username: "Linh Nguyen", role: "HR", addedDate: "2025-02-17",
    chapter: "People", chapterHead: true, employmentType: "Full-time",
    about: "I look after hiring and onboarding across our teams.", birthDate: "1994-05-12", phone: "+84 90 123 4567",
  }),
  employee({
    id: "an.tran", username: "An Tran", role: "Recruiter", addedDate: "2025-04-03",
    chapter: "Backend", chapterHead: true, employmentType: "Full-time",
    about: "Engineering recruiter for the Backend chapter.",
  }),
  employee({
    id: "binh.le", username: "Binh Le", role: "Employees", addedDate: "2026-11-18",
    chapter: "Backend", employmentType: "Intern", about: "Learning how to build and maintain internal tools.",
    phone: "090 234 5678",
  }),
  employee({
    id: "chi.pham", username: "Chi Pham", role: "Employees", addedDate: "2026-10-06",
    chapter: "Design", employmentType: "Intern", about: "Product design intern.",
  }),
  employee({
    id: "minh.vo", username: "Minh Vo", role: "Admin", addedDate: "2024-08-29",
    chapter: "Platform", chapterHead: true, employmentType: "Full-time",
  }),
  employee({
    id: "ha.bui", username: "Ha Bui", role: "Employees", addedDate: "2025-09-15",
    chapter: "Frontend", employmentType: "Full-time", about: "Working on accessibility and the design system.",
  }),
  employee({
    id: "khanh.do", username: "Khanh Do", role: "Recruiter", addedDate: "2026-02-09",
    chapter: "People", employmentType: "Full-time",
  }),
  employee({
    id: "mai.truong", username: "Mai Truong", role: "Employees", addedDate: "2026-11-30",
    chapter: "QA", employmentType: "Intern",
  }),
  employee({
    id: "phuc.ho", username: "Phuc Ho", role: "Employees", addedDate: "2026-12-09",
  }),
];

export const PREVIEW_VIEWERS: Record<Role, Employee> = {
  Employees: EMPLOYEES[2],
  Recruiter: EMPLOYEES[1],
  HR: EMPLOYEES[0],
  Admin: EMPLOYEES[4],
};

export const SIGN_IN_EXAMPLES = {
  new: employee({ id: "vy.ngo", username: "vy.ngo", role: "Employees", addedDate: "2026-12-11" }),
  invited: employee({
    id: "duy.nguyen", username: "Duy Nguyen", role: "Recruiter", addedDate: "2026-12-08",
    chapter: "People", employmentType: "Full-time",
  }),
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

export function formatEmployeeDate(date: string) {
  return dateFormatter.format(new Date(`${date}T00:00:00Z`));
}
