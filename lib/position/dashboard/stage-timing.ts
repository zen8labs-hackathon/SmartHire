import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { SOURCE_LABEL_SQL } from "./dashboard-scope";
import type { StageTiming } from "./types";

export async function getStageTiming(
  db: QueryExecutor,
  jobId: string,
  filter: DashboardFilter,
): Promise<StageTiming[]> {
  const { start, end } = filter.dateRange;
  const { rows } = await db.query<StageTiming>(
    `WITH moves AS (
       SELECT h.from_stage_mapping_id, h.at AS left_at,
              LAG(h.to_stage_mapping_id) OVER history AS entered_stage_id,
              LAG(h.at) OVER history AS entered_at
       FROM candidate_stage_history h
       JOIN campaign_applied ca ON ca.id = h.campaign_applied_id
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       WHERE ca.job_id = $1::uuid AND ca.deleted_at IS NULL
         AND h.from_stage_mapping_id IS DISTINCT FROM h.to_stage_mapping_id
         AND h.at < (($3::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
         AND (cardinality($4::text[]) = 0 OR ${SOURCE_LABEL_SQL} = ANY($4::text[]))
       WINDOW history AS (PARTITION BY h.campaign_applied_id ORDER BY h.at, h.id)
     ), exits AS (
       SELECT from_stage_mapping_id,
              CASE WHEN entered_stage_id = from_stage_mapping_id
                   THEN EXTRACT(EPOCH FROM left_at - entered_at) / 3600
              END AS duration
       FROM moves
       WHERE left_at >= ($2::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
     )
     SELECT jsm.id AS "stageId", ps.label AS "stageLabel",
            (AVG(exits.duration) FILTER (WHERE exits.duration >= 0))::double precision AS average,
            COUNT(*) FILTER (WHERE exits.duration >= 0)::int AS "sampleCount",
            COUNT(exits.from_stage_mapping_id) FILTER (
              WHERE exits.duration IS NULL OR exits.duration < 0
            )::int AS "missingDateCount"
     FROM job_stage_mappings jsm
     JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
     LEFT JOIN exits ON exits.from_stage_mapping_id = jsm.id
     WHERE jsm.job_id = $1::uuid
       AND (jsm.deleted_at IS NULL OR exits.from_stage_mapping_id IS NOT NULL)
     GROUP BY jsm.id, jsm.sequence_number, ps.label
     ORDER BY jsm.sequence_number, jsm.id`,
    [jobId, start, end, filter.sources],
  );
  return rows;
}
