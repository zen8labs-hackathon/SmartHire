import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import { buildDashboardCvScope, listDashboardCvSources } from "../dashboard/cv-intake-metrics";

type CvSourceDetail = {
  uploadId: string;
  position: string;
  receivedAt: Date;
  source: string | null;
};

export async function loadCvSourcesSection(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
  includeDetails: boolean,
) {
  const rows =
    jobIds.length > 0 ? await listDashboardCvSources(db, jobIds, filter) : [];
  let details: CvSourceDetail[] = [];
  if (includeDetails && rows.length > 0) {
    const { source, where, values } = buildDashboardCvScope(jobIds, filter);
    const result = await db.query<CvSourceDetail>(
      `SELECT fu.id::text AS "uploadId", j.position,
              fu.created_at AS "receivedAt", ${source} AS source
       FROM file_uploads fu
       JOIN jobs j ON j.id = fu.job_id
       WHERE ${where}
       ORDER BY source ASC, fu.created_at ASC, fu.id ASC`,
      values,
    );
    details = result.rows;
  }

  return {
    section: "cv_sources",
    state: rows.length > 0 ? "ready" : "no_data",
    rows,
    details,
  } as const;
}
