import type * as React from "react";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { useCountUp } from "./use-dashboard-animation";

function KpiCard({
  label,
  value,
  sub,
  progressPct = 100,
  variant = "default",
  ready,
  deps,
}: {
  label: string;
  value: number;
  sub?: string;
  progressPct?: number;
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
      <div className="db-kpi__prog">
        <i style={{ width: ready ? Math.min(100, progressPct) + "%" : "0%" }} />
      </div>
    </div>
  );
}

export function DashboardSummary({
  kpis, completion, totalCv, positions, hasLoaded, ready, overviewReady,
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
          progressPct={100}
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Open Position"
          value={kpis.openPosition}
          progressPct={
            kpis.openPosition > 0
              ? Math.min(
                  100,
                  Math.round(
                    (kpis.openPosition /
                      Math.max(1, positions.length || kpis.openPosition)) *
                      100,
                  ),
                )
              : 0
          }
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Total CV"
          value={totalCv}
          ready={ready}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Total Candidates"
          value={kpis.totalCandidates}
          variant="slate"
          progressPct={100}
          ready={ready}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Hired"
          value={kpis.hired}
          variant="accent"
          progressPct={completion.percentage}
          ready={overviewReady}
          deps={[hasLoaded]}
        />
      </div>

      {/* Fixed Completion Banner */}
      <div className="db-completion">
        <div className="db-completion__left">
          <span className="db-completion__overline">Hiring target progress</span>
          <span className="db-completion__label">
            {completion.hired} of {completion.target} hired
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
          <span className="db-completion__pct">
            {completion.percentage}%
          </span>
          <span className="db-completion__note">
            {completion.missing} remaining
          </span>
        </div>
      </div>
    </>
  );
}
