import * as React from "react";
import type { AttentionItem, Job } from "../data";
import type { CandPreset } from "../candidates";
import { Button, Icon } from "../ext";
import { Card } from "../shared/overview-card";
import type { getPositionStageMetrics } from "./position-overview-data";

type Alert = {
  tone: "warn" | "info";
  icon: string;
  text: React.ReactNode;
  go: () => void;
};

export function PositionAlertsCard({
  job,
  att,
  metrics,
  onFilter,
  onTab,
}: {
  job: Job;
  att: AttentionItem[];
  metrics: ReturnType<typeof getPositionStageMetrics>;
  onFilter: (p: CandPreset) => void;
  onTab: (tab: string) => void;
}) {
  const { open, offerS, atOffer, keysOf, first, stale, activeKeys, overSla, stats, scoreErr } = metrics;
  const [allAlerts, setAllAlerts] = React.useState(false);
  const alerts = (
    [
      job.daysLeft != null &&
        open > 0 &&
        offerS && {
          tone: job.daysLeft <= 14 ? "warn" : "info",
          icon: "calendar-clock",
          text: (
            <>
              Deadline in <b>{job.daysLeft} days</b> · {open} of {job.headcount}{" "}
              still open · {atOffer} at {offerS.label}
            </>
          ),
          go: () => onFilter({ stage: keysOf(offerS) }),
        },
      stale.length > 0 && {
        tone: "warn",
        icon: "clock",
        text: (
          <>
            <b>{stale.length}</b> in {first.s.label} for more than 7 days
          </>
        ),
        go: () => onFilter({ stage: activeKeys(first.s) }),
      },
      overSla.length > 0 && {
        tone: "warn",
        icon: "timer",
        text: (
          <>
            <b>{overSla.length}</b> past the stage SLA without a decision
          </>
        ),
        go: () =>
          onFilter({
            stage: stats
              .filter((x) => x.over.length)
              .flatMap((x) => activeKeys(x.s)),
          }),
      },
      scoreErr.length > 0 && {
        tone: "warn",
        icon: "sparkles",
        text: (
          <>
            <b>{scoreErr.length}</b> CV with AI scoring failed
          </>
        ),
        go: () => onFilter({ scoring: ["error"] }),
      },
      att.length > 0 && {
        tone: "info",
        icon: "file-warning",
        text: (
          <>
            <b>{att.length}</b> upload and processing items need attention
          </>
        ),
        go: () => onTab("uploads"),
      },
    ] as (Alert | false | undefined)[]
  ).filter((a): a is Alert => !!a);

  return (
    <Card
      title="Needs your eye"
      span={2}
      top
      right={<span className="shx-small sh-num">{alerts.length}</span>}
    >
      {alerts.length ? (
        <div className="ov-alerts">
          {(allAlerts ? alerts : alerts.slice(0, 3)).map((a, i) => (
            <button
              type="button"
              key={i}
              className={"ov-alert ov-alert--" + a.tone}
              onClick={a.go}
            >
              <Icon name={a.icon} size={16} />
              <span>{a.text}</span>
              <Icon name="chevron-right" size={14} />
            </button>
          ))}
          {alerts.length > 3 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setAllAlerts(!allAlerts)}
            >
              {allAlerts ? "Show less" : "Show all " + alerts.length}
            </Button>
          )}
        </div>
      ) : (
        <span className="shx-small">Nothing stuck right now.</span>
      )}
    </Card>
  );
}
