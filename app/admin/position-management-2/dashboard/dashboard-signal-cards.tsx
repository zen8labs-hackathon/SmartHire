import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { CvSourcesCard } from "../shared/cv-sources-card";
import { MatchBandsCard, type MatchBandKey } from "../shared/match-bands-card";

const BAND_ORDER: MatchBandKey[] = [
  "strong",
  "good",
  "partial",
  "limited",
  "review",
];

export function DashboardSignalCards({
  cvSources,
  matchBands,
  scoringCounts,
  source,
  ready,
}: Pick<
  DashboardOverviewResult,
  "cvSources" | "matchBands" | "scoringCounts"
> & {
  source: string;
  ready: boolean;
}) {
  const cvSourceItems = cvSources.map((s) => ({
    src: s.source,
    n: s.received,
    p: s.passed,
  }));
  const bandMap = new Map(matchBands.map((b) => [b.band, b.count]));
  const matchBandEntries = BAND_ORDER.map(
    (b) => [b, bandMap.get(b) ?? 0] as const,
  );
  const unscoredEntries = [
    ["Scoring", scoringCounts.scoring, "scoring"],
    ["Scoring failed", scoringCounts.failed, "failed"],
  ] as const;

  return (
    <>
      <CvSourcesCard
        sources={cvSourceItems}
        note="Passed = cleared the first stage of its position or reached a later stage."
        ready={ready}
        emptyMessage={source ? `No CVs from ${source}.` : undefined}
      />
      <MatchBandsCard
        bands={matchBandEntries}
        unscored={unscoredEntries}
        ready={ready}
      />
    </>
  );
}
