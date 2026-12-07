import type { RecruitmentTiming, TimingSummary } from "@/lib/position/dashboard/types";

const timingMetrics = [
  {
    key: "timeToHire",
    label: "Time to hire",
    unit: "day",
    sample: "hired application",
    description: "Application created to Hired (entry into Probation).",
  },
  {
    key: "timeOpen",
    label: "Time open",
    unit: "day",
    sample: "closed position",
    description: "First opened date to the latest recorded close.",
  },
  {
    key: "interviewFeedback",
    label: "Interview feedback time",
    unit: "hour",
    sample: "evaluation",
    description: "Scheduled interview end to evaluation submission.",
  },
  {
    key: "interviewScheduling",
    label: "Interview scheduling time",
    unit: "hour",
    sample: "booking",
    description: "Entry into an interview round to its first booking.",
  },
] as const;

const durationFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function formatAverage({ average, missingDateCount }: TimingSummary, unit: "day" | "hour") {
  if (average === null) return missingDateCount ? "Insufficient data" : "No data";
  if (unit === "day" && (average === 0 || average >= 1)) {
    return `${durationFormatter.format(average)} d`;
  }

  const hours = unit === "day" ? average * 24 : average;
  if (hours > 0 && hours < 1) {
    const minutes = hours * 60;
    return minutes < 1 ? "<1 min" : `${durationFormatter.format(minutes)} min`;
  }
  return `${durationFormatter.format(hours)} h`;
}

function TimingSample({ sampleCount, missingDateCount, sample }: TimingSummary & { sample: string }) {
  return (
    <span className="shx-small">
      {sampleCount.toLocaleString("en-US")} {sample}{sampleCount === 1 ? "" : "s"}
      {missingDateCount > 0 && (
        <> · {missingDateCount.toLocaleString("en-US")} excluded (missing or invalid timestamps)</>
      )}
    </span>
  );
}

export function RecruitmentTimingCard({
  timing,
  hasSelectedPosition,
}: {
  timing: RecruitmentTiming;
  hasSelectedPosition: boolean;
}) {
  return (
    <section className="ov-card">
      <header className="ov-card__h">
        <div>
          <h3>Recruitment timing</h3>
          <span className="shx-small">Average elapsed time for records completed in the selected date range</span>
        </div>
      </header>
      <div className="ov-card__b">
        <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
          {timingMetrics.map(({ key, label, unit, sample, description }) => {
            const summary = timing[key];
            return (
              <div key={key} className="grid content-start gap-1 rounded-lg border border-[var(--border)] p-3">
                <dt className="text-[13px] font-semibold">{label}</dt>
                <dd className="m-0 font-semibold tabular-nums">{formatAverage(summary, unit)}</dd>
                <TimingSample {...summary} sample={sample} />
                <span className="shx-small">{description}</span>
              </div>
            );
          })}
        </dl>
        <div className="grid gap-2 border-t border-[var(--border)] pt-3">
          <h4 className="text-[13px] font-semibold">Average time per stage</h4>
          {!hasSelectedPosition ? (
            <p className="shx-small">Select a position to see the average for each stage.</p>
          ) : timing.perStage.length === 0 ? (
            <p className="shx-small">No stage data for the selected filters.</p>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">Average time from stage entry to exit</caption>
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th scope="col" className="py-2 pr-3">Stage</th>
                  <th scope="col" className="py-2 pr-3">Average time</th>
                  <th scope="col" className="py-2">Stage visits</th>
                </tr>
              </thead>
              <tbody>
                {timing.perStage.map((stage) => (
                  <tr key={stage.stageId} className="border-b border-[var(--border)] last:border-0">
                    <th scope="row" className="py-2 pr-3 font-medium">{stage.stageLabel}</th>
                    <td className="py-2 pr-3 tabular-nums">{formatAverage(stage, "hour")}</td>
                    <td className="py-2"><TimingSample {...stage} sample="visit" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
