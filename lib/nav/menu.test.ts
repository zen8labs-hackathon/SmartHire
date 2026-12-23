import { describe, expect, it } from "vitest";
import { buildMenu, isNavActive, scopeLabel } from "./menu";

const ids = (v: Parameters<typeof buildMenu>[0]) =>
  buildMenu(v).flatMap((g) => g.items.map((i) => `${g.id}:${i.id}`));

describe("buildMenu", () => {
  it("HR sees work + setup", () => {
    expect(ids({ isHr: true, isChapterHead: false })).toMatchInlineSnapshot(`
      [
        "work:dashboard",
        "work:stats",
        "work:positions",
        "work:candidates",
        "work:pipelines",
        "work2:positions2",
        "work2:calendar2",
        "work2:pipelines2",
        "work2:candidates2",
        "people:employeeRecords",
        "people:meetTeam",
        "setup:users",
        "setup:chapters",
        "setup:templates",
      ]
    `);
  });
  it("chapter head sees Meet the team under People", () => {
    expect(ids({ isHr: false, isChapterHead: true })).toMatchInlineSnapshot(`
      [
        "work:dashboard",
        "work:positions",
        "work2:positions2",
        "work2:calendar2",
        "people:meetTeam",
      ]
    `);
  });
  it("recruiter sees Meet the team under People", () => {
    expect(ids({ isHr: false, isChapterHead: false })).toMatchInlineSnapshot(`
      [
        "work:dashboard",
        "work:positions",
        "work2:positions2",
        "work2:calendar2",
        "people:meetTeam",
      ]
    `);
  });
  it("never renders unbuilt routes", () => {
    const all = buildMenu({ isHr: true, isChapterHead: true }).flatMap((g) => g.items);
    expect(all.every((i) => i.ready)).toBe(true);
  });
});

describe("isNavActive / scopeLabel", () => {
  it("matches exact for roots, prefix for sections", () => {
    expect(isNavActive("/admin", "/admin/jd")).toBe(false);
    expect(isNavActive("/admin/jd", "/admin/jd/123")).toBe(true);
  });
  it("derives scope", () => {
    expect(scopeLabel({ isHr: true, isChapterHead: false }, [])).toBe("All chapters");
    expect(scopeLabel({ isHr: false, isChapterHead: true }, ["Backend"])).toBe("Backend");
    expect(scopeLabel({ isHr: false, isChapterHead: false }, [])).toBe("Shared with you");
  });
});

import { describe as d2, it as i2, expect as e2 } from "vitest";
d2("keyboard navigation order", () => {
  i2("menu items are a flat, ordered tab sequence of real links", () => {
    const hrefs = buildMenu({ isHr: true, isChapterHead: false }).flatMap((g) => g.items.map((i) => i.href));
    e2(new Set(hrefs).size).toBe(hrefs.length);
    e2(hrefs[0]).toBe("/dashboard");
  });
});
