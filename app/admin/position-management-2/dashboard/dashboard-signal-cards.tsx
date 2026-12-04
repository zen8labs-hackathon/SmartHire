import type * as React from "react";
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
  cvSources, matchBands, scoringCounts, source, setSource, ready,
}: Pick<DashboardOverviewResult, "cvSources" | "matchBands" | "scoringCounts"> & {
  source: string;
  setSource: React.Dispatch<React.SetStateAction<string>>;
  ready: boolean;
}) {
  const cvSourceItems = cvSources.map((s) => ({
    src: s.source,
    n: s.received,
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
    <div className="db-stack">
      <CvSourcesCard
        sources={cvSourceItems}
        showPassed={false}
        ready={ready}
        emptyMessage={source ? `No CVs from ${source}.` : undefined}
        onSelect={(src) => setSource((prev) => (prev === src ? "" : src))}
      />
      <MatchBandsCard
        bands={matchBandEntries}
        unscored={unscoredEntries}
        ready={ready}
      />
    </div>
  );
}
