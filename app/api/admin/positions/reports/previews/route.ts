import { createReportResponse } from "@/lib/position/reports/report-http";

export const runtime = "nodejs";

export function POST(request: Request) {
  return createReportResponse(request, "previews");
}
