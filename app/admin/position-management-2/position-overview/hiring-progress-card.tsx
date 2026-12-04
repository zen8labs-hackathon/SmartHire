import * as React from "react";
import type { Candidate, Job, Stage } from "../data";
import type { CandPreset } from "../candidates";
import { Button, Icon } from "../ext";
import { Card } from "../shared/overview-card";
import { outcome, type getPositionStageMetrics } from "./position-overview-data";

type Style = React.CSSProperties;

export function HiringProgressCard({
  job,
  cands,
  stages: S,
  metrics,
  onFilter,
  onTab,
}: {
  job: Job;
  cands: Candidate[];
  stages: Stage[];
  metrics: ReturnType<typeof getPositionStageMetrics>;
  onFilter: (p: CandPreset) => void;
  onTab: (tab: string) => void;
}) {
  const { idx, keysOf, open, late } = metrics;
  const risk =
    open > 0 && job.daysLeft != null && job.daysLeft <= 14 && late < open;
  const dlTone =
    job.daysLeft == null || !open
      ? "ok"
      : job.daysLeft < 0 || risk
        ? "risk"
        : job.daysLeft <= 14
          ? "warn"
          : "ok";

  return (
    <Card
      title="Hiring progress"
      span={4}
      right={
        job.daysLeft != null && (
          <span
            className={"hc-dl is-" + dlTone}
            title={
              (dlTone === "risk"
                ? "At risk"
                : dlTone === "warn"
                  ? "Deadline close"
                  : "On track") +
              " · Deadline " +
              job.deadline
            }
          >
            <Icon
              name={
                dlTone === "ok"
                  ? "calendar-check"
                  : dlTone === "warn"
                    ? "calendar-clock"
                    : "triangle-alert"
              }
              size={14}
            />
            <b className="sh-num">
              {job.daysLeft < 0
                ? -job.daysLeft + " days overdue"
                : job.daysLeft + " days left"}
            </b>
          </span>
        )
      }
    >
      {cands.length ? (
        <StageColumns
          S={S}
          cands={cands}
          idx={idx}
          keysOf={keysOf}
          onFilter={onFilter}
        />
      ) : (
        <div className="hc-empty">
          <Icon name="file-up" size={20} />
          <span>No CVs in this position yet.</span>
          <Button size="sm" icon="upload" onClick={() => onTab("uploads")}>
            Upload CVs
          </Button>
        </div>
      )}
      <div className="pf__hc">
        <span>Positions</span>
        <div className="ov-prog">
          {Array.from({ length: job.headcount }).map((_, i) => (
            <i
              key={i}
              className={i < job.hired ? "is-on" : ""}
              title={i < job.hired ? "Filled" : "Open"}
            />
          ))}
        </div>
        <span className="sh-num">
          <b>{job.hired}</b> filled · <b>{open}</b> open
        </span>
      </div>
    </Card>
  );
}

const HPC = {
  now: "var(--z8-green-700, #1F6B43)",
  out: "var(--neutral-300, #C5CEC9)",
};
/** Round up to 1/2/5 × 10^k. */
const nice = (v: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, v))));
  return ([1, 2, 5, 10].find((m) => m * p >= v) || 10) * p;
};

/** Stage columns: candidates currently at each stage, split into still in play / dropped out. */
function StageColumns({
  S,
  cands,
  idx,
  keysOf,
  onFilter,
}: {
  S: Stage[];
  cands: Candidate[];
  idx: (c: Candidate) => number;
  keysOf: (s: Stage, subs?: string[]) => string[];
  onFilter: (p: CandPreset) => void;
}) {
  const [tip, setTip] = React.useState<number | null>(null);
  const reached = S.map((_, i) => cands.filter((c) => idx(c) >= i).length);
  // Step rate counts only decided candidates at the previous stage: passed (moved on, or marked passed there) vs dropped out.
  const step = S.map((s, i) => {
    const here = cands
      .filter((c) => c.stage === s.id)
      .map((c) => outcome(s, c.sub));
    const passed =
      (reached[i + 1] || 0) + here.filter((o) => o === "passed").length;
    return {
      passed,
      decided:
        passed +
        here.filter((o) => o === "notpass" || o === "withdrawn").length,
    };
  });
  const cols = S.map((s, i) => {
    const here = cands.filter((c) => c.stage === s.id);
    const isOut = (sub: string) => {
      const o = outcome(s, sub);
      return o === "notpass" || o === "withdrawn";
    };
    const out = here.filter((c) => isOut(c.sub)).length;
    const inSubs = s.subs.filter((x) => !isOut(x));
    const outSubs = s.subs.filter(isOut);
    const now = here.length - out;
    return {
      s,
      i,
      total: here.length,
      now,
      out,
      prev: i ? step[i - 1] : null,
      conv: i
        ? step[i - 1].decided
          ? Math.round((step[i - 1].passed / step[i - 1].decided) * 100)
          : null
        : null,
      segs: [
        ["now", "In this stage now", now, keysOf(s, inSubs)],
        ["out", "Failed or rejected", out, keysOf(s, outSubs)],
      ] as [keyof typeof HPC, string, number, string[]][],
    };
  });
  const yMax = nice(Math.max(1, ...cols.map((c) => c.total)) * 1.12);
  const grid: Style = {
    gridTemplateColumns: `repeat(${S.length},minmax(0,1fr))`,
  };
  return (
    <div className="hpc">
      <div className="hpc__legend">
        <span>
          <i style={{ background: HPC.now }} />
          In this stage now
        </span>
        <span>
          <i style={{ background: HPC.out }} />
          Failed or rejected
        </span>
      </div>
      <div className="hpc__chart">
        <div className="hpc__y">
          {[0, 25, 50, 75, 100].map((t) => (
            <span key={t} className="sh-num" style={{ bottom: t + "%" }}>
              {Math.round((yMax * t) / 100)}
            </span>
          ))}
        </div>
        <div className="hpc__plot">
          {[25, 50, 75, 100].map((t) => (
            <div key={t} className="hpc__grid" style={{ bottom: t + "%" }} />
          ))}
          <div className="hpc__cols" style={grid}>
            {cols.map(({ s, i, total, conv, prev, segs }) => (
              <div
                key={s.id}
                className="hpc__col"
                onMouseEnter={() => setTip(i)}
                onMouseLeave={() => setTip(null)}
              >
                <div
                  className="hpc__bar"
                  style={{ height: (total / yMax) * 100 + "%" }}
                >
                  {segs.map(
                    ([k, l, v, keys]) =>
                      v > 0 && (
                        <button
                          type="button"
                          key={k}
                          aria-label={s.label + " · " + l + ": " + v}
                          style={{
                            height: (v / total) * 100 + "%",
                            background: HPC[k],
                          }}
                          onClick={() => onFilter({ stage: keys })}
                        />
                      ),
                  )}
                  <em className="sh-num">{total}</em>
                </div>
                {tip === i && (
                  <div
                    className="hpc__tip"
                    style={
                      i < S.length / 2
                        ? { left: "calc(50% + 24px)" }
                        : { right: "calc(50% + 24px)" }
                    }
                  >
                    <b>
                      {s.label} · {total} in this stage
                    </b>
                    {segs.map(([k, l, v]) => (
                      <div key={k}>
                        <i style={{ background: HPC[k] }} />
                        {l}
                        <span className="sh-num">{v}</span>
                      </div>
                    ))}
                    {prev && (
                      <p>
                        {conv != null ? conv + "% · " : ""}
                        {prev.passed} of {prev.decided} decided at{" "}
                        {S[i - 1].label} passed
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="hpc__x" style={grid}>
          {cols.map(({ s, conv }) => (
            <div key={s.id} className="hpc__xc">
              {conv != null && (
                <span className="hpc__conv sh-num">
                  <Icon name="arrow-right" size={10} />
                  {conv}%
                </span>
              )}
              <button
                type="button"
                className="hpc__lab"
                style={{ "--stc": s.color } as Style}
                onClick={() => onFilter({ stage: keysOf(s) })}
              >
                <i />
                {s.label}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
