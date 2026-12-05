import * as React from "react";
import { DateRangeSchema, getVNDate } from "@/lib/position/dashboard-filter-schema";

const DATE_RANGE_SETTLE_MS = 500;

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
  const [settledDates, setSettledDates] = React.useState({ start: defaultStart, end: today });
  const [jobType, setJobType] = React.useState<
    "all" | "full_time" | "internship"
  >("all");
  const [chapterId, setChapterId] = React.useState("");
  const [positionId, setPositionId] = React.useState("");
  const [recruiterId, setRecruiterId] = React.useState("");
  const [source, setSource] = React.useState("");
  const parsedDates = DateRangeSchema.safeParse({ start, end });
  const dateErrors = parsedDates.success ? null : parsedDates.error.flatten().fieldErrors;
  const validDates = parsedDates.success;
  const isDateRangeReady = validDates && start === settledDates.start && end === settledDates.end;

  React.useEffect(() => {
    if (!validDates || isDateRangeReady) return;
    const timer = setTimeout(() => setSettledDates({ start, end }), DATE_RANGE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [start, end, validDates, isDateRangeReady]);

  const hasActiveFilters =
    start !== defaultStart ||
    end !== today ||
    jobType !== "all" ||
    chapterId !== "" ||
    positionId !== "" ||
    recruiterId !== "" ||
    source !== "";

  const resetFilters = () => {
    setStart(defaultStart);
    setEnd(today);
    setSettledDates({ start: defaultStart, end: today });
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
    dateErrors,
    isDateRangeReady,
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
