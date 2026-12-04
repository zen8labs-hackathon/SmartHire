import * as React from "react";
import { getVNDate } from "@/lib/position/dashboard-filter-schema";

export type DashboardFilters = {
  start: string;
  end: string;
  jobType: "all" | "full_time" | "internship";
  chapterId: string;
  positionId: string;
  recruiterId: string;
  source: string;
};

export function useDashboardFilters() {
  const [start, setStart] = React.useState(() => getVNDate(-3));
  const [end, setEnd] = React.useState(() => getVNDate(0));
  const [jobType, setJobType] = React.useState<
    "all" | "full_time" | "internship"
  >("all");
  const [chapterId, setChapterId] = React.useState("");
  const [positionId, setPositionId] = React.useState("");
  const [recruiterId, setRecruiterId] = React.useState("");
  const [source, setSource] = React.useState("");
  const today = React.useMemo(() => getVNDate(0), []);

  const hasActiveFilters =
    jobType !== "all" ||
    chapterId !== "" ||
    positionId !== "" ||
    recruiterId !== "" ||
    source !== "";

  const resetFilters = () => {
    setStart(getVNDate(-3));
    setEnd(getVNDate(0));
    setJobType("all");
    setChapterId("");
    setPositionId("");
    setRecruiterId("");
    setSource("");
  };

  const values: DashboardFilters = {
    start, end, jobType, chapterId, positionId, recruiterId, source,
  };

  return {
    values,
    today,
    hasActiveFilters,
    resetFilters,
    setStart,
    setEnd,
    setJobType,
    setChapterId,
    setPositionId,
    setRecruiterId,
    setSource,
  };
}
