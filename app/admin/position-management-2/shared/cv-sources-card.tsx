import type * as React from "react";
import { srcInfo } from "../data";
import { Icon } from "../ext";
import { Card } from "./overview-card";

const pct = (a: number, b: number) =>
  b ? Math.round((a / b) * 100) + "%" : "—";

export type CvSourceItem = { src: string | null; n: number; p?: number };

export function CvSourcesCard({
  sources,
  note,
  span,
  onSelect,
  ready = true,
  emptyMessage = "No CV sources yet.",
  showPassed = true,
}: {
  sources: CvSourceItem[];
  note?: React.ReactNode;
  span?: number;
  onSelect?: (source: string) => void;
  ready?: boolean;
  emptyMessage?: string;
  showPassed?: boolean;
}) {
  const maxS = Math.max(1, ...sources.map((s) => s.n));
  return (
    <Card title="CV sources" span={span} note={note}>
      {sources.length > 0 ? (
        sources.map(({ src, n, p }) => {
          const label = src ?? "—";
          const [cls, ic] = srcInfo(label);
          const passed = showPassed ? p : undefined;
          const canSelect = onSelect && src !== null;
          return (
            <button
              type="button"
              key={src === null ? "unlabeled" : `source:${src}`}
              className="ov-src"
              onClick={canSelect ? () => onSelect(src) : undefined}
              disabled={!canSelect}
              style={!canSelect ? { cursor: "default" } : undefined}
              title={
                passed === undefined
                  ? `${label}: ${n} CVs`
                  : `${label}: ${passed} of ${n} passed (${pct(passed, n)})`
              }
            >
              <span className={"src-chip src--" + cls}>
                <Icon name={ic} size={12} />
                {label}
              </span>
              <span className="ov-bar__t">
                <i
                  style={{
                    width: ready ? (n / maxS) * 100 + "%" : "0%",
                    background: "var(--z8-green-200, #ADDABD)",
                  }}
                />
                {passed !== undefined && (
                  <i
                    style={{
                      width: ready ? (passed / maxS) * 100 + "%" : "0%",
                      background: "var(--green-700)",
                      position: "absolute",
                      left: 0,
                      top: 0,
                    }}
                  />
                )}
              </span>
              <span className="sh-num ov-src__v">
                {passed === undefined ? n : `${passed} / ${n}`}
              </span>
            </button>
          );
        })
      ) : (
        <span className="shx-small">{emptyMessage}</span>
      )}
      <div className="ov-legend">
        <span>
          <i style={{ background: "var(--z8-green-200, #ADDABD)" }} />
          Received
        </span>
        {showPassed && (
          <span>
            <i style={{ background: "var(--green-700)" }} />
            Passed
          </span>
        )}
      </div>
    </Card>
  );
}
