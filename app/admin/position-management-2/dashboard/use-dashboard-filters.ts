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
  const defaultStart = getVNDate(-3);
  const today = getVNDate(0);
  const [start, setStart] = React.useState(defaultStart);
  const [end, setEnd] = React.useState(today);
  const [jobType, setJobType] = React.useState<
    "all" | "full_time" | "internship"
  >("all");
  const [chapterId, setChapterId] = React.useState("");
  const [positionId, setPositionId] = React.useState("");
  const [recruiterId, setRecruiterId] = React.useState("");
  const [source, setSource] = React.useState("");
  const hasActiveFilters =
    start !== defaultStart ||
    end !== today ||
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
