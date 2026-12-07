import type { QueryExecutor } from "@/lib/db/config/client";
import { ACTIVE_SCHEDULE_STATUSES } from "@/lib/db/candidate-schedules-core";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { SOURCE_LABEL_SQL } from "./dashboard-scope";

export type InterviewCounts = {
  total: number;
  completed: number;
  notes: number;
};

export function getInterviewCounts(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
) {
  return db.query<InterviewCounts>(
    `WITH scoped_applications AS (
      SELECT ca.id
      FROM campaign_applied ca
      JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
      WHERE ca.job_id = ANY($1::uuid[])
        AND ca.deleted_at IS NULL
        AND (
          cardinality($4::text[]) = 0
          OR ${SOURCE_LABEL_SQL} = ANY($4::text[])
        )
    )
    SELECT
      COUNT(cs.id)::int AS total,
      (COUNT(cs.id) FILTER (WHERE cs.status = 'Completed'))::int AS completed,
      (
        SELECT COUNT(*)::int
        FROM candidate_notes note
        JOIN scoped_applications app ON app.id = note.campaign_applied_id
        WHERE note.type = 'interview'
          AND note.deleted_at IS NULL
          AND note.created_at >= ($2::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
          AND note.created_at < (($3::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
      ) AS notes
    FROM candidate_schedules cs
    JOIN scoped_applications app ON app.id = cs.campaign_applied_id
    WHERE cs.status = ANY($5::text[])
      AND (cs.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
          BETWEEN $2::date AND $3::date`,
    [
      jobIds,
      filter.dateRange.start,
      filter.dateRange.end,
      filter.sources,
      ACTIVE_SCHEDULE_STATUSES,
    ],
  );
}
