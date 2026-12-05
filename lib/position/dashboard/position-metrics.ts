import type { QueryExecutor } from "@/lib/db/config/client";
import type { listAllowedChaptersForJobs } from "@/lib/db/job-permissions";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { DRAFT_SQL } from "../jd-state";
import { jobToPositionStatus, type PositionStatus } from "../list-with-enrichment";
import { DASHBOARD_CV_SOURCE_SQL } from "./cv-intake-metrics";
import { buildDashboardJobScope } from "./dashboard-access";
import { SOURCE_LABEL_SQL, type DashboardSqlScope } from "./dashboard-scope";
import type { DashboardOverviewResult, DashboardViewer, JobSummaryRow } from "./types";

export function getFilteredDashboardPositions(
  db: QueryExecutor,
  jobScope: DashboardSqlScope,
) {
  return db.query<JobSummaryRow>(
    `SELECT j.id, j.position, j.status, j.update_note, j.employment_status, j.headcount,
            TO_CHAR(j.start_date, 'YYYY-MM-DD') AS start_date
     FROM jobs j
     WHERE ${jobScope.where}`,
    jobScope.values,
  );
}

export async function getDashboardPositionOptions(
  db: QueryExecutor,
  viewer: DashboardViewer,
): Promise<DashboardOverviewResult["positionOptions"]> {
  const { conditions, values } = buildDashboardJobScope(viewer, { includeDrafts: true });
  const { rows } = await db.query<DashboardOverviewResult["positionOptions"][number]>(
    `SELECT j.id, j.position AS title
     FROM jobs j
     WHERE ${conditions.join(" AND ")}
     ORDER BY j.hiring_deadline ASC NULLS LAST, j.id DESC`,
    values,
  );
  return rows;
}

export async function getDashboardPositionStatusCounts(
  db: QueryExecutor,
  jobScope: DashboardSqlScope,
  filter: DashboardFilter,
): Promise<DashboardOverviewResult["positionStatusCounts"]> {
  const values = [...jobScope.values, filter.dateRange.start, filter.dateRange.end];
  const start = `$${values.length - 1}::date`;
  const end = `$${values.length}::date`;
  let sourceCondition = "";

  if (filter.sources.length > 0) {
    values.push(filter.sources);
    sourceCondition = `AND EXISTS (
      SELECT 1 FROM file_uploads fu
      WHERE fu.job_id = j.id
        AND ${DASHBOARD_CV_SOURCE_SQL} = ANY($${values.length}::text[])
        AND fu.created_at >= (${start}::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
        AND fu.created_at < ((${end} + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
    )`;
  }

  const { rows } = await db.query<Pick<JobSummaryRow, "status" | "update_note">>(
    `SELECT j.status, j.update_note
     FROM jobs j
     WHERE ${jobScope.where}
       AND (CASE WHEN ${DRAFT_SQL}
                 THEN (j.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                 ELSE j.start_date END) BETWEEN ${start} AND ${end}
       ${sourceCondition}`,
    values,
  );
  const counts = { Open: 0, Draft: 0, "On hold": 0, Closed: 0 };
  for (const job of rows) counts[jobToPositionStatus(job)]++;
  return counts;
}

export function getDashboardHiringTotals(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
  positionIdsStartedInRange: string[],
) {
  return db.query<{
    hired_in_range: number;
    hired_to_date: number;
    onboarded: number;
  }>(
    `SELECT
       COUNT(*) FILTER (
         WHERE (ca.hired_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
               BETWEEN $2::date AND $3::date
           AND (cardinality($4::text[]) = 0 OR ${SOURCE_LABEL_SQL} = ANY($4::text[]))
       )::int AS hired_in_range,
       COUNT(*) FILTER (
         WHERE ca.hired_at IS NOT NULL AND ca.job_id = ANY($5::uuid[])
       )::int AS hired_to_date,
       COUNT(*) FILTER (
         WHERE ps.stage_type = 'probation' AND pss.is_passed = true
       )::int AS onboarded
     FROM campaign_applied ca
     JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
     LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
     LEFT JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
     LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
     WHERE ca.deleted_at IS NULL AND ca.job_id = ANY($1::uuid[])`,
    [
      jobIds,
      filter.dateRange.start,
      filter.dateRange.end,
      filter.sources,
      positionIdsStartedInRange,
    ],
  );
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
