export type EmployeeListQuery = {
  q: string;
  tab: "working" | "left" | "all";
  chapter: string;
  hometown: string;
  intro: "any" | "written" | "missing";
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

const text = (params: Params, key: string) => {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

export function parseEmployeeListQuery(params: Params): EmployeeListQuery {
  const tab = text(params, "tab");
  const intro = text(params, "intro");
  const page = Number(text(params, "page"));
  return {
    q: text(params, "q"),
    tab: tab === "working" || tab === "left" ? tab : "all",
    chapter: text(params, "chapter"),
    hometown: text(params, "hometown"),
    intro: intro === "written" || intro === "missing" ? intro : "any",
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** Query string without default values; empty when nothing is filtered. */
export function employeeListSearch(query: EmployeeListQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.tab !== "all") params.set("tab", query.tab);
  if (query.chapter) params.set("chapter", query.chapter);
  if (query.hometown) params.set("hometown", query.hometown);
  if (query.intro !== "any") params.set("intro", query.intro);
  if (query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `?${search}` : "";
}
