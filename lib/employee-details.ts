export type SlideFilters = { chapter: string; employmentType: string; role: string };
export type EmployeeSlideLink = { id: string; username: string; avatar?: string; href: string };
export type SlidePosition = { index: number; count: number; previous?: string; next?: string };

export function employeeSlidesUrl(filters: SlideFilters, id?: string) {
  const params = new URLSearchParams();
  for (const key of ["chapter", "employmentType", "role"] as const) {
    if (filters[key]) params.set(key, filters[key]);
  }
  if (id) params.set("id", id);
  return "/employees/details" + (params.size ? "?" + params.toString() : "");
}

export type EmployeeFields = {
  birthDate: string;
  phone: string;
  about: string;
};

export type EmployeeDetails = {
  id: string;
  username: string;
  email: string;
  fields: EmployeeFields;
  avatar?: string;
};
