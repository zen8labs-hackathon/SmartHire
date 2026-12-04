import type { QueryExecutor } from "@/lib/db/config/client";
import type { DashboardFilter } from "../dashboard-filter-schema";
import type { DashboardOverviewResult } from "./types";

export async function listDashboardCvSources(
  db: QueryExecutor,
  jobIds: string[],
  filter: DashboardFilter,
): Promise<DashboardOverviewResult["cvSources"]> {
  const { start, end } = filter.dateRange;
  const values: unknown[] = [jobIds, start, end];
  const source = "NULLIF(BTRIM(fu.file_source), '')";
  const conditions = [
    "fu.job_id = ANY($1::uuid[])",
    "fu.created_at >= ($2::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')",
    "fu.created_at < (($3::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')",
  ];

  if (filter.sources.length > 0) {
    values.push(filter.sources);
    conditions.push(`${source} = ANY($${values.length}::text[])`);
  }

  if (filter.recruiterIds.length > 0) {
    values.push(filter.recruiterIds);
    conditions.push(`fu.uploaded_by = ANY($${values.length}::text[])`);
  }

  const { rows } = await db.query<DashboardOverviewResult["cvSources"][number]>(
    `SELECT ${source} AS source, COUNT(*)::int AS received
     FROM file_uploads fu
     WHERE ${conditions.join(" AND ")}
     GROUP BY 1
     ORDER BY received DESC, source ASC`,
    values,
  );
  return rows;
}
