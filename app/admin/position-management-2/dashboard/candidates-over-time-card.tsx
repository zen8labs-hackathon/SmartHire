import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import type { CandidateTimePeriod } from "@/lib/position/dashboard/types";
import { fmtPct } from "./format-dashboard-metric";

function niceMax(v: number): number {
  const safe = Math.max(3, v);
  const p = Math.pow(10, Math.floor(Math.log10(safe)));
  return ([1, 2, 3, 5, 6, 10].find((m) => m * p >= safe) || 10) * p;
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const FULL_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const MONTH_FORMAT = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function periodLabels(period: CandidateTimePeriod) {
  const start = new Date(`${period.startDate}T00:00:00Z`);
  const end = new Date(`${period.endDate}T00:00:00Z`);
  return {
    label: period.granularity === "month" && !period.partial
      ? MONTH_FORMAT.format(start)
      : DATE_FORMAT.formatRange(start, end),
    fullLabel: FULL_DATE_FORMAT.formatRange(start, end),
  };
}

export function CandidatesOverTimeCard({
  candidatesOverTime, candidatesByJobType, ready,
}: Pick<DashboardOverviewResult, "candidatesOverTime" | "candidatesByJobType"> & {
  ready: boolean;
}) {
  const rawMaxTime = Math.max(
    0,
    ...candidatesOverTime.map(({ candidates, hired }) => Math.max(candidates, hired)),
  );
  const hasChartData = rawMaxTime > 0;
  const granularity = candidatesOverTime[0]?.granularity;
  const chartPeriods = hasChartData
    ? candidatesOverTime.map((period) => {
        const { label, fullLabel } = periodLabels(period);
        const details = `${fullLabel}. Candidates: ${period.candidates}. Hired: ${period.hired}.`;
        return { ...period, label, details };
      })
    : [];
  const minChartWidth = 66 + chartPeriods.length * (granularity === "day" ? 58 : 106);
  const yMax = niceMax(rawMaxTime);
  const yTicks = [0, Math.round(yMax / 3), Math.round((2 * yMax) / 3), yMax];

  const totalByType =
    candidatesByJobType.fullTime + candidatesByJobType.internship;

  return (
    <section className="ov-card">
      <header className="ov-card__h">
        <div>
          <h3>Candidates over time</h3>
          {hasChartData && <span className="shx-small">By {granularity}</span>}
        </div>
        <span className="ad-sp" />
        {hasChartData && (
          <div className="db-tc__legend">
            <span>
              <i style={{ background: "#239B7E" }} />
              Candidates
            </span>
            <span>
              <i style={{ background: "#1F3A4D" }} />
              Hired
            </span>
          </div>
        )}
      </header>
      <div className="ov-card__b">
        {hasChartData ? (
          <div className="db-tc-scroll" role="region" aria-label="Candidates over time chart" tabIndex={0}>
            <div className="db-tc" style={{ minWidth: minChartWidth }}>
              <div className="db-tc__y">
                {yTicks.map((t) => (
                  <span key={t} style={{ bottom: (t / yMax) * 100 + "%" }}>
                    {t}
                  </span>
                ))}
              </div>
              <div className="db-tc__plot">
                {yTicks.slice(1).map((t) => (
                  <div
                    key={t}
                    className="db-tc__grid"
                    style={{ bottom: (t / yMax) * 100 + "%" }}
                  />
                ))}
                <div className="db-tc__cols">
                  {chartPeriods.map((m) => (
                    <div
                      key={m.startDate}
                      className="db-tc__col"
                      role="img"
                      aria-label={m.details}
                      title={m.details}
                    >
                      {m.candidates === 0 && m.hired === 0 ? (
                        <i className="db-tc__empty-dot" aria-hidden="true" />
                      ) : (
                        ([["cand", m.candidates], ["hire", m.hired]] as const).map(([series, count]) => (
                          <div key={series} className="db-tc__barwrap">
                            {count > 0 && (
                              <>
                                <span className="db-tc__val">{count}</span>
                                <i
                                  className={`db-tc__bar db-tc__bar--${series}`}
                                  style={{ height: ready ? Math.max(4, Math.round((count / yMax) * 156)) : 0 }}
                                />
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="db-tc__x">
                {chartPeriods.map((m) => (
                  <span key={m.startDate} className="db-tc__xlabel" title={m.details}>
                    {m.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: "48px 0", textAlign: "center" }}>
            <span className="shx-small">
              No candidates in the selected date range.
            </span>
          </div>
        )}

        <div className="db-tc__types">
          <span className="db-tc__typehead">Applications by job type</span>
          <div className="db-tc__type">
            <span>Full-time</span>
            <b>{candidatesByJobType.fullTime.toLocaleString("en-US")}</b>
            <small>
              {fmtPct(candidatesByJobType.fullTime, totalByType)}
            </small>
          </div>
          <div className="db-tc__type">
            <span>Internship</span>
            <b>
              {candidatesByJobType.internship.toLocaleString("en-US")}
            </b>
            <small>
              {fmtPct(candidatesByJobType.internship, totalByType)}
            </small>
          </div>
        </div>
      </div>
    </section>
  );
}
