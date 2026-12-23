/** Client-safe types and rules for HR employee records (spec 09). */
export const EMPLOYMENT_STATUSES = ["working", "on_leave", "left"] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const STATUS_LABELS: Record<EmploymentStatus, string> = {
  working: "Đang làm",
  on_leave: "Nghỉ phép",
  left: "Đã nghỉ",
};

export type EmployeeRecord = {
  id: string;
  email: string;
  role: "admin" | "hr" | "recruiter" | "none";
  hasSignedIn: boolean;
  displayName: string | null;
  birthDate: string | null;
  birthYear: number | null;
  hometown: string | null;
  phone: string | null;
  about: string | null;
  avatarKey: string | null;
  jobTitle: string | null;
  joinedOn: string | null;
  leftOn: string | null;
  status: EmploymentStatus;
  updatedAt: string;
  chapters: { id: string; name: string; role: "head" | "member" }[];
};

export type EmployeeChange = {
  id: string;
  editor: string | null;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  changedAt: string;
};

export const FIELD_LABELS = {
  avatar: "Ảnh đại diện",
  displayName: "Họ tên",
  birthDate: "Ngày sinh",
  birthYear: "Năm sinh",
  hometown: "Quê quán",
  phone: "Số điện thoại",
  about: "Giới thiệu",
  email: "Email công ty",
  chapters: "Chapter",
  jobTitle: "Chức danh",
  joinedOn: "Ngày vào",
  status: "Trạng thái",
  leftOn: "Ngày nghỉ",
} as const;

/** The 7 fields counted towards profile completeness (ADM-13). */
export function missingProfileFields(r: EmployeeRecord): string[] {
  const checks: [keyof typeof FIELD_LABELS, unknown][] = [
    ["avatar", r.avatarKey],
    ["displayName", r.displayName],
    ["birthDate", r.birthDate],
    ["hometown", r.hometown],
    ["phone", r.phone],
    ["about", r.about],
    ["joinedOn", r.joinedOn],
  ];
  return checks.filter(([, v]) => !v).map(([k]) => FIELD_LABELS[k]);
}

export const profilePercent = (r: EmployeeRecord) =>
  Math.round(((7 - missingProfileFields(r).length) / 7) * 100);

/** Case- and diacritic-insensitive form, so "nguyen" matches "Nguyễn". */
export const foldText = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
