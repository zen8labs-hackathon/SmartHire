import * as React from "react";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { UPLOAD_CV_SOURCES } from "@/lib/candidates/source-constants";
import {
  fetchChapters,
  fetchPeople,
  type ChapterOption,
  type PersonChoice,
} from "../api";
import type { Role } from "../data";

export type DashboardFilterOptions = {
  chapters: ChapterOption[];
  people: PersonChoice[];
  positions: DashboardOverviewResult["positionOptions"];
  sourcesOptions: string[];
};

export function useDashboardFilterOptions(roleKey: Role["key"]) {
  const [chapters, setChapters] = React.useState<ChapterOption[]>([]);
  const [people, setPeople] = React.useState<PersonChoice[]>([]);

  // Load filter dropdown options once
  React.useEffect(() => {
    const ac = new AbortController();
    Promise.all([
      fetchChapters(ac.signal).catch(() => null),
      roleKey !== "rc"
        ? fetchPeople("", ac.signal).catch(() => [])
        : Promise.resolve([]),
    ]).then(([chInfo, ppl]) => {
      if (ac.signal.aborted) return;
      if (chInfo) setChapters(chInfo.chapters);
      setPeople(ppl ?? []);
    });
    return () => ac.abort();
  }, [roleKey]);

  return { chapters, people };
}

export function getDashboardSourceOptions(
  cvSources: DashboardOverviewResult["cvSources"] | undefined,
  source: string,
) {
  return Array.from(
    new Set([
      ...UPLOAD_CV_SOURCES,
      ...(cvSources?.flatMap(({ source }) => (source ? [source] : [])) ?? []),
      ...(source ? [source] : []),
    ]),
  );
}
