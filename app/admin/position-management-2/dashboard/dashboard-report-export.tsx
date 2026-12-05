import * as React from "react";
import { createPortal } from "react-dom";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { Button } from "../ext";
import { ExportReportDialog } from "./export-report-dialog";
import type { DashboardFilterOptions } from "./use-dashboard-filter-options";
import type { DashboardFilters } from "./use-dashboard-filters";

const jobTypeLabels = {
  all: "All job types",
  full_time: "Full-time",
  internship: "Internship",
} as const;

export function DashboardReportExport({
  actionHost,
  data,
  filters,
  chapters,
  people,
  enabled,
  onScopeChanged,
  onEditFilters,
}: Pick<DashboardFilterOptions, "chapters" | "people"> & {
  actionHost: HTMLSpanElement;
  data: DashboardOverviewResult;
  filters: DashboardFilters;
  enabled: boolean;
  onScopeChanged: () => void;
  onEditFilters: () => void;
}) {
  const [reportData, setReportData] = React.useState<DashboardOverviewResult | null>(null);
  const isOpen = reportData === data && enabled;
  const { start, end, chapterId, positionId, jobType, source, recruiterId } = filters;
  const positions = data.positionBreakDown.map(({ jobId, title }) => ({ id: jobId, title }));

  function close() {
    setReportData(null);
    actionHost.querySelector("button")?.focus();
  }

  function editFilters(scopeChanged: boolean) {
    setReportData(null);
    if (scopeChanged) onScopeChanged();
    onEditFilters();
  }

  return (
    <>
      {createPortal(
        <Button
          variant="secondary"
          icon="download"
          disabled={!enabled}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setReportData(data)}
        >
          Export report
        </Button>,
        actionHost,
      )}
      {isOpen && (
        <ExportReportDialog
          scope={{
            filter: {
              chapterIds: chapterId ? [chapterId] : [],
              positionIds: positionId ? [positionId] : [],
              recruiterIds: recruiterId ? [recruiterId] : [],
              sources: source ? [source] : [],
              jobType,
              dateRange: { start, end },
            },
            expectedPositionIds: positions.map(({ id }) => id),
          }}
          filterLabels={[
            { label: "Date range", value: `${start} – ${end}` },
            { label: "Chapter", value: chapterId ? chapters.find(({ id }) => id === chapterId)?.name ?? chapterId : "All chapters" },
            { label: "Position", value: positionId ? data.positionOptions.find(({ id }) => id === positionId)?.title ?? positionId : "All positions" },
            { label: "Job type", value: jobTypeLabels[jobType] },
            { label: "Source", value: source || "All sources" },
            { label: "Recruiter", value: recruiterId ? people.find(({ id }) => id === recruiterId)?.name ?? recruiterId : "All recruiters" },
          ]}
          positions={positions}
          onClose={close}
          onEditFilters={editFilters}
        />
      )}
    </>
  );
}
