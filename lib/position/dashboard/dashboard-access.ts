import type { QueryExecutor } from "@/lib/db/config/client";
import { DRAFT_SQL } from "../jd-state";
import type { DashboardViewer } from "./types";

const DASHBOARD_JOB_CONDITIONS = [
  "j.deleted_at IS NULL",
  "j.flow_version = 2",
];

export async function canOpenDashboard(db: QueryExecutor, viewer: DashboardViewer) {
  if (
    viewer.isHr || viewer.role === "recruiter" || viewer.headedChapterIds.length > 0
  ) {
    return true;
  }

  const { rows } = await db.query<{ granted: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM job_allowed_profiles
       WHERE profile_id = $1 AND role = 'recruiter'
     ) AS granted`,
    [viewer.userId],
  );
  return rows[0]?.granted === true;
}

export function buildDashboardJobScope(
  viewer: DashboardViewer,
  { includeDrafts = false } = {},
) {
  const conditions = [...DASHBOARD_JOB_CONDITIONS];
  const values: unknown[] = [];
  if (!includeDrafts) conditions.push(`${DRAFT_SQL} IS NOT TRUE`);

  if (!viewer.isHr) {
    values.push(viewer.userId);
    const userParam = `$${values.length}`;
    conditions.push(`(
      EXISTS (
        SELECT 1 FROM job_allowed_profiles jap
        WHERE jap.job_id = j.id AND jap.profile_id = ${userParam}
          AND jap.role = 'recruiter'
      )
      OR EXISTS (
        SELECT 1 FROM job_allowed_chapters jac
        JOIN profile_chapters pc ON pc.chapter_id = jac.chapter_id
        WHERE jac.job_id = j.id AND pc.profile_id = ${userParam} AND pc.role = 'head'
      )
    )`);
  }

  return { conditions, values };
}
