import type { StaffProfileAccess } from "@/lib/admin/profile-access";
import { withTransaction } from "@/lib/db/config/client";
import { getReportScope } from "./get-report-scope";
import { loadCvSourcesSection } from "./load-cv-sources-section";
import { AVAILABLE_REPORT_SECTIONS, type ReportRequest } from "./report-request";

export async function getRecruitmentReport(
  viewer: StaffProfileAccess,
  request: ReportRequest,
) {
  return withTransaction(async (db) => {
    await db.query(
      "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY",
    );

    const scope = await getReportScope(db, viewer, request);
    if (!scope.ok) return scope;

    if (request.sections.some((section) => !AVAILABLE_REPORT_SECTIONS.includes(section))) {
      return { ok: false, code: "REPORT_SECTION_NOT_READY" } as const;
    }

    const cvSources = await loadCvSourcesSection(
      db,
      scope.jobIds,
      request.filter,
      request.includeDetails,
    );

    return {
      ok: true,
      jobIds: scope.jobIds,
      report: {
        filter: request.filter,
        exportedBy: viewer.username,
        generatedAt: new Date().toISOString(),
        positions: scope.positions.map(({ id, position }) => ({
          id,
          title: position,
        })),
        sections: [cvSources],
      },
    } as const;
  });
}

export type RecruitmentReport = Extract<
  Awaited<ReturnType<typeof getRecruitmentReport>>,
  { ok: true }
>["report"];
