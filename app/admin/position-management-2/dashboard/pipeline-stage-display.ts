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
        value: completed,
        resultLabel: "Completed",
        emptyLabel: "No interviews",
      };
    }
    case "probation": {
      const passed = detailCount("Passed");
      return {
        label: stage,
        total: count + passed + detailCount("Not pass"),
        value: passed,
        resultLabel: "Passed",
        emptyLabel: "No probation applications",
      };
    }
    case "offer":
      return {
        label: stage,
        total: detailCount("Sent"),
        value: detailCount("Accepted"),
        resultLabel: "Accepted",
        emptyLabel: "No offers sent",
      };
    default:
      return {
        label: stage,
        total: count,
        value: count,
        resultLabel: "Applications",
        emptyLabel: "No applications",
      };
  }
}
