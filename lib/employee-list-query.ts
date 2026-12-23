export type EmployeeSortKey = "name" | "joined" | "percent";

export type EmployeeListQuery = {
  q: string;
  status: string;
  chapter: string;
  incomplete: boolean;
  sort: EmployeeSortKey;
  asc: boolean;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

const text = (params: Params, key: string) => {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

export function parseEmployeeListQuery(params: Params): EmployeeListQuery {
  const sort = text(params, "sort");
  const page = Number(text(params, "page"));
  return {
    q: text(params, "q"),
    status: text(params, "status") || "active",
    chapter: text(params, "chapter"),
    incomplete: text(params, "incomplete") === "1",
    sort: sort === "joined" || sort === "percent" ? sort : "name",
    asc: text(params, "asc") !== "0",
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** Query string without default values; empty when nothing is filtered. */
export function employeeListSearch(query: EmployeeListQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status !== "active") params.set("status", query.status);
  if (query.chapter) params.set("chapter", query.chapter);
  if (query.incomplete) params.set("incomplete", "1");
  if (query.sort !== "name") params.set("sort", query.sort);
  if (!query.asc) params.set("asc", "0");
  if (query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `?${search}` : "";
}
