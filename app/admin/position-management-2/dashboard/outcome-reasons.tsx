import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";

export function OutcomeReasons({
  heading,
  reasons,
}: {
  heading: string;
  reasons: DashboardOverviewResult["rejectionReasons"];
}) {
  return (
    <div className="grid gap-2 border-t border-[var(--border)] pt-3">
      <h4 className="text-[13px] font-semibold">{heading}</h4>
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-x-4 gap-y-1.5">
        {reasons.map(({ reason, count }) => (
          <div key={reason} className="flex justify-between gap-2 text-xs">
            <dt className="text-[var(--fg-2)]">{reason}</dt>
            <dd className="m-0 font-semibold tabular-nums">{count.toLocaleString("en-US")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
