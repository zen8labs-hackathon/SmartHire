import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import type { DashboardOverviewResult } from "./types";

export const DASHBOARD_CV_SOURCE_SQL = "NULLIF(BTRIM(fu.file_source), '')";

type CvSourceCount = { source: string | null; received: number };

export function buildDashboardCvScope(
  jobIds: string[],
  filter: DashboardFilter,
) {
  const { start, end } = filter.dateRange;
  const values: unknown[] = [jobIds, start, end];
  const source = DASHBOARD_CV_SOURCE_SQL;
  const conditions = [
    "fu.job_id = ANY($1::uuid[])",
    "fu.created_at >= ($2::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')",
    "fu.created_at < (($3::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')",
  ];

  if (filter.sources.length > 0) {
    values.push(filter.sources);
    conditions.push(`${source} = ANY($${values.length}::text[])`);
  }

  if (filter.recruiterIds.length > 0) {
    values.push(filter.recruiterIds);
    conditions.push(`fu.uploaded_by = ANY($${values.length}::text[])`);
  }

  return { source, where: conditions.join(" AND "), values };
}

export async function listDashboardCvSources(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
): Promise<CvSourceCount[]> {
  const { source, where, values } = buildDashboardCvScope(jobIds, filter);
  const { rows } = await db.query<CvSourceCount>(
    `SELECT ${source} AS source, COUNT(*)::int AS received
     FROM file_uploads fu
     WHERE ${where}
     GROUP BY 1
     ORDER BY received DESC, source ASC`,
    values,
  );
  return rows;
}

export async function listDashboardCvSourceProgress(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
): Promise<DashboardOverviewResult["cvSources"]> {
  const { source, where, values } = buildDashboardCvScope(jobIds, filter);
  const { rows } = await db.query<DashboardOverviewResult["cvSources"][number]>(
    `WITH first_stages AS (
       SELECT DISTINCT ON (jsm.job_id)
              jsm.job_id, jsm.id, jsm.sequence_number, jsm.pipeline_stage_id
       FROM job_stage_mappings jsm
       JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id AND ps.deleted_at IS NULL
       WHERE jsm.job_id = ANY($1::uuid[]) AND jsm.deleted_at IS NULL
       ORDER BY jsm.job_id, jsm.sequence_number, jsm.id
     )
     SELECT ${source} AS source, COUNT(*)::int AS received,
            COUNT(*) FILTER (WHERE EXISTS (
              SELECT 1
              FROM campaign_applied ca
              JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
              LEFT JOIN job_stage_mappings current_stage
                ON current_stage.id = ca.current_job_stage_mapping_id
               AND current_stage.job_id = ca.job_id
               AND current_stage.deleted_at IS NULL
              LEFT JOIN pipeline_stages current_definition
                ON current_definition.id = current_stage.pipeline_stage_id
               AND current_definition.deleted_at IS NULL
              LEFT JOIN pipeline_sub_stages current_sub
                ON current_sub.id = ca.current_sub_state_id
               AND current_sub.pipeline_stage_id = first_stage.pipeline_stage_id
               AND current_sub.deleted_at IS NULL
              WHERE ca.job_id = fu.job_id
                AND ca.candidate_id = fu.candidate_id
                AND ca.deleted_at IS NULL
                AND current_definition.id IS NOT NULL
                AND EXISTS (
                  SELECT 1 FROM cv_detail_versions cv
                  WHERE cv.campaign_applied_id = ca.id
                    AND cv.cv_storage_path = fu.storage_key
                )
                AND (
                  (current_stage.sequence_number, current_stage.id) >
                    (first_stage.sequence_number, first_stage.id)
                  OR (current_stage.id = first_stage.id AND current_sub.is_passed)
                )
            ))::int AS passed
     FROM file_uploads fu
     LEFT JOIN first_stages first_stage ON first_stage.job_id = fu.job_id
     WHERE ${where}
     GROUP BY 1
     ORDER BY received DESC, source ASC`,
    values,
  );
  return rows;
}
