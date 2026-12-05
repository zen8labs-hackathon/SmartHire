import type { QueryExecutor } from "@/lib/db/config/client";
import { applicationStoppedSql } from "../application-state";
import type { DashboardSqlScope } from "./dashboard-scope";
import type { CandidateTimePeriod } from "./types";

export function getApplicationKpis(
  db: QueryExecutor,
  caScope: DashboardSqlScope,
) {
  return db.query<{
    total_candidates: number;
    hired: number;
    rejected: number;
  }>(
    `SELECT
       COUNT(DISTINCT ca.candidate_id)::int AS total_candidates,
       COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired,
       COUNT(*) FILTER (
         WHERE ca.hired_at IS NULL AND ${applicationStoppedSql()}
       )::int AS rejected
     FROM campaign_applied ca
     JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
     WHERE ${caScope.where}`,
    caScope.values,
  );
}

export function getCandidatesOverTime(
  db: QueryExecutor,
  caScope: DashboardSqlScope,
) {
  // buildCaWhere supplies the inclusive date range as $2 and $3.
  return db.query<CandidateTimePeriod>(
    `WITH bounds AS (
       SELECT $2::date AS start_date, $3::date AS end_date,
              CASE WHEN $3::date - $2::date < 15 THEN 'day'
                   WHEN $3::date - $2::date < 60 THEN 'week'
                   ELSE 'month' END AS granularity
     ), periods AS (
       SELECT b.*, period_start,
              (period_start + ('1 ' || b.granularity)::interval)::date - 1 AS period_end
       FROM bounds b
       CROSS JOIN LATERAL generate_series(
         date_trunc(b.granularity, b.start_date::timestamp),
         date_trunc(b.granularity, b.end_date::timestamp),
         ('1 ' || b.granularity)::interval
       ) AS period(period_start)
     ), counts AS (
       SELECT date_trunc(b.granularity, ca.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS period_start,
              COUNT(DISTINCT ca.candidate_id)::int AS candidates,
              COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       CROSS JOIN bounds b
       WHERE ${caScope.where}
       GROUP BY 1
     )
     SELECT p.granularity,
            TO_CHAR(GREATEST(p.period_start::date, p.start_date), 'YYYY-MM-DD') AS "startDate",
            TO_CHAR(LEAST(p.period_end, p.end_date), 'YYYY-MM-DD') AS "endDate",
            (p.period_start::date < p.start_date OR p.period_end > p.end_date) AS partial,
            COALESCE(c.candidates, 0) AS candidates,
            COALESCE(c.hired, 0) AS hired
     FROM periods p
     LEFT JOIN counts c ON c.period_start = p.period_start
     ORDER BY p.period_start`,
    caScope.values,
  );
}

export function getApplicationsByJobType(
  db: QueryExecutor,
  caScope: DashboardSqlScope,
) {
  return db.query<{ full_time: number; internship: number }>(
    `SELECT
       COUNT(*) FILTER (
         WHERE j.employment_status IS NULL OR j.employment_status NOT ILIKE '%intern%'
       )::int AS full_time,
       COUNT(*) FILTER (
         WHERE j.employment_status ILIKE '%intern%'
       )::int AS internship
     FROM campaign_applied ca
     JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
     JOIN jobs j ON j.id = ca.job_id
     WHERE ${caScope.where}`,
    caScope.values,
  );
}
