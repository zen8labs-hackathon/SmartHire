import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";

type PositionStatusCounts = DashboardOverviewResult["positionStatusCounts"];

const STATUSES: (keyof PositionStatusCounts)[] = [
  "Open",
  "Draft",
  "On hold",
  "Closed",
];
const STATUS_COLORS: Record<keyof PositionStatusCounts, string> = {
  Open: "var(--success)",
  Draft: "var(--neutral-500)",
  "On hold": "var(--z8-green-300)",
  Closed: "var(--danger)",
};

const CENTER = 120;
const RADIUS = 116;
const PERCENT_FORMAT = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});

function piePoint(angle: number, radius: number) {
  return {
    x: CENTER + radius * Math.sin(angle),
    y: CENTER - radius * Math.cos(angle),
  };
}

export function PositionStatusCard({
  counts,
  animationKey,
  ready,
  source,
}: {
  counts: PositionStatusCounts;
  animationKey: string | null;
  ready: boolean;
  source: string;
}) {
  const total = STATUSES.reduce((sum, status) => sum + counts[status], 0);
  const statuses = STATUSES.map((status) => ({
    status,
    count: counts[status],
    share: total > 0 ? counts[status] / total : 0,
    color: STATUS_COLORS[status],
  }));

  const slices = statuses.flatMap((status, index) => {
    if (status.count === 0) return [];
    const offset = statuses
      .slice(0, index)
      .reduce((sum, previous) => sum + previous.count, 0);
    const startAngle = (offset / total) * 2 * Math.PI;
    const endAngle = ((offset + status.count) / total) * 2 * Math.PI;
    const start = piePoint(startAngle, RADIUS);
    const end = piePoint(endAngle, RADIUS);
    const labelRadius = status.share === 1 ? 0 : 74;
    const label = piePoint((startAngle + endAngle) / 2, labelRadius);
    const largeArc = status.share > 0.5 ? 1 : 0;
    const path = `M ${CENTER} ${CENTER} L ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
    return [{ ...status, path, label }];
  });

  return (
    <section className="ov-card">
      <header className="ov-card__h">
        <div>
          <h3>Positions by status</h3>
          <span className="shx-small">
            Current status of drafts created and positions first opened in the
            selected dates.
          </span>
        </div>
      </header>
      <div className="ov-card__b">
        <div className="db-position-status">
          <svg
            className="db-position-status__pie"
            viewBox="0 0 240 240"
            aria-hidden="true"
          >
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="var(--surface-subtle)"
            />
            <g key={animationKey} className={ready ? "db-circle-reveal" : undefined} visibility={ready ? "visible" : "hidden"}>
              {slices.map(({ status, count, share, color, path, label }) => (
                <g key={status}>
                  <title>{`${status}: ${count.toLocaleString("en-US")} · ${PERCENT_FORMAT.format(share)}`}</title>
                  {share === 1 ? (
                    <circle cx={CENTER} cy={CENTER} r={RADIUS} fill={color} />
                  ) : (
                    <path
                      d={path}
                      fill={color}
                      stroke="var(--surface)"
                      strokeWidth={2}
                      strokeLinejoin="round"
                    />
                  )}
                  {share >= 0.09 && (
                    <text
                      className="db-position-status__percent"
                      style={
                        status === "On hold"
                          ? { fill: "var(--foreground)" }
                          : undefined
                      }
                      x={label.x}
                      y={label.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {PERCENT_FORMAT.format(share)}
                    </text>
                  )}
                </g>
              ))}
            </g>
          </svg>
          <ul
            className="db-position-status__legend"
            aria-label="Position counts by status"
          >
            {statuses.map(({ status, count, share, color }) => (
              <li key={status}>
                <span
                  className="db-position-status__swatch"
                  style={{ background: color }}
                  aria-hidden="true"
                />
                <span>{status}</span>
                <span className="db-position-status__values">
                  <strong>{PERCENT_FORMAT.format(share)}</strong>
                  <small>({count.toLocaleString("en-US")})</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
        {total === 0 && (
          <span className="shx-small">
            No positions match the selected filters.
          </span>
        )}
        {source && (
          <span className="shx-small">
            Positions with CVs from {source} in the selected date range.
          </span>
        )}
      </div>
    </section>
  );
}
