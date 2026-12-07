import { parseDate } from "@internationalized/date";
import { useId, useMemo } from "react";
import { DateRangePickerContext } from "react-aria-components/DateRangePicker";
import { DateRangeCalendarField } from "@/components/admin/shell/date-range-calendar-field";
import type { Role } from "../data";
import { Button, Select } from "../ext";
import type { DashboardFilterOptions } from "./use-dashboard-filter-options";
import type { useDashboardFilters } from "./use-dashboard-filters";

export function DashboardFilterBar({
  filters,
  options,
  user,
}: {
  filters: ReturnType<typeof useDashboardFilters>;
  options: DashboardFilterOptions;
  user: Role;
}) {
  const { start, end, jobType, chapterId, positionId, recruiterId, source } = filters.values;
  const {
    today, dateErrors, hasActiveFilters, resetFilters, setDateRange, setJobType,
    setChapterId, setPositionId, setRecruiterId, setSource,
  } = filters;
  const { chapters, people, positions, sourcesOptions } = options;
  const dateErrorId = useId();
  const startError = dateErrors?.start?.[0];
  const endError = dateErrors?.end?.[0];
  const dateError = startError ?? endError;
  const dateRange = useMemo(
    () => ({ start: parseDate(start), end: parseDate(end) }),
    [start, end],
  );
  const maxDate = useMemo(() => parseDate(today), [today]);

  return (
    <div className="db-filters">
      <div className="db-fgroup" data-dashboard-date-range>
        <span className="db-fgroup__label">Date range</span>
        <DateRangePickerContext.Provider
          value={{
            maxValue: maxDate,
            validationBehavior: "aria",
            "aria-describedby": dateError ? dateErrorId : undefined,
          }}
        >
          <DateRangeCalendarField
            ariaLabel="Date range"
            className="w-[17.5rem] max-w-full"
            dateFieldClassName="h-[30px] rounded-lg text-xs"
            value={dateRange}
            allowClear={false}
            isInvalid={dateError ? true : undefined}
            onChange={(range) => {
              if (!range) return;
              setDateRange({ start: range.start.toString(), end: range.end.toString() });
            }}
          />
        </DateRangePickerContext.Provider>
      </div>

      {user.key !== "rc" && (
        <div className="db-fgroup">
          <span className="db-fgroup__label">Recruiter</span>
          <Select
            size="sm"
            aria-label="Recruiter"
            value={recruiterId}
            onChange={(e) => setRecruiterId(e.target.value)}
            options={[
              { value: "", label: "All Recruiters" },
              ...people.map((p) => ({ value: p.id, label: p.name })),
            ]}
            style={{ width: 165 }}
          />
        </div>
      )}

      {user.allJobs && (
        <div className="db-fgroup">
          <span className="db-fgroup__label">Chapter</span>
          <Select
            size="sm"
            aria-label="Chapter"
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
            options={[
              { value: "", label: "All Chapters" },
              ...chapters.map((c) => ({ value: c.id, label: c.name })),
            ]}
            style={{ width: 160 }}
          />
        </div>
      )}

      <div className="db-fgroup">
        <span className="db-fgroup__label">Position</span>
        <Select
          size="sm"
          aria-label="Position"
          value={positionId}
          onChange={(e) => setPositionId(e.target.value)}
          options={[
            { value: "", label: "All Positions" },
            ...positions.map((p) => ({ value: p.id, label: p.title })),
          ]}
          style={{ width: 190 }}
        />
      </div>

      <div className="db-fgroup">
        <span className="db-fgroup__label">Job type</span>
        <Select
          size="sm"
          aria-label="Job type"
          value={jobType}
          onChange={(e) =>
            setJobType(e.target.value as "all" | "full_time" | "internship")
          }
          options={[
            { value: "all", label: "All Job Types" },
            { value: "full_time", label: "Full-time" },
            { value: "internship", label: "Internship" },
          ]}
          style={{ width: 145 }}
        />
      </div>

      <div className="db-fgroup">
        <span className="db-fgroup__label">Source</span>
        <Select
          size="sm"
          aria-label="Source"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          options={[
            { value: "", label: "All Sources" },
            ...sourcesOptions.map((s) => ({ value: s, label: s })),
          ]}
          style={{ width: 140 }}
        />
      </div>

      {hasActiveFilters && (
        <Button
          size="sm"
          variant="ghost"
          icon="rotate-ccw"
          onClick={resetFilters}
        >
          Reset
        </Button>
      )}
      <div className="db-date-errors" role="status">
        {dateError && <span id={dateErrorId}>{dateError}</span>}
      </div>
    </div>
  );
}
