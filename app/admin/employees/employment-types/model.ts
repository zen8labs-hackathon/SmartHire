export const EMPLOYMENT_TYPE_VALUES = ["full_time", "intern"] as const;

export type EmploymentType = (typeof EMPLOYMENT_TYPE_VALUES)[number];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  intern: "Intern",
};
