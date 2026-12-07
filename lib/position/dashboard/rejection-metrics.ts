import type { QueryExecutor } from "@/lib/db/config/client";
import { applicationStoppedSql } from "../application-state";
import type { DashboardSqlScope } from "./dashboard-scope";

// Labels saved by the Position Management 2 Reject dialog.
export const REJECTION_REASONS = [
  "Skills do not match",
  "Experience level",
  "Salary expectation",
  "Candidate withdrew",
  "Position filled",
  "Other",
] as const;

export type RejectionReasonCount = {
  reason: (typeof REJECTION_REASONS)[number];
  count: number;
};

export function emptyRejectionReasonCounts(): RejectionReasonCount[] {
  return REJECTION_REASONS.map((reason) => ({ reason, count: 0 }));
}

export async function getRejectionReasonCounts(
  db: QueryExecutor,
  caScope: DashboardSqlScope,
): Promise<RejectionReasonCount[]> {
  const { rows } = await db.query<RejectionReasonCount>(
    `SELECT rejection.reason, COUNT(*)::int AS count
     FROM campaign_applied ca
     JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
     JOIN LATERAL (
       SELECT BTRIM(h.reason) AS reason
       FROM candidate_stage_history h
       WHERE h.campaign_applied_id = ca.id
         AND h.to_stage_mapping_id IS NOT DISTINCT FROM ca.current_job_stage_mapping_id
         AND h.to_sub_state_id = ca.current_sub_state_id
         AND h.from_sub_state_id IS DISTINCT FROM h.to_sub_state_id
       ORDER BY h.at DESC, h.id DESC
       LIMIT 1
     ) rejection ON true
     WHERE ${caScope.where}
       AND ca.hired_at IS NULL
       AND ${applicationStoppedSql()}
       AND rejection.reason = ANY($${caScope.values.length + 1}::text[])
     GROUP BY rejection.reason`,
    [...caScope.values, REJECTION_REASONS],
  );
  const counts = new Map(rows.map(({ reason, count }) => [reason, count]));
  return REJECTION_REASONS.map((reason) => ({ reason, count: counts.get(reason) ?? 0 }));
}
