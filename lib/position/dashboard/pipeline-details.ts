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
  counts: InterviewCounts = { total: 0, completed: 0, notes: 0 },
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
    {
      label: "Interview notes",
      count: counts.notes,
      unit: "notes",
    },
  ];
}

export function buildPipelineDetails(
  rows: Awaited<ReturnType<typeof getPipelineStageCounts>>["rows"],
  interviewCounts: InterviewCounts | undefined,
  probationOutcomes: { passed: number; not_pass: number } | undefined,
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
            ? probationPipelineDetails(stageCounts.get(stage.stageType), probationOutcomes)
            : offerPipelineDetails(offerCounts),
  }));
  const inProgress = pipeline.reduce((total, { count }) => total + count, 0);
  const pipelineTotal = rows.reduce((total, { count }) => total + count, 0);

  return { pipeline, inProgress, unresolved: pipelineTotal - inProgress };
}

export function probationPipelineDetails(
  inProgress = 0,
  outcomes?: { passed: number; not_pass: number },
): DashboardOverviewResult["pipeline"][number]["details"] {
  return [
    { label: "In progress", count: inProgress, unit: "applications" },
    { label: "Passed", count: outcomes?.passed ?? 0, unit: "applications" },
    { label: "Not pass", count: outcomes?.not_pass ?? 0, unit: "applications" },
  ];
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
