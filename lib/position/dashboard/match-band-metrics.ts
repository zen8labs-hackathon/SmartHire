import type { QueryExecutor } from "@/lib/db/config/client";
import { matchStatusToScoring, scoreToBand, type MatchBand } from "../list-position-candidates";
import type { DashboardSqlScope } from "./dashboard-scope";

export const MATCH_BANDS_ORDER: MatchBand[] = [
  "strong",
  "good",
  "partial",
  "limited",
  "review",
];

export function getDashboardMatchBandRows(
  db: QueryExecutor,
  caScope: DashboardSqlScope,
) {
  return db.query<{
    score: number | null;
    status: string | null;
    count: number;
  }>(
    `SELECT
       COALESCE(cv.jd_match_score, ca.jd_match_score) AS score,
       COALESCE(cv.jd_match_status, ca.jd_match_status) AS status,
       COUNT(*)::int AS count
     FROM campaign_applied ca
     JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
     LEFT JOIN cv_detail_versions cv ON cv.id = ca.active_cv_version_id
     WHERE ${caScope.where}
     GROUP BY 1, 2`,
    caScope.values,
  );
}

export function summarizeDashboardMatchBands(
  rows: Awaited<ReturnType<typeof getDashboardMatchBandRows>>["rows"],
) {
  const bandCounts = new Map<MatchBand, number>(
    MATCH_BANDS_ORDER.map((b) => [b, 0]),
  );
  let scoring = 0;
  let scoringFailed = 0;
  for (const row of rows) {
    const state = matchStatusToScoring(row.status, row.score);
    if (state === "scoring") scoring += row.count;
    if (state === "error") scoringFailed += row.count;
    const band =
      state === "done" || state === "error"
        ? scoreToBand(row.score, row.status)
        : null;
    if (band) {
      bandCounts.set(band, (bandCounts.get(band) ?? 0) + row.count);
    }
  }
  const matchBands = MATCH_BANDS_ORDER.map((band) => ({
    band,
    count: bandCounts.get(band) ?? 0,
  }));
  const scoringCounts = { scoring, failed: scoringFailed };

  return { matchBands, scoringCounts };
}
