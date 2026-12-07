import type * as React from "react";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { useCountUp } from "./use-dashboard-animation";

function KpiCard({
  label,
  value,
  sub,
  progressPct,
  progressLabel,
  variant = "default",
  ready,
  deps,
}: {
  label: string;
  value: number;
  sub?: string;
  progressPct?: number;
  progressLabel?: string;
  variant?: "default" | "slate" | "accent";
  ready: boolean;
  deps: React.DependencyList;
}) {
  const display = useCountUp(value, deps);
  const cls =
    variant === "accent"
      ? "db-kpi db-kpi--accent"
      : variant === "slate"
        ? "db-kpi db-kpi--slate"
        : "db-kpi";

  return (
    <div className={cls}>
      <span className="db-kpi__label">{label}</span>
      <span className="db-kpi__value">{display.toLocaleString("en-US")}</span>
      {sub && <span className="db-kpi__sub">{sub}</span>}
      {progressPct !== undefined && (
        <div
          className="db-kpi__prog"
          role="progressbar"
          aria-label={progressLabel}
          aria-valuenow={Math.min(100, progressPct)}
          title={progressLabel}
        >
          <i
            style={{ width: ready ? Math.min(100, progressPct) + "%" : "0%" }}
          />
        </div>
      )}
    </div>
  );
}

export function DashboardSummary({
  kpis,
  completion,
  totalCv,
  positions,
  hasLoaded,
  ready,
  overviewReady,
}: Pick<DashboardOverviewResult, "kpis" | "completion" | "totalCv"> & {
  positions: DashboardOverviewResult["positionOptions"];
  hasLoaded: boolean;
  ready: boolean;
  overviewReady: boolean;
}) {
  return (
    <>
      <div className="db-kpis">
        <KpiCard
          label="Headcount"
          value={kpis.headcount}
          sub="Total hiring target for positions first opened in the selected date range."
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Open Position"
          value={kpis.openPosition}
          sub="Positions first opened in the selected date range and still open today."
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Total CV"
          value={totalCv}
          sub="CV files uploaded in the selected date range."
          ready={ready}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Total Candidates"
          value={kpis.totalCandidates}
          sub="People with applications added in the selected date range."
          variant="slate"
          ready={ready}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Hired"
          value={kpis.hired}
          sub="In selected date range"
          variant="accent"
          progressPct={completion.percentage}
          progressLabel={`${completion.hired} of ${completion.target} hired to date for positions first opened in the selected date range`}
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Onboarded"
          value={kpis.onboarded}
          sub="Candidates whose probation start was confirmed in the selected date range."
          ready={ready}
          deps={[hasLoaded]}
        />
      </div>

      <div className="db-completion">
        <div className="db-completion__left">
          <span className="db-completion__overline">
            Hiring target progress
          </span>
          <span className="db-completion__label">
            {completion.hired} of {completion.target} hired to date
          </span>
          <span className="db-kpi__sub">
            Counts all hires for positions first opened in the selected date
            range.
          </span>
        </div>
        <div className="db-completion__bar">
          <i
            style={{
              width: overviewReady
                ? Math.min(100, completion.percentage) + "%"
                : "0%",
            }}
          />
        </div>
        <div className="db-completion__right">
          <span className="db-completion__pct">{completion.percentage}%</span>
          <span className="db-completion__note">
            {completion.missing} remaining
          </span>
        </div>
      </div>
    </>
  );
}
