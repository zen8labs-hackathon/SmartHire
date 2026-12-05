import { NextRequest, NextResponse } from "next/server";
import { requireUserForRequest } from "@/lib/admin/require-staff-request";
import { withTransaction } from "@/lib/db/config/client";
import { DashboardFilterSchema } from "@/lib/position/dashboard-filter-schema";
import { getDashboardOverview } from "@/lib/position/dashboard-overview";

export const runtime = "nodejs";

function parseListParam(
  searchParams: URLSearchParams,
  key: string,
): string[] | undefined {
  const items = searchParams
    .getAll(key)
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);

  return items.length > 0 ? items : undefined;
}

export async function GET(request: NextRequest) {
  const auth = await requireUserForRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const start = searchParams.get("start")?.trim();
  const end = searchParams.get("end")?.trim();
  const jobType = searchParams.get("jobType")?.trim() || undefined;
  const source = searchParams.get("source")?.trim() || undefined;

  const rawFilter = {
    chapterIds: parseListParam(searchParams, "chapterIds"),
    positionIds: parseListParam(searchParams, "positionIds"),
    recruiterIds: parseListParam(searchParams, "recruiterIds"),
    sources: source ? [source] : parseListParam(searchParams, "sources"),
    jobType,
    dateRange:
      start !== undefined || end !== undefined ? { start, end } : undefined,
  };

  const parsed = DashboardFilterSchema.safeParse(rawFilter);
  if (!parsed.success) {
    const dateError = parsed.error.issues.find(({ path }) => path[0] === "dateRange");
    return NextResponse.json(
      {
        error: dateError?.message ?? "Invalid dashboard filter params",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const data = await withTransaction(async (db) => {
      await db.query(
        "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY",
      );
      return getDashboardOverview(db, parsed.data, auth.access);
    });

    if (!data) {
      return NextResponse.json(
        { error: "You don't have access to this dashboard." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[dashboard-overview] failed to fetch metrics", error);
    return NextResponse.json(
      { error: "Could not load dashboard overview." },
      { status: 500 },
    );
  }
}
