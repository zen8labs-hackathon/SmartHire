import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { SOURCE_LABEL_SQL } from "./dashboard-scope";

export function getCompletedInterviewCount(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
) {
  return db.query<{ count: number }>(
    `SELECT COUNT(cs.id)::int AS count
    FROM candidate_schedules cs
    JOIN campaign_applied ca ON ca.id = cs.campaign_applied_id
    JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
    WHERE ca.job_id = ANY($1::uuid[])
      AND ca.deleted_at IS NULL
      AND cs.status = 'Completed'
      AND (cs.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
          BETWEEN $2::date AND $3::date
      AND (
        cardinality($4::text[]) = 0
      OR ${SOURCE_LABEL_SQL} = ANY($4::text[])
    )`,
    [jobIds, filter.dateRange.start, filter.dateRange.end, filter.sources],
  );
}
