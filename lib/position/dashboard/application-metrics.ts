import type { QueryExecutor } from "@/lib/db/config/client";
import { applicationStoppedSql } from "../application-state";
import type { DashboardSqlScope } from "./dashboard-scope";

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
  return db.query<{ month: string; candidates: number; hired: number }>(
    `SELECT
       TO_CHAR(ca.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS month,
       COUNT(DISTINCT ca.candidate_id)::int AS candidates,
       COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired
     FROM campaign_applied ca
     JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
     WHERE ${caScope.where}
     GROUP BY 1
     ORDER BY 1 ASC`,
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
