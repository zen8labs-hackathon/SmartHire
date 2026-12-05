import { z } from "zod";
import type { StaffProfileAccess } from "@/lib/admin/profile-access";
import { requireUserForRequest } from "@/lib/admin/require-staff-request";
import { withTransaction } from "@/lib/db/config/client";
import { canOpenDashboard } from "../dashboard/dashboard-access";
import { getRecruitmentReport } from "./get-recruitment-report";
import { getReportScope } from "./get-report-scope";
import { renderRecruitmentReportPdf } from "./render-recruitment-report-pdf";
import {
  getReportArtifact,
  reportRequestKey,
  saveReportArtifact,
  type ReportArtifactKind,
  type SavedReport,
} from "./report-artifacts";
import {
  ReportExportRequestSchema,
  type ReportRequest,
} from "./report-request";

const noStore = { "Cache-Control": "private, no-store" };

class ReportError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function scopeError(code: "REPORT_FORBIDDEN" | "REPORT_SCOPE_CHANGED") {
  return code === "REPORT_FORBIDDEN"
    ? new ReportError(403, code, "You don't have access to this report.")
    : new ReportError(409, code, "The report scope changed. Review the Dashboard filters and try again.");
}

function errorResponse(error: unknown, kind: ReportArtifactKind) {
  if (error instanceof ReportError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: error.status, headers: noStore },
    );
  }

  console.error("[recruitment-report]", error);
  const preview = kind === "previews";
  return Response.json(
    {
      error: preview ? "Could not generate preview." : "Could not create PDF file.",
      code: preview ? "REPORT_PREVIEW_FAILED" : "REPORT_EXPORT_FAILED",
    },
    { status: 500, headers: noStore },
  );
}

async function prepareReport(viewer: StaffProfileAccess, request: ReportRequest) {
  const result = await getRecruitmentReport(viewer, request).catch((error: unknown) => {
    console.error("[recruitment-report] Could not read report data", error);
    throw new ReportError(500, "REPORT_DATA_LOAD_FAILED", "Could not load the selected report data.");
  });

  if (!result.ok) {
    if (result.code === "REPORT_SECTION_NOT_READY") {
      throw new ReportError(400, result.code, "A selected report section is not available yet.");
    }
    throw scopeError(result.code);
  }

  const bytes = await renderRecruitmentReportPdf(result.report);
  const dateRange = request.filter.dateRange;
  const minutes = result.report.generatedAt.slice(0, 16).replaceAll(":", "-");
  return {
    request,
    jobIds: result.jobIds,
    fileName: `recruitment-report-${dateRange.start}-${dateRange.end}-${minutes}Z.pdf`,
    pdf: Buffer.from(bytes).toString("base64"),
  } satisfies SavedReport;
}

async function readAuthorizedReport(
  viewer: StaffProfileAccess,
  kind: ReportArtifactKind,
  id: string,
) {
  const report = await getReportArtifact(viewer.userId, kind, id);
  if (!report) {
    throw new ReportError(404, "REPORT_NOT_FOUND", "This report is unavailable. Prepare it again.");
  }

  await withTransaction(async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
    if (report.jobIds.length === 0) {
      if (!(await canOpenDashboard(db, viewer))) throw scopeError("REPORT_FORBIDDEN");
      return;
    }

    // Recheck the saved positions against current grants. New matching jobs do not change an existing PDF.
    const scope = await getReportScope(db, viewer, {
      ...report.request,
      filter: {
        dateRange: report.request.filter.dateRange,
        jobType: "all",
        positionIds: report.jobIds,
        chapterIds: [],
        recruiterIds: [],
        sources: [],
      },
      expectedPositionIds: report.jobIds,
    });
    if (!scope.ok) throw scopeError(scope.code);
  });
  return report;
}

export async function createReportResponse(request: Request, kind: ReportArtifactKind) {
  try {
    const auth = await requireUserForRequest(request);
    if (!auth.ok) return auth.response;

    const parsed = ReportExportRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      throw new ReportError(400, "INVALID_REPORT_REQUEST", "Check the report filters and select at least one report section.");
    }

    const { previewId, ...reportRequest } = parsed.data;
    let report: SavedReport | undefined;
    if (kind === "exports" && previewId) {
      const preview = await readAuthorizedReport(auth.access, "previews", previewId);
      if (reportRequestKey(preview.request) === reportRequestKey(reportRequest)) {
        report = preview;
      }
    }

    report ??= await prepareReport(auth.access, reportRequest);
    const id = await saveReportArtifact(auth.userId, kind, report);
    return Response.json(
      kind === "previews" ? { previewId: id } : { exportId: id, fileName: report.fileName },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    return errorResponse(error, kind);
  }
}

export async function serveReportResponse(
  request: Request,
  kind: ReportArtifactKind,
  id: string,
) {
  try {
    const auth = await requireUserForRequest(request);
    if (!auth.ok) return auth.response;
    if (!z.string().uuid().safeParse(id).success) {
      throw new ReportError(404, "REPORT_NOT_FOUND", "This report is unavailable. Prepare it again.");
    }

    const report = await readAuthorizedReport(auth.access, kind, id);
    const disposition = kind === "previews" ? "inline" : "attachment";
    return new Response(Buffer.from(report.pdf, "base64"), {
      headers: {
        ...noStore,
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${report.fileName}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error, kind);
  }
}
