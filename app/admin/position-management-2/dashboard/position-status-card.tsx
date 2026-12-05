import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";

type PositionStatusCounts = DashboardOverviewResult["positionStatusCounts"];

const STATUSES: (keyof PositionStatusCounts)[] = [
  "Open",
  "Draft",
  "On hold",
  "Closed",
];

export function PositionStatusCard({
  counts,
  ready,
  source,
}: {
  counts: PositionStatusCounts;
  ready: boolean;
  source: string;
}) {
  const maxCount = Math.max(1, ...Object.values(counts));

  return (
    <section className="ov-card">
      <header className="ov-card__h">
        <div>
          <h3>Positions by status</h3>
          <span className="shx-small">
            Current status of drafts created and positions first opened in the selected dates.
          </span>
        </div>
      </header>
      <div className="ov-card__b">
        <ul className="db-position-status" aria-label="Position counts by status">
          {STATUSES.map((status) => (
            <li
              key={status}
              className="db-position-status__column"
              data-status={status}
            >
              <div className="db-position-status__plot">
                <strong>{counts[status].toLocaleString("en-US")}</strong>
                <span
                  className="db-position-status__bar"
                  style={{ height: ready ? (counts[status] / maxCount) * 112 : 0 }}
                  aria-hidden="true"
                />
              </div>
              <span className="db-position-status__label">{status}</span>
            </li>
          ))}
        </ul>
        {source && (
          <span className="shx-small">
            Positions with CVs from {source} in the selected date range.
          </span>
        )}
      </div>
    </section>
  );
}
