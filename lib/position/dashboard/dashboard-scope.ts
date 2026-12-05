import type { DashboardFilter } from "../dashboard-filter-schema";
import { buildDashboardJobScope } from "./dashboard-access";
import type { DashboardViewer } from "./types";

export type DashboardSqlScope = { where: string; values: unknown[] };

export const SOURCE_LABEL_SQL =
  "CASE WHEN ca.source::text = 'Other' AND ca.source_other IS NOT NULL AND ca.source_other <> '' THEN ca.source_other ELSE ca.source::text END";

export function buildJobWhere(
  filter: DashboardFilter,
  viewer: DashboardViewer,
  options?: { includeDrafts?: boolean },
): DashboardSqlScope {
  const { conditions, values } = buildDashboardJobScope(viewer, options);

  if (filter.positionIds.length > 0) {
    values.push(filter.positionIds);
    conditions.push(`j.id = ANY($${values.length}::uuid[])`);
  }

  if (filter.chapterIds.length > 0) {
    values.push(filter.chapterIds);
    conditions.push(
      `EXISTS (
         SELECT 1 FROM job_allowed_chapters jac
         WHERE jac.job_id = j.id
           AND jac.chapter_id = ANY($${values.length}::uuid[])
       )`,
    );
  }

  if (filter.recruiterIds.length > 0) {
    values.push(filter.recruiterIds);
    conditions.push(
      `EXISTS (
         SELECT 1 FROM job_allowed_profiles jap
         WHERE jap.job_id = j.id
           AND jap.profile_id = ANY($${values.length}::uuid[])
           AND jap.role = 'recruiter'
       )`,
    );
  }

  if (filter.jobType === "internship") {
    conditions.push(`j.employment_status ILIKE '%intern%'`);
  } else if (filter.jobType === "full_time") {
    conditions.push(
      `(j.employment_status IS NULL OR j.employment_status NOT ILIKE '%intern%')`,
    );
  }

  return { where: conditions.join(" AND "), values };
}

export function buildCaWhere(jobIds: string[], filter: DashboardFilter): DashboardSqlScope {
  const { start, end } = filter.dateRange;
  const values: unknown[] = [jobIds, start, end];
  const conditions = [
    "ca.deleted_at IS NULL",
    "ca.job_id = ANY($1::uuid[])",
    "(ca.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date",
  ];

  if (filter.sources.length > 0) {
    values.push(filter.sources);
    conditions.push(`${SOURCE_LABEL_SQL} = ANY($${values.length}::text[])`);
  }

  return { where: conditions.join(" AND "), values };
}
