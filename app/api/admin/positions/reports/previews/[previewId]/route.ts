import { serveReportResponse } from "@/lib/position/reports/report-http";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ previewId: string }> }) {
  return serveReportResponse(request, "previews", (await params).previewId);
}
