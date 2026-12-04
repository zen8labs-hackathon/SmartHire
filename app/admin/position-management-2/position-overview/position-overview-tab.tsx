import {
  STAGES,
  type AttentionItem,
  type Batch,
  type Candidate,
  type Job,
  type Role,
  type Stage,
} from "../data";
import type { CandPreset } from "../candidates";
import { CvSourcesCard } from "../shared/cv-sources-card";
import { BAND_L, MatchBandsCard } from "../shared/match-bands-card";
import { HiringProgressCard } from "./hiring-progress-card";
import { PositionAlertsCard } from "./position-alerts-card";
import { getPositionCvSources, getPositionStageMetrics } from "./position-overview-data";
import { UploadActivityCard } from "./upload-activity-card";

export function OverviewTab({
  job,
  cands,
  att,
  stages = STAGES,
  bs = [],
  onFilter,
  onTab,
}: {
  job: Job;
  cands: Candidate[];
  att: AttentionItem[];
  stages?: Stage[];
  bs?: Batch[];
  user?: Role;
  onFilter: (p: CandPreset) => void;
  onTab: (tab: string, sub?: string) => void;
}) {
  const metrics = getPositionStageMetrics(job, cands, stages);
  const { first, idx, scoreErr } = metrics;

  const bands = (Object.keys(BAND_L) as (keyof typeof BAND_L)[]).map(
    (b) =>
      [b, cands.filter((c) => c.st === "done" && c.band === b).length] as const,
  );
  const unscored: [string, number, string][] = [
    ["Scoring", cands.filter((c) => c.st === "scoring").length, "scoring"],
    ["Scoring failed", scoreErr.length, "error"],
  ];
  const srcs = getPositionCvSources(cands, idx, first?.s);

  return (
    <div className="ov-grid">
      <HiringProgressCard
        job={job}
        cands={cands}
        stages={stages}
        metrics={metrics}
        onFilter={onFilter}
        onTab={onTab}
      />
      <CvSourcesCard
        sources={srcs}
        span={2}
        note={
          "Passed = cleared " +
          (first?.s.label || "the first stage") +
          " or later"
        }
        onSelect={(src) => onFilter({ source: [src] })}
      />
      <MatchBandsCard
        bands={bands}
        unscored={unscored}
        span={2}
        onSelectBand={(b) => onFilter({ band: [b] })}
        onSelectScoring={(key) => onFilter({ scoring: [key] })}
      />
      <PositionAlertsCard job={job} att={att} metrics={metrics} onFilter={onFilter} onTab={onTab} />
      <UploadActivityCard bs={bs} onTab={onTab} />
    </div>
  );
}
