import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardSqlScope } from "./dashboard-scope";
import { REJECTION_REASONS, type RejectionReasonCount } from "./rejection-metrics";

export type OfferCounts = { sent: number; accepted: number; declined: number };

// Offer outcomes for applications added in the selected date range.
export function getOfferCounts(
  db: QueryExecutor,
  caScope: DashboardSqlScope,
) {
  return db.query<OfferCounts & {
    decline_reason_counts: Partial<Record<RejectionReasonCount["reason"], number>> | null;
  }>(
    `WITH offer_outcomes AS (
       SELECT ca.offer_accepted_at IS NOT NULL AS accepted,
         COALESCE(current_stage.stage_type = 'offer' AND current_sub.is_passed, false)
           OR EXISTS (
             SELECT 1
             FROM candidate_stage_history h
             CROSS JOIN LATERAL (VALUES
               (h.from_stage_mapping_id, h.from_sub_state_id),
               (h.to_stage_mapping_id, h.to_sub_state_id)
             ) AS step(mapping_id, sub_state_id)
             JOIN job_stage_mappings offer_mapping
               ON offer_mapping.id = step.mapping_id AND offer_mapping.job_id = ca.job_id
             JOIN pipeline_stages offer_stage
               ON offer_stage.id = offer_mapping.pipeline_stage_id AND offer_stage.stage_type = 'offer'
             JOIN pipeline_sub_stages sent_sub
               ON sent_sub.id = step.sub_state_id AND sent_sub.pipeline_stage_id = offer_stage.id
             WHERE h.campaign_applied_id = ca.id AND sent_sub.is_passed
           ) AS marked_sent,
         CASE WHEN last_rejection.from_sent_step
                    AND last_rejection.reason = ANY($${caScope.values.length + 1}::text[])
              THEN last_rejection.reason END AS decline_reason
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN job_stage_mappings current_mapping
         ON current_mapping.id = ca.current_job_stage_mapping_id AND current_mapping.job_id = ca.job_id
       LEFT JOIN pipeline_stages current_stage ON current_stage.id = current_mapping.pipeline_stage_id
       LEFT JOIN pipeline_sub_stages current_sub
         ON current_sub.id = ca.current_sub_state_id AND current_sub.pipeline_stage_id = current_stage.id
       LEFT JOIN LATERAL (
         SELECT BTRIM(h.reason) AS reason, previous_sub.is_passed AS from_sent_step
         FROM candidate_stage_history h
         LEFT JOIN pipeline_sub_stages previous_sub
           ON previous_sub.id = h.from_sub_state_id AND previous_sub.pipeline_stage_id = current_stage.id
         WHERE h.campaign_applied_id = ca.id
           AND h.to_stage_mapping_id = current_mapping.id
           AND h.to_sub_state_id = current_sub.id
           AND h.from_stage_mapping_id = current_mapping.id
         ORDER BY h.at DESC, h.id DESC
         LIMIT 1
       ) last_rejection ON current_stage.stage_type = 'offer'
         AND current_sub.is_terminal AND NOT current_sub.is_passed
       WHERE ${caScope.where}
     ), decline_counts AS (
       SELECT decline_reason, COUNT(*)::int AS count
       FROM offer_outcomes
       WHERE decline_reason IS NOT NULL AND NOT accepted
       GROUP BY decline_reason
     )
     SELECT COUNT(*) FILTER (WHERE marked_sent OR accepted OR decline_reason IS NOT NULL)::int AS sent,
            COUNT(*) FILTER (WHERE accepted)::int AS accepted,
            COUNT(*) FILTER (WHERE decline_reason IS NOT NULL AND NOT accepted)::int AS declined,
            (SELECT jsonb_object_agg(decline_reason, count) FROM decline_counts) AS decline_reason_counts
     FROM offer_outcomes`,
    [...caScope.values, REJECTION_REASONS],
  );
}
