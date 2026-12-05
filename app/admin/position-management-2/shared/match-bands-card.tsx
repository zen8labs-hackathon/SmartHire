import type * as React from "react";
import { Card } from "./overview-card";

export const BAND_L = {
  strong: "Strong match",
  good: "Good match",
  partial: "Partial",
  limited: "Limited",
  review: "Needs manual review",
} as const;

const BAND_C: Record<keyof typeof BAND_L, string> = {
  strong: "var(--green-700)",
  good: "var(--z8-green-500, #2E8B57)",
  partial: "var(--z8-green-300, #7FC29B)",
  limited: "var(--z8-green-100, #D6EDDE)",
  review: "var(--neutral-300, #C5CEC9)",
};

function Bar({
  label,
  v,
  max,
  color,
  onClick,
  ready = true,
}: {
  label: React.ReactNode;
  v: number;
  max: number;
  color?: string;
  onClick?: () => void;
  ready?: boolean;
}) {
  return (
    <button
      type="button"
      className="ov-bar"
      onClick={onClick}
      disabled={!onClick}
    >
      <span className="ov-bar__l">{label}</span>
      <span className="ov-bar__t">
        <i
          style={{
            width: ready
              ? (max ? Math.max(v ? 3 : 0, (v / max) * 100) : 0) + "%"
              : "0%",
            background: color || "var(--green-700)",
          }}
        />
      </span>
      <span className="ov-bar__v sh-num">{v}</span>
    </button>
  );
}

export type MatchBandKey = keyof typeof BAND_L;

export function MatchBandsCard({
  bands,
  unscored = [],
  span,
  onSelectBand,
  onSelectScoring,
  ready = true,
}: {
  bands: readonly (readonly [MatchBandKey, number])[];
  unscored?: readonly (readonly [string, number, string])[];
  span?: number;
  onSelectBand?: (band: MatchBandKey) => void;
  onSelectScoring?: (scoringKey: string) => void;
  ready?: boolean;
}) {
  const maxB = Math.max(1, ...bands.map((b) => b[1]));
  return (
    <Card
      title="Match bands"
      span={span}
      right={<span className="shx-small">One signal, not a ranking</span>}
    >
      {bands.map(([b, k]) => (
        <Bar
          key={b}
          label={BAND_L[b]}
          v={k}
          max={maxB}
          color={BAND_C[b]}
          ready={ready}
          onClick={k && onSelectBand ? () => onSelectBand(b) : undefined}
        />
      ))}
      {unscored.length > 0 && (
        <div className="ov-mini">
          {unscored.map(([l, k, key]) => (
            <button
              type="button"
              key={key}
              className="ov-subchip"
              disabled={!k || !onSelectScoring}
              onClick={onSelectScoring ? () => onSelectScoring(key) : undefined}
            >
              {l} <b className="sh-num">{k}</b>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}
