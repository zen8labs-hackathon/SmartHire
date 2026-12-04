import type { QueryExecutor } from "@/lib/db/config/client";
import type { listAllowedChaptersForJobs } from "@/lib/db/job-permissions";
import { jobToPositionStatus, type PositionStatus } from "../list-with-enrichment";
import { buildDashboardJobScope } from "./dashboard-access";
import type { DashboardSqlScope } from "./dashboard-scope";
import type { DashboardOverviewResult, DashboardViewer, FixedDashboardOverview, JobSummaryRow } from "./types";

export function getFilteredDashboardPositions(
  db: QueryExecutor,
  jobScope: DashboardSqlScope,
) {
  return db.query<JobSummaryRow>(
    `SELECT j.id, j.position, j.status, j.update_note, j.employment_status, j.headcount
     FROM jobs j
     WHERE ${jobScope.where}`,
    jobScope.values,
  );
}

export async function fetchFixedOverview(
  db: QueryExecutor,
  viewer: DashboardViewer,
): Promise<FixedDashboardOverview> {
  const { conditions, values } = buildDashboardJobScope(viewer);
  const jobWhere = conditions.join(" AND ");

  const [jobsRes, candRes] = await Promise.all([
    db.query<
      Pick<JobSummaryRow, "id" | "position" | "status" | "update_note" | "headcount">
    >(
      `SELECT j.id, j.position, j.status, j.update_note, j.headcount
       FROM jobs j
       WHERE ${jobWhere}
       ORDER BY j.hiring_deadline ASC NULLS LAST, j.id DESC`,
      values,
    ),
    db.query<{
      hired: number;
      onboarded: number;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired,
         COUNT(*) FILTER (
           WHERE ps.stage_type = 'probation' AND pss.is_passed = true
         )::int AS onboarded
       FROM campaign_applied ca
       JOIN jobs j ON j.id = ca.job_id AND ${jobWhere}
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
       LEFT JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
       LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
       WHERE ca.deleted_at IS NULL`,
      values,
    ),
  ]);

  const headcount = jobsRes.rows.reduce(
    (sum, j) => sum + Number(j.headcount ?? 0),
    0,
  );
  const openPosition = jobsRes.rows.filter(
    (j) => jobToPositionStatus(j) === "Open",
  ).length;
  const c = candRes.rows[0];
  const hired = c?.hired ?? 0;
  const onboarded = c?.onboarded ?? 0;
  const missing = Math.max(0, headcount - hired);
  const percentage =
    headcount > 0 ? Math.round((hired / headcount) * 1000) / 10 : 0;

  return {
    positionOptions: jobsRes.rows.map(({ id, position }) => ({
      id,
      title: position,
    })),
    kpis: {
      headcount,
      openPosition,
      hired,
      onboarded,
    },
    completion: {
      hired,
      target: headcount,
      percentage,
      missing,
    },
  };
}

export function getPositionBreakdownRows(
  db: QueryExecutor,
  caScope: DashboardSqlScope,
) {
  return db.query<{ job_id: string; hired: number; onboarded: number }>(
    `SELECT
       ca.job_id,
       COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired,
       COUNT(*) FILTER (
         WHERE ps.stage_type = 'probation' AND pss.is_passed = true
       )::int AS onboarded
     FROM campaign_applied ca
     JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
     LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
     LEFT JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
     LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
     WHERE ${caScope.where}
     GROUP BY ca.job_id`,
    caScope.values,
  );
}

export function buildPositionBreakdown(
  jobRows: JobSummaryRow[],
  breakdownRows: Awaited<ReturnType<typeof getPositionBreakdownRows>>["rows"],
  chapterMap: Awaited<ReturnType<typeof listAllowedChaptersForJobs>>,
): DashboardOverviewResult["positionBreakDown"] {
  const breakdownMap = new Map(
    breakdownRows.map((r) => [
      r.job_id,
      { hired: r.hired, onboarded: r.onboarded },
    ]),
  );
  const statusOrder: Record<PositionStatus, number> = {
    Open: 0,
    "On hold": 1,
    Draft: 2,
    Closed: 3,
  };
  return jobRows
    .map((j) => {
      const chapters = chapterMap.get(j.id) ?? [];
      const hc = Number(j.headcount ?? 0);
      const stats = breakdownMap.get(j.id) ?? { hired: 0, onboarded: 0 };
      return {
        jobId: j.id,
        title: j.position,
        chapter: chapters.map((c) => c.name).join(", ") || "—",
        status: jobToPositionStatus(j),
        headcount: hc,
        hired: stats.hired,
        onboarded: stats.onboarded,
        remaining: Math.max(0, hc - stats.hired),
        completionPercentage: hc > 0 ? Math.round((stats.hired / hc) * 100) : 0,
      };
    })
    .sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        b.headcount - a.headcount ||
        a.title.localeCompare(b.title),
    );
}
