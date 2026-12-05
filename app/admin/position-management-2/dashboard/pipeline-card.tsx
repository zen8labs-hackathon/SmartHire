import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { fmtPct, formatPipelineDetail } from "./format-dashboard-metric";
import { getPipelineStageDisplay } from "./pipeline-stage-display";

export function PipelineCard({
  pipeline,
  pipelineSummary,
  positionLabel,
  pipelineTooltipId,
  ready,
}: Pick<DashboardOverviewResult, "pipeline" | "pipelineSummary"> & {
  positionLabel: string;
  pipelineTooltipId: string;
  ready: boolean;
}) {
  const visibleStages = pipeline.filter(
    ({ stageType }) => stageType !== "none",
  );
  const pipelineStatusScale = Math.max(
    pipelineSummary.inProgress,
    pipelineSummary.rejected,
  );

  return (
    <section className="ov-card">
      <header className="ov-card__h">
        <div>
          <h3>Pipeline</h3>
          <span className="shx-small">
            Interviews, probation and offers · {positionLabel}
          </span>
        </div>
      </header>
      <div className="ov-card__b" style={{ gap: 12 }}>
        <ul className="db-pipeline" aria-label="Interview, probation and offer breakdowns">
          {visibleStages.map((stage) => {
            const { stageType, details } = stage;
            const { label, total, unit, segments } = getPipelineStageDisplay(stage);
            const hasTooltip = details.length > 0;
            const tooltipId = `${pipelineTooltipId}-${stageType}`;

            return (
              <li
                key={stageType}
                className="db-pipeline__row"
                tabIndex={hasTooltip ? 0 : undefined}
                aria-describedby={hasTooltip ? tooltipId : undefined}
              >
                <span className="db-pipeline__label">{label}</span>
                <span className="db-pipeline__track" aria-hidden="true">
                  <span
                    className="db-pipeline__fill"
                    style={{ width: ready && total > 0 ? "100%" : "0%" }}
                  >
                    {segments.map((segment) => (
                      <i
                        key={segment.label}
                        className="db-pipeline__segment"
                        data-tone={segment.tone}
                        style={{
                          width: ready ? fmtPct(segment.count, total, 2) : "0%",
                        }}
                      />
                    ))}
                  </span>
                </span>
                <span className="db-pipeline__count" title={formatPipelineDetail(total, unit)}>
                  {total.toLocaleString("en-US")}
                </span>
                {hasTooltip && (
                  <div
                    id={tooltipId}
                    className="db-pipeline__tooltip"
                    role="tooltip"
                  >
                    <strong>{label}</strong>
                    {details.map(({ label: detailLabel, count, unit }) => {
                      const tone = segments.find(({ label }) => label === detailLabel)?.tone;
                      return (
                        <div key={detailLabel}>
                          {tone && (
                            <i
                              className="db-pipeline__key"
                              data-tone={tone}
                              aria-hidden="true"
                            />
                          )}
                          {detailLabel} · {formatPipelineDetail(count, unit)}
                        </div>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {pipelineSummary.unresolved > 0 && (
          <p className="shx-small">
            Stage unavailable for{" "}
            {formatPipelineDetail(pipelineSummary.unresolved)}.
          </p>
        )}

        <div className="db-pipe-stats">
          <div className="db-pipe-stat">
            <small>In progress</small>
            <b>{pipelineSummary.inProgress.toLocaleString("en-US")}</b>
            <div className="db-pipe-stat__bar">
              <i
                style={{
                  width: ready
                    ? fmtPct(pipelineSummary.inProgress, pipelineStatusScale)
                    : "0%",
                  background: "var(--green-700)",
                }}
              />
            </div>
          </div>
          <div className="db-pipe-stat">
            <small>Rejected</small>
            <b>{pipelineSummary.rejected.toLocaleString("en-US")}</b>
            <div className="db-pipe-stat__bar">
              <i
                style={{
                  width: ready
                    ? fmtPct(pipelineSummary.rejected, pipelineStatusScale)
                    : "0%",
                  background: "#C26D2D",
                }}
              />
            </div>
          </div>
          <div className="db-pipe-stat">
            <small>Hire rate</small>
            <b>{pipelineSummary.hireRate}%</b>
            <div className="db-pipe-stat__bar">
              <i
                style={{
                  width: ready
                    ? Math.min(100, pipelineSummary.hireRate) + "%"
                    : "0%",
                  background: "#1F3A4D",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
