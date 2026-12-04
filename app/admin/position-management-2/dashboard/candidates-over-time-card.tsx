import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { fmtPct } from "./format-dashboard-metric";

function niceMax(v: number): number {
  const safe = Math.max(3, v);
  const p = Math.pow(10, Math.floor(Math.log10(safe)));
  return ([1, 2, 3, 5, 6, 10].find((m) => m * p >= safe) || 10) * p;
}

function formatMonth(ym: string): string {
  const date = new Date(`${ym}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return ym;
  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function CandidatesOverTimeCard({
  candidatesOverTime, candidatesByJobType, ready,
}: Pick<DashboardOverviewResult, "candidatesOverTime" | "candidatesByJobType"> & {
  ready: boolean;
}) {
  const rawMaxTime = Math.max(
    1,
    ...candidatesOverTime.map((m) => m.candidates),
  );
  const yMax = niceMax(rawMaxTime);
  const yTicks = [0, Math.round(yMax / 3), Math.round((2 * yMax) / 3), yMax];

  const totalByType =
    candidatesByJobType.fullTime + candidatesByJobType.internship;

  return (
    <section className="ov-card">
      <header className="ov-card__h">
        <h3>Candidates over time</h3>
        <span className="ad-sp" />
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
      </header>
      <div className="ov-card__b">
        {candidatesOverTime.length > 0 ? (
          <div className="db-tc">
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
                {candidatesOverTime.map((m) => (
                  <div key={m.month} className="db-tc__col">
                    <div className="db-tc__barwrap">
                      <span className="db-tc__val">{m.candidates}</span>
                      <i
                        className="db-tc__bar db-tc__bar--cand"
                        style={{
                          height: ready
                            ? Math.max(
                                m.candidates ? 4 : 0,
                                Math.round((m.candidates / yMax) * 156),
                              ) + "px"
                            : "0px",
                        }}
                      />
                    </div>
                    <div className="db-tc__barwrap">
                      <span className="db-tc__val">{m.hired}</span>
                      <i
                        className="db-tc__bar db-tc__bar--hire"
                        style={{
                          height: ready
                            ? Math.max(
                                m.hired ? 4 : 0,
                                Math.round((m.hired / yMax) * 156),
                              ) + "px"
                            : "0px",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="db-tc__x">
              {candidatesOverTime.map((m) => (
                <span key={m.month} className="db-tc__xlabel">
                  {formatMonth(m.month)}
                </span>
              ))}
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
