import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { SOURCE_LABEL_SQL } from "./dashboard-scope";

export function getPipelineStageCounts(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
) {
  const values: unknown[] = [jobIds, filter.dateRange.end];
  let sourceCondition = "";
  if (filter.sources.length > 0) {
    values.push(filter.sources);
    sourceCondition = `AND ${SOURCE_LABEL_SQL} = ANY($3::text[])`;
  }

  return db.query<{
    stage_type: string | null;
    count: number;
    stage_label: string | null;
  }>(
    `WITH report_time AS (
       SELECT (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS day_after_end,
              $2::date < (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS historical
     ), applications_at_report_time AS (
       SELECT ca.job_id, report_time.*,
              CASE WHEN last_change.id IS NOT NULL THEN last_change.to_stage_mapping_id
                   WHEN next_change.id IS NOT NULL THEN next_change.from_stage_mapping_id
                   ELSE ca.current_job_stage_mapping_id END AS stage_mapping_id,
              CASE WHEN last_change.id IS NOT NULL THEN last_change.to_sub_state_id
                   WHEN next_change.id IS NOT NULL THEN next_change.from_sub_state_id
                   ELSE ca.current_sub_state_id END AS sub_state_id,
              (NOT report_time.historical
               OR last_change.id IS NOT NULL
               OR next_change.id IS NOT NULL
               OR ca.entered_stage_at < report_time.day_after_end
               OR (ca.current_job_stage_mapping_id IS NULL AND ca.current_sub_state_id IS NULL)
              ) AS can_resolve_stage
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       CROSS JOIN report_time
       LEFT JOIN LATERAL (
         SELECT id, to_stage_mapping_id, to_sub_state_id
         FROM candidate_stage_history
         WHERE report_time.historical
           AND campaign_applied_id = ca.id AND at < report_time.day_after_end
         ORDER BY at DESC, id DESC
         LIMIT 1
       ) last_change ON true
       LEFT JOIN LATERAL (
         SELECT id, from_stage_mapping_id, from_sub_state_id
         FROM candidate_stage_history
         WHERE report_time.historical AND last_change.id IS NULL
           AND campaign_applied_id = ca.id AND at >= report_time.day_after_end
         ORDER BY at ASC, id ASC
         LIMIT 1
       ) next_change ON true
       WHERE ca.job_id = ANY($1::uuid[])
         AND ca.deleted_at IS NULL
         AND ca.created_at < LEAST(CURRENT_TIMESTAMP, report_time.day_after_end)
         AND (ca.ended_at IS NULL OR
              (report_time.historical AND ca.ended_at >= report_time.day_after_end))
         ${sourceCondition}
     )
     SELECT ps.stage_type,
          CASE WHEN ps.stage_type = 'none' THEN ps.label END AS stage_label,
          COUNT(*)::int AS count
     FROM applications_at_report_time app
     LEFT JOIN LATERAL (
       SELECT jsm.pipeline_stage_id
       FROM job_stage_mappings jsm
       WHERE app.can_resolve_stage AND jsm.job_id = app.job_id
         AND (CASE WHEN app.historical THEN
                    jsm.created_at < app.day_after_end
                    AND (jsm.deleted_at IS NULL OR jsm.deleted_at >= app.day_after_end)
                  ELSE jsm.deleted_at IS NULL END)
         AND (NOT app.historical OR app.stage_mapping_id IS NULL OR jsm.id = app.stage_mapping_id)
       ORDER BY (jsm.id = app.stage_mapping_id) DESC NULLS LAST,
                jsm.sequence_number,
                jsm.id
       LIMIT 1
     ) stage_at_report_time ON true
     LEFT JOIN pipeline_stages ps ON ps.id = stage_at_report_time.pipeline_stage_id
     LEFT JOIN pipeline_sub_stages pss ON pss.id = app.sub_state_id AND app.can_resolve_stage
     WHERE NOT COALESCE(pss.is_withdraw OR (pss.is_terminal AND NOT pss.is_passed), false)
       AND NOT COALESCE(ps.stage_type = 'probation' AND pss.is_passed, false)
     GROUP BY ps.stage_type, stage_label`,
    values,
  );
}
