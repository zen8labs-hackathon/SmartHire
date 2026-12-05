import { MATCH_BANDS_ORDER } from "./match-band-metrics";
import {
  DASHBOARD_PIPELINE_STAGES,
  interviewPipelineDetails,
  offerPipelineDetails,
} from "./pipeline-details";
import type { DashboardOverviewResult } from "./types";

export function emptyFilteredResult(
  positionOptions: DashboardOverviewResult["positionOptions"],
  positionStatusCounts: DashboardOverviewResult["positionStatusCounts"],
  candidatesOverTime: DashboardOverviewResult["candidatesOverTime"],
): DashboardOverviewResult {
  return {
    positionOptions,
    positionStatusCounts,
    kpis: {
      headcount: 0,
      openPosition: 0,
      totalCandidates: 0,
      hired: 0,
      onboarded: 0,
    },
    completion: { hired: 0, target: 0, percentage: 0, missing: 0 },
    pipeline: DASHBOARD_PIPELINE_STAGES.map((stage) => ({
      ...stage,
      count: 0,
      details:
        stage.stageType === "schedule"
          ? interviewPipelineDetails()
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
    candidatesOverTime,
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
