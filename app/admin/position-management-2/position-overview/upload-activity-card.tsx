import type { Batch, BatchFile } from "../data";
import { Button } from "../ext";
import { Card } from "../shared/overview-card";

export function UploadActivityCard({
  bs,
  onTab,
}: {
  bs: Batch[];
  onTab: (tab: string, sub?: string) => void;
}) {
  const weeks: [string, number][] = Array.from(
    { length: 6 },
    (_, w) =>
      [
        w ? w + "w ago" : "This wk",
        bs
          .filter((b) => Math.floor(b.ago / 7) === w)
          .reduce((a, b) => a + b.files.length, 0),
      ] as [string, number],
  ).reverse();
  const maxW = Math.max(1, ...weeks.map((w) => w[1]));
  const kinds = (k: BatchFile["kind"]) =>
    bs.reduce((a, b) => a + b.files.filter((f) => f.kind === k).length, 0);

  return (
    <Card
      title="Upload activity"
      span={2}
      top
      right={
        <Button
          size="sm"
          variant="ghost"
          iconRight="arrow-right"
          onClick={() => onTab("uploads", "history")}
        >
          Upload history
        </Button>
      }
      note="CV files uploaded per week, last 6 weeks"
    >
      <div className="ov-weeks">
        {weeks.map(([w, n]) => (
          <div key={w} className="ov-week">
            <span className="sh-num">{n}</span>
            <i style={{ height: (n / maxW) * 64 + "px" }} />
            <small>{w}</small>
          </div>
        ))}
      </div>
      <div className="ov-mini">
        <span className="ov-subchip">
          New candidates <b className="sh-num">{kinds("new")}</b>
        </span>
        <span className="ov-subchip">
          Existing{" "}
          <b className="sh-num">
            {kinds("existing") +
              kinds("dup_job") +
              kinds("same_file") +
              kinds("suspected")}
          </b>
        </span>
        <span className="ov-subchip">
          Failed <b className="sh-num">{kinds("failed")}</b>
        </span>
      </div>
    </Card>
  );
}
