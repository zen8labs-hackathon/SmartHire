import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";

export function getPipelineStageDisplay({
  stage,
  stageType,
  count,
  details,
}: DashboardOverviewResult["pipeline"][number]) {
  const detailCount = (label: string) =>
    details.find((detail) => detail.label === label)?.count ?? 0;

  switch (stageType) {
    case "schedule": {
      const total =
        details.find(({ metric }) => metric === "totalInterviews")?.count ?? 0;
      const completed =
        details.find(({ metric }) => metric === "completedInterviews")?.count ?? 0;
      return {
        label: "Interview",
        total,
        unit: "interviews",
        segments: [
          { label: "Completed interviews", count: completed, tone: "success" },
          {
            label: "Other interviews",
            count: Math.max(0, total - completed),
            tone: "remaining",
          },
        ],
      };
    }
    case "probation": {
      const passed = detailCount("Passed");
      return {
        label: stage,
        total: count + passed,
        unit: "applications",
        segments: [
          { label: "In progress", count, tone: "active" },
          { label: "Passed", count: passed, tone: "success" },
        ],
      };
    }
    case "offer": {
      const total = detailCount("Sent");
      const accepted = detailCount("Accepted");
      const declined = detailCount("Declined");
      return {
        label: stage,
        total,
        unit: "offers",
        segments: [
          { label: "Accepted", count: accepted, tone: "success" },
          { label: "Declined", count: declined, tone: "declined" },
          {
            label: "Other sent offers",
            count: Math.max(0, total - accepted - declined),
            tone: "remaining",
          },
        ],
      };
    }
    default:
      return {
        label: stage,
        total: count,
        unit: "applications",
        segments: [{ label: stage, count, tone: "active" }],
      };
  }
}
