import type { InterviewCounts } from "./interview-metrics";
import type { OfferCounts } from "./offer-metrics";
import type { getPipelineStageCounts } from "./pipeline-stage-counts";
import type { DashboardOverviewResult } from "./types";

export const DASHBOARD_PIPELINE_STAGES = [
  { stage: "None", stageType: "none" },
  { stage: "Allow Schedule", stageType: "schedule" },
  { stage: "Probation", stageType: "probation" },
  { stage: "Offer", stageType: "offer" },
];

export function interviewPipelineDetails(
  counts: InterviewCounts = { total: 0, completed: 0 },
): DashboardOverviewResult["pipeline"][number]["details"] {
  return [
    {
      metric: "totalInterviews",
      label: "Total interviews",
      count: counts.total,
      unit: "interviews",
    },
    {
      metric: "completedInterviews",
      label: "Completed interviews",
      count: counts.completed,
      unit: "interviews",
    },
  ];
}

export function buildPipelineDetails(
  rows: Awaited<ReturnType<typeof getPipelineStageCounts>>["rows"],
  interviewCounts: InterviewCounts,
  probationPassed: number,
  offerCounts?: OfferCounts,
) {
  const stageCounts = new Map<string | null, number>();
  const noneDetails: { label: string; count: number }[] = [];
  for (const { stage_type, stage_label, count } of rows) {
    stageCounts.set(stage_type, (stageCounts.get(stage_type) ?? 0) + count);

    if (stage_type === "none" && stage_label !== null) {
      noneDetails.push({ label: stage_label, count });
    }
  }
  const pipeline = DASHBOARD_PIPELINE_STAGES.map((stage) => ({
    ...stage,
    count: stageCounts.get(stage.stageType) ?? 0,
    details:
      stage.stageType === "none"
        ? noneDetails
        : stage.stageType === "schedule"
          ? interviewPipelineDetails(interviewCounts)
          : stage.stageType === "probation"
            ? [
                {
                  label: "In progress",
                  count: stageCounts.get(stage.stageType) ?? 0,
                  unit: "applications" as const,
                },
                {
                  label: "Passed",
                  count: probationPassed,
                  unit: "applications" as const,
                },
              ]
            : offerPipelineDetails(offerCounts),
  }));
  const inProgress = pipeline.reduce((total, { count }) => total + count, 0);
  const pipelineTotal = rows.reduce((total, { count }) => total + count, 0);

  return { pipeline, inProgress, unresolved: pipelineTotal - inProgress };
}

export function offerPipelineDetails(
  counts?: OfferCounts,
): DashboardOverviewResult["pipeline"][number]["details"] {
  return [
    { label: "Sent", count: counts?.sent ?? 0, unit: "offers" },
    { label: "Accepted", count: counts?.accepted ?? 0, unit: "offers" },
    { label: "Declined", count: counts?.declined ?? 0, unit: "offers" },
  ];
}
