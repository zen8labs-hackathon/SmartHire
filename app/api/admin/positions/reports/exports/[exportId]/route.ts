import { serveReportResponse } from "@/lib/position/reports/report-http";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ exportId: string }> }) {
  return serveReportResponse(request, "exports", (await params).exportId);
}
