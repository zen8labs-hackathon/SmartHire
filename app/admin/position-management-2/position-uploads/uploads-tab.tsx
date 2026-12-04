import type { AttentionItem, Batch, BatchFile } from "../data";
import { AttentionTab, FilterSelect, type CandHandlers } from "../candidates";
import { Icon, Tabs } from "../ext";
import { UploadBatch } from "./upload-batch";
import { countBatchFiles, KIND, KIND_KEYS } from "./upload-results";
import { useUploadHistory } from "./use-upload-history";

export function UploadsTab({
  h,
  att,
  resolve,
  admin,
  view,
  setView,
  onOpenCand,
  bs,
  histErr,
}: {
  bs: Batch[];
  histErr?: string | null;
  h: CandHandlers;
  att: AttentionItem[];
  resolve: (id: string) => void;
  admin?: boolean;
  view: string;
  setView: (v: string) => void;
  isPool?: boolean;
  onOpenCand: (f: BatchFile, tab?: string) => void;
}) {
  const {
    fKind, setFKind, fBy, setFBy, fSrc, setFSrc, range, setRange,
    openB, fileOk, list, toggleBatch,
  } = useUploadHistory(bs);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="shx-row" style={{ gap: 8, flexWrap: "wrap" }}>
        <Tabs
          variant="segmented"
          value={view}
          onChange={setView}
          tabs={[
            {
              id: "attention",
              label: "Needs attention" + (att.length ? " · " + att.length : ""),
            },
            { id: "history", label: "Upload history" },
          ]}
        />
        {view === "history" && (
          <>
            <span
              style={{ width: 1, height: 20, background: "var(--border)" }}
            />
            <FilterSelect
              label="Result"
              options={KIND_KEYS.map((k) => [k, KIND[k][2]])}
              value={fKind}
              onChange={setFKind}
              count={(k) => bs.reduce((a, b) => a + countBatchFiles(b, k), 0)}
            />
            <FilterSelect
              label="Uploaded by"
              options={[...new Set(bs.map((b) => b.by))].map((x) => [x, x])}
              value={fBy}
              onChange={setFBy}
              count={(k) => bs.filter((b) => b.by === k).length}
            />
            <FilterSelect
              label="Source"
              options={[...new Set(bs.map((b) => b.source))].map((x) => [x, x])}
              value={fSrc}
              onChange={setFSrc}
              count={(k) => bs.filter((b) => b.source === k).length}
            />
            <select
              className="ov-select"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              aria-label="Date range"
            >
              <option value="all">All dates</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </>
        )}
      </div>
      {view === "attention" ? (
        <AttentionTab h={h} items={att} resolve={resolve} admin={admin} />
      ) : (
        <>
          {histErr && (
            <span className="shx-small" style={{ color: "var(--red-700)" }}>
              {histErr}
            </span>
          )}
          <span className="shx-small">
            Each upload batch, how every file was identified and what the system
            did. If a CV matches an application that already exists, it is read
            and scored again and the newest version becomes the one in use;
            older versions stay for comparison.
          </span>
          {list.length ? (
            list.map((batch) => {
              const isOpen = openB.includes(batch.id);
              return (
                <UploadBatch
                  key={batch.id}
                  batch={batch}
                  files={batch.files.filter(fileOk)}
                  isOpen={isOpen}
                  onToggle={() => toggleBatch(batch.id, isOpen)}
                  onOpenCand={onOpenCand}
                />
              );
            })
          ) : (
            <div className="jb-empty">
              <Icon name="filter-x" size={20} />
              <b>No uploads match these filters</b>
            </div>
          )}
        </>
      )}
    </div>
  );
}
