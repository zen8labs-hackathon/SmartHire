export const ROLES = ["Employees", "Recruiter", "HR", "Admin"] as const;
export const EMPLOYMENT_TYPES = ["Full-time", "Intern"] as const;

export type Role = (typeof ROLES)[number];
export type Employee = {
  id: string;
  username: string;
  email: string;
  role: Role;
  addedDate: string;
  chapter?: { id: string; name: string };
  chapterHead?: boolean;
  employmentType?: (typeof EMPLOYMENT_TYPES)[number];
  avatar?: string;
  birthDate?: string;
  about?: string;
  phone?: string;
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

export function formatEmployeeDate(date: string) {
  return dateFormatter.format(new Date(`${date}T00:00:00Z`));
}
