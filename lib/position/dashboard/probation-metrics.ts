import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { SOURCE_LABEL_SQL } from "./dashboard-scope";

export function getProbationOutcomeCounts(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
) {
  return db.query<{ passed: number; not_pass: number }>(
    `WITH latest_outcome AS (
    SELECT DISTINCT ON (ca.id) next_sub.is_passed
    FROM candidate_stage_history h
    JOIN campaign_applied ca ON ca.id = h.campaign_applied_id
    JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
    JOIN job_stage_mappings jsm
      ON jsm.id = h.to_stage_mapping_id AND jsm.job_id = ca.job_id
    JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
    JOIN pipeline_sub_stages next_sub
      ON next_sub.id = h.to_sub_state_id AND next_sub.pipeline_stage_id = ps.id
    LEFT JOIN pipeline_sub_stages prev_sub ON prev_sub.id = h.from_sub_state_id
    WHERE ca.job_id = ANY($1::uuid[])
      AND ca.deleted_at IS NULL
      AND ps.stage_type = 'probation'
      AND h.from_stage_mapping_id = h.to_stage_mapping_id
      AND (
        (next_sub.is_passed AND NOT COALESCE(prev_sub.is_passed, false))
        OR (
          next_sub.is_terminal AND NOT next_sub.is_passed AND NOT next_sub.is_withdraw
          AND NOT COALESCE(
            prev_sub.is_terminal AND NOT prev_sub.is_passed AND NOT prev_sub.is_withdraw,
            false
          )
        )
      )
      AND (h.at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
          BETWEEN $2::date AND $3::date
      AND (
        cardinality($4::text[]) = 0
        OR ${SOURCE_LABEL_SQL} = ANY($4::text[])
      )
    ORDER BY ca.id, h.at DESC, h.id DESC
    )
    SELECT COUNT(*) FILTER (WHERE is_passed)::int AS passed,
           COUNT(*) FILTER (WHERE NOT is_passed)::int AS not_pass
    FROM latest_outcome`,
    [jobIds, filter.dateRange.start, filter.dateRange.end, filter.sources],
  );
}

export function getProbationStartedCount(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
) {
  return db.query<{ count: number }>(
    `SELECT COUNT(DISTINCT ca.candidate_id)::int AS count
    FROM candidate_stage_history h
    JOIN campaign_applied ca ON ca.id = h.campaign_applied_id
    JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
    JOIN job_stage_mappings jsm
      ON jsm.id = h.to_stage_mapping_id AND jsm.job_id = ca.job_id
    JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
    JOIN pipeline_sub_stages next_sub
      ON next_sub.id = h.to_sub_state_id AND next_sub.pipeline_stage_id = ps.id
    LEFT JOIN pipeline_sub_stages prev_sub ON prev_sub.id = h.from_sub_state_id
    WHERE ca.job_id = ANY($1::uuid[])
      AND ca.deleted_at IS NULL
      AND ps.stage_type = 'probation'
      AND h.from_stage_mapping_id = h.to_stage_mapping_id
      AND LOWER(BTRIM(prev_sub.label)) = 'awaiting start'
      AND LOWER(BTRIM(next_sub.label)) = 'in progress'
      AND (h.at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
          BETWEEN $2::date AND $3::date
      AND (
        cardinality($4::text[]) = 0
        OR ${SOURCE_LABEL_SQL} = ANY($4::text[])
      )`,
    [jobIds, filter.dateRange.start, filter.dateRange.end, filter.sources],
  );
}
