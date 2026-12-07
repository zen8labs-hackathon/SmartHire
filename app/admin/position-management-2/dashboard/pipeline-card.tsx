import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { fmtPct, formatPipelineDetail } from "./format-dashboard-metric";
import { getPipelineStageDisplay } from "./pipeline-stage-display";
import { StageConversionIndicator } from "./stage-conversion-indicator";
import { OutcomeReasons } from "./outcome-reasons";

const VISIBLE_STAGE_TYPES = ["schedule", "offer", "probation"];

export function PipelineCard({
  pipeline,
  pipelineSummary,
  stageConversions,
  rejectionReasons,
  positionLabel,
  pipelineTooltipId,
  ready,
}: Pick<DashboardOverviewResult, "pipeline" | "pipelineSummary" | "stageConversions" | "rejectionReasons"> & {
  positionLabel: string;
  pipelineTooltipId: string;
  ready: boolean;
}) {
  const stagesByType = new Map(pipeline.map((stage) => [stage.stageType, stage]));
  const visibleStages = VISIBLE_STAGE_TYPES.flatMap((type) => {
    const stage = stagesByType.get(type);
    return stage ? [stage] : [];
  });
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
            Interviews, offers and probation · {positionLabel}
          </span>
        </div>
      </header>
      <div className="ov-card__b" style={{ gap: 12 }}>
        <ul className="db-pipeline" aria-label="Pipeline stages and conversion rates">
          {visibleStages.flatMap((stage, index) => {
            const { stageType, details } = stage;
            const { label, total, value, resultLabel, emptyLabel } =
              getPipelineStageDisplay(stage);
            const hasTooltip = details.length > 0;
            const tooltipId = `${pipelineTooltipId}-${stageType}`;
            const nextStage = visibleStages[index + 1];

            const row = (
              <li
                key={stageType}
                className="db-pipeline__row"
                tabIndex={hasTooltip ? 0 : undefined}
                aria-describedby={hasTooltip ? tooltipId : undefined}
              >
                <span className="db-pipeline__label">
                  {label}
                  <small className="shx-small" style={{ display: "block" }}>
                    {total > 0 ? resultLabel : emptyLabel}
                  </small>
                </span>
                <span className="db-pipeline__track" aria-hidden="true">
                  <span
                    className="db-pipeline__fill"
                    data-tone="success"
                    style={{
                      width: ready ? fmtPct(Math.min(value, total), total, 2) : "0%",
                    }}
                  />
                </span>
                <span className="db-pipeline__count">
                  {total > 0
                    ? `${value.toLocaleString("en-US")} / ${total.toLocaleString("en-US")}`
                    : "—"}
                </span>
                {hasTooltip && (
                  <div
                    id={tooltipId}
                    className="db-pipeline__tooltip"
                    role="tooltip"
                  >
                    <strong>{label}</strong>
                    {details.map(({ label: detailLabel, count, unit }) => (
                      <div key={detailLabel}>
                        {detailLabel} · {formatPipelineDetail(count, unit)}
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
            if (!nextStage) return [row];

            return [
              row,
              <StageConversionIndicator
                key={`${stageType}-conversion`}
                conversions={stageConversions}
                fromType={stageType}
                fromLabel={label}
                toType={nextStage.stageType}
                toLabel={nextStage.stage}
              />,
            ];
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
        <OutcomeReasons heading="Rejection reasons" reasons={rejectionReasons} />
      </div>
    </section>
  );
}
