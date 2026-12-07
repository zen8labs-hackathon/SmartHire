import { ArrowDown } from "lucide-react";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { fmtPct } from "./format-dashboard-metric";
import styles from "./stage-conversion-indicator.module.css";

export function StageConversionIndicator({
  conversions,
  fromType,
  fromLabel,
  toType,
  toLabel,
}: {
  conversions: DashboardOverviewResult["stageConversions"];
  fromType: string;
  fromLabel: string;
  toType: string;
  toLabel: string;
}) {
  const matches = conversions.filter(
    (row) => row.fromStageType === fromType && row.toStageType === toType && row.entered > 0,
  );
  // Per-stage counts can overlap when one position has multiple matching pairs.
  const canCombine = new Set(matches.map(({ positionId }) => positionId)).size === matches.length;
  const entered = matches.reduce((total, row) => total + row.entered, 0);
  const converted = matches.reduce((total, row) => total + row.converted, 0);
  const percentage = canCombine && entered > 0 ? fmtPct(converted, entered, 1) : null;
  const detail =
    percentage !== null
      ? `${converted.toLocaleString("en-US")} of ${entered.toLocaleString("en-US")} applications moved`
      : "Conversion data unavailable for this stage pair";

  return (
    <li className={styles.indicator} title={`${fromLabel} → ${toLabel}: ${detail}`}>
      <span className="sr-only">{fromLabel} to {toLabel}: </span>
      <ArrowDown size={14} aria-hidden="true" />
      <span className={percentage === null ? styles.unavailable : undefined}>
        {percentage ?? "—"}
      </span>
    </li>
  );
}
