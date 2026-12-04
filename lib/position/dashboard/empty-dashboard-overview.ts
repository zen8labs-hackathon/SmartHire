import { MATCH_BANDS_ORDER } from "./match-band-metrics";
import { DASHBOARD_PIPELINE_STAGES, offerPipelineDetails } from "./pipeline-details";
import type { DashboardOverviewResult, FixedDashboardOverview } from "./types";

export function emptyFilteredResult(
  overview: FixedDashboardOverview,
): DashboardOverviewResult {
  return {
    ...overview,
    kpis: { ...overview.kpis, totalCandidates: 0 },
    pipeline: DASHBOARD_PIPELINE_STAGES.map((stage) => ({
      ...stage,
      count: 0,
      details:
        stage.stageType === "schedule"
          ? [{ label: "Completed Interviews", count: 0, unit: "interviews" }]
          : stage.stageType === "probation"
            ? [
                {
                  label: "In progress",
                  count: 0,
                  unit: "applications" as const,
                },
                { label: "Passed", count: 0, unit: "applications" as const },
              ]
            : stage.stageType === "offer"
              ? offerPipelineDetails()
              : [],
    })),
    pipelineSummary: {
      inProgress: 0,
      unresolved: 0,
      rejected: 0,
      hireRate: 0,
    },
    candidatesOverTime: [],
    candidatesByJobType: {
      fullTime: 0,
      internship: 0,
    },
    totalCv: 0,
    cvSources: [],
    matchBands: MATCH_BANDS_ORDER.map((band) => ({ band, count: 0 })),
    scoringCounts: { scoring: 0, failed: 0 },
    positionBreakDown: [],
  };
}
