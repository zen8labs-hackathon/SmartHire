import type { QueryExecutor } from "@/lib/db/config/client";
import { canOpenDashboard } from "../dashboard/dashboard-access";
import { buildJobWhere } from "../dashboard/dashboard-scope";
import { getFilteredDashboardPositions } from "../dashboard/position-metrics";
import type { DashboardViewer } from "../dashboard/types";
import type { ReportRequest } from "./report-request";

export async function getReportScope(
  db: QueryExecutor,
  viewer: DashboardViewer,
  request: ReportRequest,
) {
  if (!(await canOpenDashboard(db, viewer))) {
    return { ok: false, code: "REPORT_FORBIDDEN" } as const;
  }

  const jobScope = buildJobWhere(request.filter, viewer);
  const { rows: positions } = await getFilteredDashboardPositions(db, jobScope);
  const expectedIds = new Set(request.expectedPositionIds);

  const scopeMatches =
    positions.length === expectedIds.size &&
    positions.every(({ id }) => expectedIds.has(id));

  if (!scopeMatches) {
    return { ok: false, code: "REPORT_SCOPE_CHANGED" } as const;
  }

  return {
    ok: true,
    positions,
    jobIds: positions.map(({ id }) => id),
  } as const;
}
