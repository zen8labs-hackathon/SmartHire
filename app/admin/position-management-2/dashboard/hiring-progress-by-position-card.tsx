import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { Badge } from "../ext";
import { ST_TONE } from "../list";

export function HiringProgressByPositionCard({
  positionBreakDown, ready,
}: Pick<DashboardOverviewResult, "positionBreakDown"> & { ready: boolean }) {
  const maxPosHc = Math.max(
    1,
    ...positionBreakDown.map((r) =>
      Math.max(r.headcount, r.hired, r.onboarded),
    ),
  );
  const targetPositions = positionBreakDown.filter(
    ({ status }) => status !== "Closed",
  );
  const filteredTarget = targetPositions.reduce((sum, row) => sum + row.headcount, 0);
  const hiredForTarget = targetPositions.reduce((sum, row) => sum + row.hired, 0);
  const filteredHired = positionBreakDown.reduce((s, r) => s + r.hired, 0);
  const filteredOnboarded = positionBreakDown.reduce(
    (s, r) => s + r.onboarded,
    0,
  );
  const filteredMissing = Math.max(0, filteredTarget - hiredForTarget);
  const filteredPct =
    filteredTarget > 0
      ? Math.round((hiredForTarget / filteredTarget) * 1000) / 10
      : 0;
  const filteredOpenCount = positionBreakDown.filter(
    (r) => r.status === "Open",
  ).length;
  const filteredClosedCount = positionBreakDown.filter(
    (r) => r.status === "Closed",
  ).length;

  return (
    <section className="ov-card">
      <header className="ov-card__h">
        <h3>Hiring progress by position</h3>
        <span className="ad-sp" />
        <span className="shx-small sh-num">
          {positionBreakDown.length}{" "}
          {positionBreakDown.length === 1 ? "position" : "positions"}
        </span>
      </header>
      <div className="ov-card__b">
        {positionBreakDown.length > 0 ? (
          <div className="db-breakdown">
            <div className="db-breakdown__inner">
              <div className="db-breakdown__head">
                <span>Position / Chapter</span>
                <div className="db-breakdown__legend">
                  <span>
                    <i style={{ background: "#C5D0CD" }} />
                    Target
                  </span>
                  <span>
                    <i style={{ background: "#1B8F6A" }} />
                    Hired
                  </span>
                  <span>
                    <i style={{ background: "#233B4D" }} />
                    Onboarded
                  </span>
                </div>
                <span>Status</span>
                <span style={{ textAlign: "center" }}>Remaining</span>
                <span>Completion</span>
              </div>

              {positionBreakDown.map((row) => {
                const [tone, icon] = ST_TONE[row.status];
                const totalSlots = Math.max(
                  row.headcount,
                  row.hired,
                  row.onboarded,
                );
                const segOnboard = row.onboarded;
                const segHiredOnly = Math.max(0, row.hired - row.onboarded);
                const segRemaining = Math.max(
                  0,
                  row.headcount - Math.max(row.hired, row.onboarded),
                );
                const barWidth =
                  totalSlots > 0
                    ? Math.max(
                        4,
                        Math.min(76, (totalSlots / maxPosHc) * 76),
                      )
                    : 0;
                return (
                  <div key={row.jobId} className="db-breakdown__row">
                    <div className="db-breakdown__pos">
                      <b>{row.title}</b>
                      <small>{row.chapter}</small>
                    </div>

                    <div className="db-breakdown__barrow">
                      {totalSlots > 0 && (
                        <span
                          className="db-breakdown__singlebar"
                          title={`Target: ${row.headcount} · Hired: ${row.hired} · Onboarded: ${row.onboarded}`}
                          style={{ width: ready ? barWidth + "%" : "0%" }}
                        >
                          {segOnboard > 0 && (
                            <i
                              style={{
                                width:
                                  (segOnboard / totalSlots) * 100 + "%",
                                background: "#233B4D",
                              }}
                            />
                          )}
                          {segHiredOnly > 0 && (
                            <i
                              style={{
                                width:
                                  (segHiredOnly / totalSlots) * 100 + "%",
                                background: "#1B8F6A",
                              }}
                            />
                          )}
                          {segRemaining > 0 && (
                            <i
                              style={{
                                width:
                                  (segRemaining / totalSlots) * 100 + "%",
                                background: "#C5D0CD",
                              }}
                            />
                          )}
                        </span>
                      )}
                      <span
                        className="db-breakdown__barnum"
                        style={{ marginLeft: totalSlots > 0 ? 8 : 0 }}
                      >
                        <span style={{ color: "var(--muted)" }}>
                          {row.headcount}
                        </span>
                        {" / "}
                        <span style={{ color: "var(--green-700)" }}>
                          {row.hired}
                        </span>
                        {" / "}
                        <span style={{ color: "#233B4D" }}>
                          {row.onboarded}
                        </span>
                      </span>
                    </div>

                    <span>
                      <Badge tone={tone} icon={icon}>
                        {row.status}
                      </Badge>
                    </span>

                    <span className="db-breakdown__missing">
                      {row.remaining}
                    </span>

                    <div className="db-breakdown__done">
                      <b>{row.completionPercentage}%</b>
                      <div className="db-breakdown__prog">
                        <i
                          style={{
                            width: ready
                              ? Math.min(100, row.completionPercentage) +
                                "%"
                              : "0%",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="db-breakdown__foot">
                <span>Total</span>
                <span className="sh-num" style={{ fontSize: 12.5 }}>
                  <span style={{ color: "var(--muted)" }}>
                    {filteredTarget} target
                  </span>
                  {" / "}
                  <span style={{ color: "var(--green-700)" }}>
                    {filteredHired} hired
                  </span>
                  {" / "}
                  <span style={{ color: "#233B4D" }}>
                    {filteredOnboarded} onboarded
                  </span>
                </span>
                <span className="sh-num" style={{ fontSize: 12.5 }}>
                  {filteredOpenCount} open / {filteredClosedCount} closed
                </span>
                <span className="db-breakdown__missing">
                  {filteredMissing}
                </span>
                <span
                  className="sh-num"
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: "var(--green-700)",
                  }}
                >
                  {filteredPct}%
                </span>
              </div>
            </div>
          </div>
        ) : (
          <span className="shx-small">
            No positions match the selected filters.
          </span>
        )}
      </div>
    </section>
  );
}
