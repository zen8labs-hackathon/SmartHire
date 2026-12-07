import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { SOURCE_LABEL_SQL } from "./dashboard-scope";
type StageConversionPair = {
  job_id: string;
  from_stage_id: string;
  from_stage_label: string;
  from_stage_type: string | null;
  to_stage_id: string;
  to_stage_label: string;
  to_stage_type: string | null;
  entered: number;
  converted: number;
};

export function getStageConversions(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
) {
  const { start, end } = filter.dateRange;

  return db.query<StageConversionPair>(
    `WITH date_bounds AS (
       SELECT $2::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh' AS start_at,
              ($3::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh' AS end_before
     ), ordered_stages AS (
       SELECT
         jsm.job_id,
         jsm.sequence_number,
         ROW_NUMBER() OVER stage_order AS stage_number,
         jsm.id AS from_stage_id,
         ps.label AS from_stage_label,
         ps.stage_type AS from_stage_type,
         LEAD(jsm.id) OVER stage_order AS to_stage_id,
         LEAD(ps.label) OVER stage_order AS to_stage_label,
         LEAD(ps.stage_type) OVER stage_order AS to_stage_type
       FROM job_stage_mappings jsm
       JOIN pipeline_stages ps
         ON ps.id = jsm.pipeline_stage_id
        AND ps.deleted_at IS NULL
       WHERE jsm.job_id = ANY($1::uuid[])
         AND jsm.deleted_at IS NULL
       WINDOW stage_order AS (
         PARTITION BY jsm.job_id
         ORDER BY jsm.sequence_number, jsm.id
       )
     ), stage_pairs AS (
       SELECT *
       FROM ordered_stages
       WHERE to_stage_id IS NOT NULL
         -- Initial stage assignments are not always recorded in stage history.
         AND stage_number > 1
     ), first_entries AS (
       SELECT pairs.from_stage_id, ca.id AS application_id, MIN(h.at) AS entered_at
       FROM stage_pairs pairs
       JOIN candidate_stage_history h
         ON h.to_stage_mapping_id = pairs.from_stage_id
        AND h.from_stage_mapping_id IS DISTINCT FROM h.to_stage_mapping_id
       JOIN campaign_applied ca
         ON ca.id = h.campaign_applied_id AND ca.job_id = pairs.job_id
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       CROSS JOIN date_bounds bounds
       WHERE ca.deleted_at IS NULL
         AND h.at < bounds.end_before
         AND (cardinality($4::text[]) = 0 OR ${SOURCE_LABEL_SQL} = ANY($4::text[]))
       GROUP BY pairs.from_stage_id, ca.id
     )
     SELECT pairs.job_id, pairs.from_stage_id, pairs.from_stage_label,
            pairs.from_stage_type, pairs.to_stage_id, pairs.to_stage_label,
            pairs.to_stage_type, COUNT(entries.application_id)::int AS entered,
            COUNT(entries.application_id) FILTER (WHERE EXISTS (
              SELECT 1
              FROM candidate_stage_history move
              WHERE move.campaign_applied_id = entries.application_id
                AND move.from_stage_mapping_id = pairs.from_stage_id
                AND move.to_stage_mapping_id = pairs.to_stage_id
                AND move.at >= entries.entered_at
                AND move.at < bounds.end_before
            ))::int AS converted
     FROM stage_pairs pairs
     CROSS JOIN date_bounds bounds
     LEFT JOIN first_entries entries
       ON entries.from_stage_id = pairs.from_stage_id
      AND entries.entered_at >= bounds.start_at
     GROUP BY pairs.job_id, pairs.sequence_number, pairs.from_stage_id,
              pairs.from_stage_label, pairs.from_stage_type, pairs.to_stage_id,
              pairs.to_stage_label, pairs.to_stage_type
     ORDER BY pairs.job_id, pairs.sequence_number, pairs.from_stage_id`,
    [jobIds, start, end, filter.sources],
  );
}
