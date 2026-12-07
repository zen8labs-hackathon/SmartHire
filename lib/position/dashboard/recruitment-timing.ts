import { DEFAULT_DURATION_MIN } from "@/lib/calendar/server";
import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { SOURCE_LABEL_SQL } from "./dashboard-scope";
import { getStageTiming } from "./stage-timing";
import type { RecruitmentTiming, TimingSummary } from "./types";

type SummaryMetric = Exclude<keyof RecruitmentTiming, "perStage">;

const EMPTY_SUMMARY: TimingSummary = { average: null, sampleCount: 0, missingDateCount: 0 };

export function emptyRecruitmentTiming(): RecruitmentTiming {
  return {
    timeToHire: EMPTY_SUMMARY,
    timeOpen: EMPTY_SUMMARY,
    interviewFeedback: EMPTY_SUMMARY,
    interviewScheduling: EMPTY_SUMMARY,
    perStage: [],
  };
}

export async function getRecruitmentTiming(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
): Promise<RecruitmentTiming> {
  const { start, end } = filter.dateRange;
  const [summary, perStage] = await Promise.all([
    db.query<TimingSummary & { metric: SummaryMetric }>(
      `WITH bounds AS (
         SELECT $2::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh' AS start_at,
                ($3::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh' AS end_before
       ), applications AS (
         SELECT ca.id, ca.job_id, ca.created_at, ca.hired_at
         FROM campaign_applied ca
         JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
         WHERE ca.job_id = ANY($1::uuid[]) AND ca.deleted_at IS NULL
           AND (cardinality($4::text[]) = 0 OR ${SOURCE_LABEL_SQL} = ANY($4::text[]))
       ), first_bookings AS (
         SELECT DISTINCT ON (app.id, cs.job_stage_mapping_id, unlinked_schedule)
                app.id AS application_id, cs.job_stage_mapping_id, cs.created_at,
                CASE WHEN cs.job_stage_mapping_id IS NULL THEN cs.id END AS unlinked_schedule
         FROM applications app
         JOIN candidate_schedules cs ON cs.campaign_applied_id = app.id
         WHERE cs.rescheduled_from_id IS NULL
         ORDER BY app.id, cs.job_stage_mapping_id, unlinked_schedule, cs.created_at, cs.id
       ), durations AS (
         SELECT 'timeToHire'::text AS metric,
                EXTRACT(EPOCH FROM app.hired_at - app.created_at) / 86400 AS duration
         FROM applications app
         CROSS JOIN bounds b
         WHERE app.hired_at >= b.start_at AND app.hired_at < b.end_before
         UNION ALL
         SELECT 'timeOpen', (j.end_date - j.start_date)::numeric
         FROM jobs j
         WHERE j.id = ANY($1::uuid[]) AND j.status IN ('Done', 'Closed')
           AND j.end_date BETWEEN $2::date AND $3::date
           AND (
             cardinality($4::text[]) = 0
             OR EXISTS (SELECT 1 FROM applications app WHERE app.job_id = j.id)
           )
         UNION ALL
         SELECT 'interviewFeedback',
                EXTRACT(EPOCH FROM seat.evaluation_submitted_at - (
                  cs.scheduled_at + make_interval(mins => COALESCE(cs.duration_minutes, $5::int))
                )) / 3600
         FROM applications app
         JOIN candidate_schedules cs ON cs.campaign_applied_id = app.id
         JOIN candidate_schedule_interviewers seat ON seat.schedule_id = cs.id
         CROSS JOIN bounds b
         WHERE seat.declined_at IS NULL
           AND cs.status NOT IN ('Canceled', 'Rescheduled', 'NoShow')
           AND seat.evaluation_submitted_at >= b.start_at
           AND seat.evaluation_submitted_at < b.end_before
         UNION ALL
         SELECT 'interviewScheduling',
                CASE WHEN entry.to_stage_mapping_id = booking.job_stage_mapping_id
                     THEN EXTRACT(EPOCH FROM booking.created_at - entry.at) / 3600
                END
         FROM first_bookings booking
         CROSS JOIN bounds b
         LEFT JOIN LATERAL (
           SELECT h.to_stage_mapping_id, h.at
           FROM candidate_stage_history h
           WHERE h.campaign_applied_id = booking.application_id
             AND h.at <= booking.created_at
             AND h.from_stage_mapping_id IS DISTINCT FROM h.to_stage_mapping_id
           ORDER BY h.at DESC, h.id DESC
           LIMIT 1
         ) entry ON booking.job_stage_mapping_id IS NOT NULL
         WHERE booking.created_at >= b.start_at AND booking.created_at < b.end_before
       )
       SELECT metric,
              (AVG(duration) FILTER (WHERE duration >= 0))::double precision AS average,
              COUNT(*) FILTER (WHERE duration >= 0)::int AS "sampleCount",
              COUNT(*) FILTER (WHERE duration IS NULL OR duration < 0)::int AS "missingDateCount"
       FROM durations
       GROUP BY metric`,
      [jobIds, start, end, filter.sources, DEFAULT_DURATION_MIN],
    ),
    filter.positionIds.length === 1 && jobIds.length === 1
      ? getStageTiming(db, jobIds[0], filter)
      : Promise.resolve([]),
  ]);

  const timing = emptyRecruitmentTiming();
  for (const { metric, ...counts } of summary.rows) timing[metric] = counts;
  return { ...timing, perStage };
}
