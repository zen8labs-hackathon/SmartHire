import type { ReportRequest } from "@/lib/position/reports/report-request";

const REPORTS_URL = "/api/admin/positions/reports";

export class ReportRequestError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

export type DownloadableReport = { exportId: string; fileName: string };

async function requireSuccess(response: Response, fallback: string) {
  if (response.ok) return;
  const body = await response.json().catch(() => null);
  throw new ReportRequestError(
    typeof body?.error === "string" ? body.error : fallback,
    typeof body?.code === "string" ? body.code : undefined,
  );
}

async function postReport(
  collection: "previews" | "exports",
  request: ReportRequest & { previewId?: string },
  signal: AbortSignal,
) {
  return fetch(`${REPORTS_URL}/${collection}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    cache: "no-store",
    signal,
  });
}

export async function createReportPreview(request: ReportRequest, signal: AbortSignal) {
  const response = await postReport("previews", request, signal);
  await requireSuccess(response, "Could not generate preview.");
  return (await response.json()) as { previewId: string };
}

export async function prepareReportDownload(
  request: ReportRequest,
  signal: AbortSignal,
  previewId?: string,
) {
  const response = await postReport("exports", { ...request, previewId }, signal);
  await requireSuccess(response, "Could not create PDF file.");
  return (await response.json()) as DownloadableReport;
}

export async function fetchReportFile(
  collection: "previews" | "exports",
  id: string,
  signal: AbortSignal,
) {
  const message = collection === "previews"
    ? "Could not display the PDF preview."
    : "Could not download the PDF file.";
  const response = await fetch(`${REPORTS_URL}/${collection}/${encodeURIComponent(id)}`, {
    cache: "no-store",
    signal,
  });
  await requireSuccess(response, message);
  if (!response.headers.get("content-type")?.startsWith("application/pdf")) {
    throw new ReportRequestError(message);
  }
  return response.blob();
}
