"use client";

import React from "react";
import {
  Icon,
  Button,
  Badge,
  Banner,
  Select,
  Input,
  MatchBand,
  Avatar,
  type BandKey,
} from "./ext";
import { Pop } from "./shell";
import { srcInfo, type Role } from "./data";
import {
  defaultOverviewFilters,
  computeOverviewData,
  getVisiblePositionsForRole,
  getCascadingPositionOptions,
  formatDateDdMmYyyy,
  formatVnTimestamp,
  isoDayOffset,
  MOCK_CHAPTERS,
  MOCK_RECRUITERS,
  MOCK_SOURCES,
  type OverviewFilters,
  type OverviewComputed,
  type PipelineColumnStat,
  type PrototypeScenario,
  type StageTypeKey,
} from "./overview-mock";
import { ExportReportDialog } from "./export-report-dialog";

const SCENARIO_LABELS: { id: PrototypeScenario; label: string }[] = [
  { id: "normal", label: "Normal data" },
  { id: "empty", label: "Empty (no matches)" },
  { id: "insufficient_offer", label: "Insufficient offer data" },
  { id: "permission_changed", label: "Permission error (on export)" },
  { id: "preview_error", label: "Preview render error" },
  { id: "export_error", label: "PDF export error" },
];

const BAND_COLORS: Record<BandKey, string> = {
  strong: "var(--z8-green-700, #075F32)",
  good: "var(--z8-green-500, #1F8A4D)",
  partial: "#C98816",
  limited: "#D9534F",
  review: "#888888",
};

type MultiOpt = { value: string; label: string; hint?: string };

type SubViewKey =
  | "funnel"
  | "recruiters"
  | "sources"
  | "quality"
  | "timing"
  | "positions"
  | "evidence";

/**
 * Reusable multi-select filter popover with inline search, clear, and select-all.
 */
function MultiFilterPopover({
  label,
  options,
  value,
  onChange,
  searchable = false,
  note,
}: {
  label: string;
  options: MultiOpt[];
  value: string[];
  onChange: (next: string[]) => void;
  searchable?: boolean;
  note?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");

  const filtered = React.useMemo(() => {
    if (!searchable || !q.trim()) return options;
    const term = q.trim().toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(term) ||
        (o.hint && o.hint.toLowerCase().includes(term)),
    );
  }, [options, searchable, q]);

  const toggle = (v: string) => {
    if (value.includes(v)) {
      onChange(value.filter((x) => x !== v));
    } else {
      onChange([...value, v]);
    }
  };

  const count = value.length;
  const btnLabel =
    count === 0 ? label : count === 1 ? `${label} (1)` : `${label} (${count})`;

  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <button
        type="button"
        className={`jb-fchip${count > 0 ? " is-on" : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{btnLabel}</span>
        <Icon name="chevron-down" size={12} />
      </button>
      <Pop
        open={open}
        onClose={() => {
          setOpen(false);
          setQ("");
        }}
        top={34}
        width={280}
      >
        <div className="jb-fpop" style={{ width: 280, padding: 8 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "4px 8px 8px",
              borderBottom: "1px solid var(--border)",
              marginBottom: 6,
            }}
          >
            <b style={{ fontSize: 13, color: "var(--foreground)" }}>{label}</b>
            {count > 0 && (
              <button
                type="button"
                className="jb-textlink"
                style={{ fontSize: 12 }}
                onClick={() => onChange([])}
              >
                Clear
              </button>
            )}
          </div>

          {searchable && (
            <div style={{ padding: "0 4px 8px" }}>
              <Input
                size="sm"
                icon="search"
                placeholder={`Search ${label.toLowerCase()}…`}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                autoFocus
              />
            </div>
          )}

          <div style={{ maxHeight: 220, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
            {filtered.length === 0 ? (
              <span style={{ fontSize: 12, color: "var(--muted)", padding: "12px 8px", textAlign: "center" }}>
                No matches found.
              </span>
            ) : (
              filtered.map((opt) => {
                const checked = value.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 8px",
                      borderRadius: 4,
                      fontSize: 13,
                      cursor: "pointer",
                      background: checked ? "var(--surface-subtle)" : "transparent",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(opt.value)}
                      style={{ cursor: "pointer" }}
                    />
                    <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {opt.label}
                    </span>
                    {opt.hint && (
                      <span style={{ fontSize: 11, color: "var(--muted)", flexShrink: 0 }}>
                        {opt.hint}
                      </span>
                    )}
                  </label>
                );
              })
            )}
          </div>

          {note && (
            <div
              style={{
                padding: "8px 8px 4px",
                marginTop: 6,
                borderTop: "1px solid var(--border)",
                fontSize: 11,
                color: "var(--muted)",
                lineHeight: 1.35,
              }}
            >
              {note}
            </div>
          )}
        </div>
      </Pop>
    </span>
  );
}

/**
 * 4-column Pipeline chart with interactive hover tooltip per column (spec §1.4.2).
 */
function PipelineStageTypeChart({
  columns,
  insufficientOffer,
}: {
  columns: PipelineColumnStat[];
  insufficientOffer: boolean;
}) {
  const [hovered, setHovered] = React.useState<StageTypeKey | null>(null);
  const maxVal = Math.max(1, ...columns.map((c) => c.count));

  return (
    <div className="pmo-pipe-chart">
      {/* Y-axis tick marks */}
      <div className="hpc__y" style={{ height: 160 }}>
        <span style={{ top: "0%" }}>{maxVal}</span>
        <span style={{ top: "50%" }}>{Math.round(maxVal / 2)}</span>
        <span style={{ top: "100%" }}>0</span>
      </div>

      <div style={{ position: "relative" }}>
        {/* Plot area with gridlines */}
        <div className="hpc__plot" style={{ height: 160 }}>
          <div className="hpc__grid" style={{ top: "0%" }} />
          <div className="hpc__grid" style={{ top: "50%" }} />

          <div className="pmo-pipe-cols">
            {columns.map((col) => {
              const hPct = Math.round((col.count / maxVal) * 100);
              const isHovered = hovered === col.stageType;
              return (
                <div
                  key={col.stageType}
                  className="hpc__col"
                  onMouseEnter={() => setHovered(col.stageType)}
                  onMouseLeave={() => setHovered(null)}
                  style={{ cursor: "pointer" }}
                >
                  <div
                    className="hpc__bar"
                    style={{
                      height: `${Math.max(col.count ? 6 : 0, hPct)}%`,
                      background: isHovered
                        ? "var(--green-800, #0B3D22)"
                        : "var(--green-700, #075F32)",
                    }}
                  >
                    <em>{col.count}</em>
                  </div>

                  {/* Progressive-disclosure hover tooltip */}
                  {isHovered && (
                    <div
                      className="hpc__tip"
                      style={{
                        top: 8,
                        left:
                          col.stageType === "offer" || col.stageType === "probation"
                            ? "auto"
                            : "50%",
                        right:
                          col.stageType === "offer" || col.stageType === "probation"
                            ? 0
                            : "auto",
                        transform:
                          col.stageType === "offer" || col.stageType === "probation"
                            ? "none"
                            : "translateX(-50%)",
                        zIndex: 10,
                        width: 230,
                      }}
                    >
                      <b>{col.label}</b>
                      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4 }}>
                        {col.count} active applications
                      </div>

                      {col.stageType === "none" && col.noneBreakdown && (
                        <div>
                          {col.noneBreakdown.length === 0 ? (
                            <span>No applications</span>
                          ) : (
                            col.noneBreakdown.map((b) => (
                              <div key={b.stageName} style={{ display: "flex", justifyContent: "space-between", width: "100%", padding: "2px 0" }}>
                                <span>{b.stageName}</span>
                                <b className="sh-num">{b.count}</b>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {col.stageType === "schedule" && (
                        <div style={{ display: "flex", justifyContent: "space-between", width: "100%" }}>
                          <span>Completed interviews:</span>
                          <b className="sh-num">{col.completedInterviews ?? 0}</b>
                        </div>
                      )}

                      {col.stageType === "offer" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 2, width: "100%" }}>
                          {insufficientOffer ? (
                            <span style={{ color: "var(--muted)", fontStyle: "italic" }}>
                              No offer data recorded in date range.
                            </span>
                          ) : (
                            <>
                              <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span>Offers sent:</span>
                                <b className="sh-num">{col.offers?.sent ?? 0}</b>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span>Accepted:</span>
                                <b className="sh-num" style={{ color: "var(--green-700)" }}>
                                  {col.offers?.accepted ?? 0}
                                </b>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span>Declined:</span>
                                <b className="sh-num" style={{ color: "var(--danger)" }}>
                                  {col.offers?.declined ?? 0}
                                </b>
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {col.stageType === "probation" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 2, width: "100%" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>In progress:</span>
                            <b className="sh-num">{col.probation?.inProgress ?? 0}</b>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Passed probation:</span>
                            <b className="sh-num" style={{ color: "var(--green-700)" }}>
                              {col.probation?.passed ?? 0}
                            </b>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* X-axis labels */}
        <div className="pmo-pipe-x">
          {columns.map((c) => (
            <div key={c.stageType} className="pmo-pipe-xlab" title={c.label}>
              {c.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Loading skeleton */
function OverviewSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="pmo-hero-kpis">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="pmo-kpi jb-skel" style={{ height: 110 }} />
        ))}
      </div>
      <div className="pmo-sub-kpis jb-skel" style={{ height: 50 }} />
      <div className="ov-card jb-skel" style={{ height: 320 }} />
    </div>
  );
}

export function PositionsOverviewTab({
  user,
  onToast,
}: {
  user: Role;
  onToast?: (title: string, body?: string, icon?: string) => void;
}) {
  const [draft, setDraft] = React.useState<OverviewFilters>(() =>
    defaultOverviewFilters(),
  );
  const [applied, setApplied] = React.useState<OverviewFilters>(() =>
    defaultOverviewFilters(),
  );
  const [loading, setLoading] = React.useState(false);
  const [scenario, setScenario] = React.useState<PrototypeScenario>("normal");
  const [exportOpen, setExportOpen] = React.useState(false);
  const [activeView, setActiveView] = React.useState<SubViewKey>("funnel");
  const [evidenceQuery, setEvidenceQuery] = React.useState("");
  const [evidenceStageFilter, setEvidenceStageFilter] = React.useState<string>("all");
  const filterBarRef = React.useRef<HTMLDivElement>(null);

  const today = React.useMemo(() => isoDayOffset(0), []);

  // Inline Date range validation (P-03)
  const dateError = React.useMemo(() => {
    if (!draft.dateFrom || !draft.dateTo) {
      return "Both start date and end date are required.";
    }
    if (draft.dateFrom > draft.dateTo) {
      return "Start date cannot be after end date.";
    }
    if (draft.dateTo > today) {
      return "End date cannot be in the future.";
    }
    return null;
  }, [draft.dateFrom, draft.dateTo, today]);

  const isDirty = React.useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(applied),
    [draft, applied],
  );

  // P-01 visible positions & cascading P-02 dropdown options
  const visiblePositions = React.useMemo(
    () => getVisiblePositionsForRole(user),
    [user],
  );

  const positionOptions = React.useMemo<MultiOpt[]>(
    () =>
      getCascadingPositionOptions(visiblePositions, draft).map((p) => ({
        value: p.id,
        label: p.title,
        hint: `#${p.code} · ${p.status}`,
      })),
    [visiblePositions, draft],
  );

  const chapterOptions = React.useMemo<MultiOpt[]>(() => {
    const allowedChapterIds = new Set(
      visiblePositions.flatMap((p) => p.chapterIds),
    );
    return MOCK_CHAPTERS.filter((c) => allowedChapterIds.has(c.id)).map((c) => ({
      value: c.id,
      label: c.name,
    }));
  }, [visiblePositions]);

  const recruiterOptions = React.useMemo<MultiOpt[]>(() => {
    const usedIds = new Set(visiblePositions.flatMap((p) => p.recruiterIds));
    return MOCK_RECRUITERS.filter((r) => usedIds.has(r.id)).map((r) => ({
      value: r.id,
      label: r.name,
      hint: r.title,
    }));
  }, [visiblePositions]);

  const sourceOptions = React.useMemo<MultiOpt[]>(
    () => MOCK_SOURCES.map((s) => ({ value: s, label: s })),
    [],
  );

  const updateDraft = (patch: Partial<OverviewFilters>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      const validIds = new Set(
        getCascadingPositionOptions(visiblePositions, next).map((p) => p.id),
      );
      return {
        ...next,
        positionIds: next.positionIds.filter((id) => validIds.has(id)),
      };
    });
  };

  const applyFilters = (nextFilters: OverviewFilters = draft) => {
    if (dateError && nextFilters === draft) return;
    setLoading(true);
    window.setTimeout(() => {
      setApplied(nextFilters);
      setLoading(false);
    }, 220);
  };

  const handleRefresh = () => {
    const reset = defaultOverviewFilters();
    setDraft(reset);
    setScenario("normal");
    applyFilters(reset);
  };

  const data: OverviewComputed = React.useMemo(
    () => computeOverviewData(applied, user, scenario),
    [applied, user, scenario],
  );

  // Filter evidence rows (called before any early return)
  const filteredEvidence = React.useMemo(() => {
    return data.evidenceRows.filter((r) => {
      if (evidenceStageFilter !== "all" && r.stageType !== evidenceStageFilter) {
        return false;
      }
      if (evidenceQuery.trim()) {
        const q = evidenceQuery.toLowerCase();
        return (
          r.candidateName.toLowerCase().includes(q) ||
          r.positionTitle.toLowerCase().includes(q) ||
          r.source.toLowerCase().includes(q) ||
          r.recruiterName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.evidenceRows, evidenceStageFilter, evidenceQuery]);

  if (user.key === "iv") {
    return (
      <Banner tone="neutral" icon="lock" title="Overview is not available for your role">
        Overview and Export report are available to HR, Admin, Chapter Head, and Recruiter within their permitted positions.
      </Banner>
    );
  }

  const maxSource = Math.max(1, ...data.cvSources.map((s) => s.count));
  const maxBand = Math.max(1, ...data.matchBands.map((b) => b.count));

  // Build applied filter chips
  const chName = new Map(MOCK_CHAPTERS.map((c) => [c.id, c.name]));
  const recName = new Map(MOCK_RECRUITERS.map((r) => [r.id, r.name]));
  const posName = new Map(visiblePositions.map((p) => [p.id, `#${p.code} ${p.title}`]));

  const chips: { key: string; text: string; clear: () => void }[] = [];
  if (applied.chapterIds.length) {
    const firstTwo = applied.chapterIds.slice(0, 2).map((id) => chName.get(id) ?? id);
    const extra = applied.chapterIds.length - firstTwo.length;
    chips.push({
      key: "chapters",
      text: `Chapter: ${firstTwo.join(", ")}${extra > 0 ? ` +${extra} more` : ""}`,
      clear: () => {
        const next = { ...applied, chapterIds: [] };
        setDraft(next);
        applyFilters(next);
      },
    });
  }
  if (applied.positionIds.length) {
    const firstOne = applied.positionIds.slice(0, 1).map((id) => posName.get(id) ?? id);
    const extra = applied.positionIds.length - firstOne.length;
    chips.push({
      key: "positions",
      text: `Position: ${firstOne[0]}${extra > 0 ? ` +${extra} more` : ""}`,
      clear: () => {
        const next = { ...applied, positionIds: [] };
        setDraft(next);
        applyFilters(next);
      },
    });
  }
  if (applied.jobType !== "all") {
    chips.push({
      key: "jobType",
      text: `Type: ${applied.jobType === "full_time" ? "Full-time" : "Internship"}`,
      clear: () => {
        const next = { ...applied, jobType: "all" as const };
        setDraft(next);
        applyFilters(next);
      },
    });
  }
  if (applied.sources.length) {
    const firstTwo = applied.sources.slice(0, 2);
    const extra = applied.sources.length - firstTwo.length;
    chips.push({
      key: "sources",
      text: `Source: ${firstTwo.join(", ")}${extra > 0 ? ` +${extra} more` : ""}`,
      clear: () => {
        const next = { ...applied, sources: [] };
        setDraft(next);
        applyFilters(next);
      },
    });
  }
  if (applied.recruiterIds.length) {
    const firstTwo = applied.recruiterIds.slice(0, 2).map((id) => recName.get(id) ?? id);
    const extra = applied.recruiterIds.length - firstTwo.length;
    chips.push({
      key: "recruiters",
      text: `Recruiter: ${firstTwo.join(", ")}${extra > 0 ? ` +${extra} more` : ""}`,
      clear: () => {
        const next = { ...applied, recruiterIds: [] };
        setDraft(next);
        applyFilters(next);
      },
    });
  }

  return (
    <div className="pmo-wrap">
      {/* Toolbar & 6 Filters */}
      <div className="pmo-toolbar" ref={filterBarRef} tabIndex={-1}>
        <div className="pmo-filters">
          <MultiFilterPopover
            label="Chapter"
            options={chapterOptions}
            value={draft.chapterIds}
            onChange={(chapterIds) => updateDraft({ chapterIds })}
          />
          <MultiFilterPopover
            label="Position"
            searchable
            options={positionOptions}
            value={draft.positionIds}
            onChange={(positionIds) => updateDraft({ positionIds })}
          />
          <Select
            size="sm"
            aria-label="Job type"
            value={draft.jobType}
            onChange={(e) =>
              updateDraft({
                jobType: e.target.value as OverviewFilters["jobType"],
              })
            }
            options={[
              { value: "all", label: "All types" },
              { value: "full_time", label: "Full-time" },
              { value: "internship", label: "Internship" },
            ]}
            style={{ width: 136 }}
          />
          <MultiFilterPopover
            label="Source"
            options={sourceOptions}
            value={draft.sources}
            onChange={(sources) => updateDraft({ sources })}
          />
          <MultiFilterPopover
            label="Recruiter"
            searchable
            options={recruiterOptions}
            value={draft.recruiterIds}
            onChange={(recruiterIds) => updateDraft({ recruiterIds })}
            note="Total CV & CV sources count files uploaded by selected recruiter(s)."
          />
          <span
            style={{
              display: "inline-flex",
              gap: 6,
              alignItems: "center",
              fontSize: 12,
              color: "var(--muted)",
            }}
          >
            Date range
            <Input
              size="sm"
              type="date"
              aria-label="Overview start date"
              value={draft.dateFrom}
              max={today}
              onChange={(e) => updateDraft({ dateFrom: e.target.value })}
              style={{ width: 138 }}
            />
            –
            <Input
              size="sm"
              type="date"
              aria-label="Overview end date"
              value={draft.dateTo}
              max={today}
              onChange={(e) => updateDraft({ dateTo: e.target.value })}
              style={{ width: 138 }}
            />
          </span>

          <span className="shx-sp" />

          <Button
            size="sm"
            variant="secondary"
            icon="rotate-ccw"
            disabled={loading}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={loading || !!dateError}
            aria-busy={loading}
            onClick={() => applyFilters()}
          >
            {isDirty && <span className="pmo-dot-dirty" title="Unapplied filter changes" />}
            {loading ? "Applying…" : "Apply"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon="download"
            disabled={loading}
            onClick={() => setExportOpen(true)}
          >
            Export report
          </Button>
        </div>

        {dateError && (
          <span className="sh-field__error" role="alert">
            {dateError}
          </span>
        )}

        <div className="pmo-chips">
          <span className="shx-small">
            Showing{" "}
            <b className="sh-num" style={{ color: "var(--foreground)" }}>
              {data.matchedPositionCount}
            </b>{" "}
            of {data.visiblePositionCount} permitted positions ·{" "}
            <span className="sh-num">
              {formatDateDdMmYyyy(applied.dateFrom)} – {formatDateDdMmYyyy(applied.dateTo)} (UTC+7)
            </span>{" "}
            · As-of snapshot:{" "}
            <span className="sh-num">{formatVnTimestamp(data.snapshotAt)}</span>
          </span>
          {chips.map((c) => (
            <span key={c.key} className="jb-achip">
              <span>{c.text}</span>
              <button
                type="button"
                aria-label={`Remove ${c.text}`}
                onClick={c.clear}
              >
                <Icon name="x" size={12} />
              </button>
            </span>
          ))}
          {chips.length > 0 && (
            <button
              type="button"
              className="jb-textlink"
              style={{ fontSize: 12 }}
              onClick={handleRefresh}
            >
              Reset all
            </button>
          )}
        </div>
      </div>

      {isDirty && !dateError && (
        <Banner
          tone="info"
          icon="info"
          action={
            <Button size="sm" onClick={() => applyFilters()}>
              Apply filters
            </Button>
          }
        >
          You have unapplied filter changes. Overview numbers and Export report use your last applied filters.
        </Banner>
      )}

      {loading ? (
        <OverviewSkeleton />
      ) : data.matchedPositionCount === 0 ? (
        <div className="jb-empty">
          <Icon name="filter-x" size={24} />
          <b>No data for the selected filters</b>
          <span className="shx-small">
            Try clearing one or more filters, or reset back to the default 30-day window.
          </span>
          <Button size="sm" variant="secondary" icon="rotate-ccw" onClick={handleRefresh}>
            Reset filters
          </Button>
        </div>
      ) : (
        <>
          {/* Executive KPI Scorecard: 4 Hero KPI Cards */}
          <div className="pmo-hero-kpis">
            <section className="pmo-kpi">
              <div className="pmo-kpi__top">
                <span>Total CV Intake</span>
                <Icon name="file-up" size={16} />
              </div>
              <div className="pmo-kpi__val sh-num">{data.kpis.totalCv}</div>
              <div style={{ display: "flex", gap: 6, margin: "2px 0 4px" }}>
                <span className="pmo-pill pmo-pill--good">
                  {data.kpis.validCvCount} Valid ({data.kpis.totalCv ? Math.round((data.kpis.validCvCount / data.kpis.totalCv) * 100) : 0}%)
                </span>
                <span className="pmo-pill">
                  {data.kpis.duplicateCvCount} Duplicates
                </span>
              </div>
              <div className="pmo-kpi__meta">
                CV files received in date range
                {applied.recruiterIds.length > 0 ? " (by selected recruiters)" : ""}
              </div>
            </section>

            <section className="pmo-kpi">
              <div className="pmo-kpi__top">
                <span>Total Candidates</span>
                <Icon name="users" size={16} />
              </div>
              <div className="pmo-kpi__val sh-num">{data.kpis.totalCandidates}</div>
              <div style={{ display: "flex", gap: 6, margin: "2px 0 4px" }}>
                <span className="pmo-pill">
                  {data.kpis.totalApplications} Applications
                </span>
                <span className="pmo-pill">
                  {data.kpis.totalCandidates ? (data.kpis.totalApplications / data.kpis.totalCandidates).toFixed(2) : "1.00"} apps / cand
                </span>
              </div>
              <div className="pmo-kpi__meta">
                Unique individuals added to positions in date range
              </div>
            </section>

            <section className="pmo-kpi">
              <div className="pmo-kpi__top">
                <span>Active Pipeline</span>
                <Icon name="layers" size={16} />
              </div>
              <div className="pmo-kpi__val sh-num">
                {data.kpis.applicationsInProgress}
              </div>
              <div style={{ display: "flex", gap: 6, margin: "2px 0 4px" }}>
                <span className="pmo-pill pmo-pill--good">
                  {data.kpis.passedScreening} Screened ({data.kpis.screeningPassRate}%)
                </span>
                {data.kpis.agedBacklogCount > 0 ? (
                  <span className="pmo-pill pmo-pill--warn">
                    {data.kpis.agedBacklogCount} Overdue &gt;14d
                  </span>
                ) : (
                  <span className="pmo-pill pmo-pill--good">SLA On-track</span>
                )}
              </div>
              <div className="pmo-kpi__meta">
                Active applications in pipeline at snapshot
              </div>
            </section>

            <section className="pmo-kpi">
              <div className="pmo-kpi__top">
                <span>Offers & Hires</span>
                <Icon name="award" size={16} />
              </div>
              <div className="pmo-kpi__val sh-num">
                {data.insufficientOfferData ? "—" : `${data.kpis.offersAccepted} / ${data.kpis.offersSent}`}
              </div>
              <div style={{ display: "flex", gap: 6, margin: "2px 0 4px" }}>
                <span className="pmo-pill pmo-pill--good">
                  {data.insufficientOfferData ? "No data" : `${data.kpis.offerAcceptanceRate}% Acceptance`}
                </span>
                <span className="pmo-pill">
                  {data.kpis.hiredCount} Hired
                </span>
              </div>
              <div className="pmo-kpi__meta">
                Offers accepted vs sent in date range
              </div>
            </section>
          </div>

          {/* Secondary Operational Metrics Bar */}
          <div className="pmo-sub-kpis">
            <div className="pmo-sub-kpi">
              <Icon name="check-circle" size={16} />
              <span>
                Interviews Completed: <b className="sh-num">{data.kpis.completedInterviews}</b> sessions ({data.kpis.interviewPassRate}% pass)
              </span>
            </div>
            <div className="pmo-sub-kpi">
              <Icon name="clock" size={16} />
              <span>
                Avg. Process Velocity: <b className="sh-num">{data.kpis.avgDaysPerStage}</b> days / stage
              </span>
            </div>
            <div className="pmo-sub-kpi">
              <Icon name="target" size={16} />
              <span>
                Headcount Target: <b className="sh-num">{data.kpis.totalHeadcountFilled} / {data.kpis.totalHeadcountTarget}</b> filled ({data.kpis.headcountProgressPct}%)
              </span>
            </div>
          </div>

          {/* Sub-view Navigation Tabs */}
          <div className="pmo-subnav" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "funnel"}
              className={activeView === "funnel" ? "is-active" : ""}
              onClick={() => setActiveView("funnel")}
            >
              <Icon name="git-commit" size={14} />
              <span>Pipeline & Funnel</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "recruiters"}
              className={activeView === "recruiters" ? "is-active" : ""}
              onClick={() => setActiveView("recruiters")}
            >
              <Icon name="user-check" size={14} />
              <span>Recruiter Performance ({data.recruiterStats.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "sources"}
              className={activeView === "sources" ? "is-active" : ""}
              onClick={() => setActiveView("sources")}
            >
              <Icon name="share-2" size={14} />
              <span>Sources & Ingestion ({data.sourceMatrix.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "quality"}
              className={activeView === "quality" ? "is-active" : ""}
              onClick={() => setActiveView("quality")}
            >
              <Icon name="sparkles" size={14} />
              <span>Candidate Quality & AI</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "timing"}
              className={activeView === "timing" ? "is-active" : ""}
              onClick={() => setActiveView("timing")}
            > 
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "positions"}
              className={activeView === "positions" ? "is-active" : ""}
              onClick={() => setActiveView("positions")}
            >
              <Icon name="briefcase" size={14} />
              <span>Positions Plan ({data.positionBreakdown.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "evidence"}
              className={activeView === "evidence" ? "is-active" : ""}
              onClick={() => setActiveView("evidence")}
            >
              <Icon name="file-text" size={14} />
              <span>Candidate Records ({data.evidenceRows.length})</span>
            </button>
          </div>

          {/* VIEW 1: Pipeline & Funnel */}
          {activeView === "funnel" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Funnel Visualisation */}
              <section className="ov-card">
                <header className="ov-card__h">
                  <h3>End-to-End Recruitment Conversion Funnel</h3>
                  <span className="ad-sp" />
                  <span className="shx-small">CV Intake → Offer Acceptance</span>
                </header>
                <div className="ov-card__b" style={{ padding: "16px 20px" }}>
                  <div className="pmo-funnel-wrap">
                    {data.funnelSteps.map((step, idx) => (
                      <div key={step.key} className="pmo-funnel-row">
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ width: 20, height: 20, borderRadius: "50%", background: "var(--surface-subtle)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "var(--green-700)" }}>
                            {idx + 1}
                          </span>
                          <b style={{ fontSize: 13 }}>{step.label}</b>
                        </div>
                        <div className="pmo-funnel-track">
                          <div
                            className="pmo-funnel-fill"
                            style={{
                              width: `${Math.max(step.count ? 6 : 0, step.pctOfInput)}%`,
                              background:
                                idx === 0
                                  ? "var(--muted)"
                                  : idx === 1
                                  ? "var(--z8-green-400, #47A36F)"
                                  : idx === 2
                                  ? "var(--z8-green-500, #1F8A4D)"
                                  : idx === 3
                                  ? "var(--z8-green-600, #0B6B39)"
                                  : "var(--z8-green-700, #075F32)",
                            }}
                          />
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <b className="sh-num" style={{ fontSize: 15 }}>
                            {step.count}
                          </b>
                          <span style={{ fontSize: 11, color: "var(--muted)", marginLeft: 4 }}>
                            ({step.pctOfInput}%)
                          </span>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          {step.convRate != null ? (
                            <span className="pmo-pill pmo-pill--good" title="Conversion rate from previous step">
                              {step.convRate}%
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: "var(--muted)" }}>Base</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <footer className="ov-card__f">
                  Tracks conversion progression through key milestones in date range.
                </footer>
              </section>

              {/* 2-column: 4-Column Pipeline Stage Types + Offers Summary */}
              <div className="pmo-charts">
                <section className="ov-card pmo-span-7">
                  <header className="ov-card__h">
                    <h3>Pipeline Stages Distribution</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">Hover columns for detailed counts</span>
                  </header>
                  <div className="ov-card__b">
                    <PipelineStageTypeChart
                      columns={data.pipelineColumns}
                      insufficientOffer={data.insufficientOfferData}
                    />
                  </div>
                  <footer className="ov-card__f">
                    Grouped by standard stage types across {data.kpis.applicationsInProgress} active applications.
                  </footer>
                </section>

                <section className="ov-card pmo-span-5">
                  <header className="ov-card__h">
                    <h3>Offers & Decisions Status</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">OF-01 breakdown</span>
                  </header>
                  <div className="ov-card__b" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {data.insufficientOfferData ? (
                      <div className="hc-empty">
                        <Icon name="info" size={18} />
                        <span>No offer records in this period.</span>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                          <div style={{ padding: 10, borderRadius: 6, background: "var(--surface-subtle)", border: "1px solid var(--border)" }}>
                            <div style={{ fontSize: 11, color: "var(--muted)" }}>Total Offers Sent</div>
                            <div className="sh-num" style={{ fontSize: 22, fontWeight: 700, color: "var(--foreground)" }}>
                              {data.kpis.offersSent}
                            </div>
                          </div>
                          <div style={{ padding: 10, borderRadius: 6, background: "var(--z8-green-50, #F4F9F6)", border: "1px solid var(--z8-green-200, #ADDABD)" }}>
                            <div style={{ fontSize: 11, color: "var(--green-800)" }}>Offers Accepted</div>
                            <div className="sh-num" style={{ fontSize: 22, fontWeight: 700, color: "var(--green-800)" }}>
                              {data.kpis.offersAccepted}
                            </div>
                          </div>
                        </div>

                        <div className="pmo-tbl-wrap">
                          <table className="pmo-tbl">
                            <thead>
                              <tr>
                                <th>Offer Status</th>
                                <th>Count</th>
                                <th>Share</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td>
                                  <span className="pmo-pill pmo-pill--good">Accepted</span>
                                </td>
                                <td className="sh-num">{data.kpis.offersAccepted}</td>
                                <td className="sh-num">
                                  {data.kpis.offersSent ? Math.round((data.kpis.offersAccepted / data.kpis.offersSent) * 100) : 0}%
                                </td>
                              </tr>
                              <tr>
                                <td>
                                  <span className="pmo-pill pmo-pill--danger">Declined</span>
                                </td>
                                <td className="sh-num">{data.kpis.offersDeclined}</td>
                                <td className="sh-num">
                                  {data.kpis.offersSent ? Math.round((data.kpis.offersDeclined / data.kpis.offersSent) * 100) : 0}%
                                </td>
                              </tr>
                              <tr>
                                <td>
                                  <span className="pmo-pill pmo-pill--warn">Awaiting Response</span>
                                </td>
                                <td className="sh-num">{data.kpis.offersPending}</td>
                                <td className="sh-num">
                                  {data.kpis.offersSent ? Math.round((data.kpis.offersPending / data.kpis.offersSent) * 100) : 0}%
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                  <footer className="ov-card__f">
                    Reflects current status of all offers dispatched in date range.
                  </footer>
                </section>
              </div>
            </div>
          )}

          {/* VIEW 2: Recruiter Performance (UC-06) */}
          {activeView === "recruiters" && (
            <section className="ov-card">
              <header className="ov-card__h">
                <h3>Recruiter Performance & Contribution (UC-06)</h3>
                <span className="ad-sp" />
                <span className="shx-small">Comparison across permitted positions</span>
              </header>
              <div className="ov-card__b" style={{ padding: 0 }}>
                <div className="pmo-tbl-wrap" style={{ border: 0 }}>
                  <table className="pmo-tbl">
                    <thead>
                      <tr>
                        <th>Recruiter</th>
                        <th>Assigned Jobs</th>
                        <th>CVs Sourced</th>
                        <th>Candidates</th>
                        <th>Screening Pass</th>
                        <th>Interviews</th>
                        <th>Offers (Sent / Acc)</th>
                        <th>Acceptance %</th>
                        <th>Active Workload</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recruiterStats.map((r) => (
                        <tr key={r.recruiterId}>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <Avatar name={r.name} size={28} />
                              <div>
                                <b>{r.name}</b>
                                <div style={{ fontSize: 11, color: "var(--muted)" }}>{r.title}</div>
                              </div>
                            </div>
                          </td>
                          <td className="sh-num">{r.assignedJobsCount} jobs</td>
                          <td className="sh-num">
                            <b>{r.cvSourcedCount}</b> CVs
                          </td>
                          <td className="sh-num">{r.applicationsCount}</td>
                          <td>
                            <span className="pmo-pill pmo-pill--good">
                              {r.passedScreening} ({r.screeningRate}%)
                            </span>
                          </td>
                          <td className="sh-num">{r.interviewsCount}</td>
                          <td className="sh-num">
                            {r.offersSent} / <b>{r.offersAccepted}</b>
                          </td>
                          <td>
                            <b className="sh-num" style={{ color: r.acceptanceRate >= 70 ? "var(--green-700)" : "inherit" }}>
                              {r.acceptanceRate}%
                            </b>
                          </td>
                          <td>
                            <span className="pmo-pill">{r.activeWorkload} active</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <footer className="ov-card__f">
                Metrics attributed based on assigned position ownership and CV intake tracking.
              </footer>
            </section>
          )}

          {/* VIEW 3: Sources & Ingestion (UC-02) */}
          {activeView === "sources" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="pmo-charts">
                {/* CV Sources Bar Chart */}
                <section className="ov-card pmo-span-5">
                  <header className="ov-card__h">
                    <h3>CV Volume by Intake Channel</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">{data.kpis.totalCv} Total CVs</span>
                  </header>
                  <div className="ov-card__b">
                    {data.cvSources.map(({ source, count }) => {
                      const [cls, ic] = srcInfo(source);
                      return (
                        <div
                          key={source}
                          className="ov-bar"
                          style={{ cursor: "default" }}
                          title={`${source}: ${count} CV files`}
                        >
                          <span className="ov-bar__l">
                            <span className={`src-chip src--${cls}`} style={{ width: "fit-content" }}>
                              <Icon name={ic} size={12} />
                              {source}
                            </span>
                          </span>
                          <span className="ov-bar__t">
                            <i
                              style={{
                                width: `${Math.max(count ? 4 : 0, (count / maxSource) * 100)}%`,
                                background: "var(--green-700)",
                              }}
                            />
                          </span>
                          <span className="ov-bar__v sh-num">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                  <footer className="ov-card__f">
                    Counts CV file intake records matching Total CV in date range.
                  </footer>
                </section>

                {/* Source Quality & Conversion Matrix */}
                <section className="ov-card pmo-span-7">
                  <header className="ov-card__h">
                    <h3>Channel Efficiency & Quality Matrix</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">Conversion to Offers</span>
                  </header>
                  <div className="ov-card__b" style={{ padding: 0 }}>
                    <div className="pmo-tbl-wrap" style={{ border: 0 }}>
                      <table className="pmo-tbl">
                        <thead>
                          <tr>
                            <th>Channel</th>
                            <th>CV Intake</th>
                            <th>Share</th>
                            <th>Strong AI Match</th>
                            <th>Interviews</th>
                            <th>Hires / Offers</th>
                            <th>Conversion %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.sourceMatrix.map((s) => (
                            <tr key={s.source}>
                              <td>
                                <b>{s.source}</b>
                              </td>
                              <td className="sh-num">{s.cvCount}</td>
                              <td className="sh-num">{s.cvSharePct}%</td>
                              <td>
                                <span className="pmo-pill pmo-pill--good">
                                  {s.strongMatchPct}%
                                </span>
                              </td>
                              <td className="sh-num">{s.interviewCount}</td>
                              <td className="sh-num">
                                <b>{s.offerAcceptedCount}</b>
                              </td>
                              <td>
                                <span className="pmo-pill pmo-pill--good">
                                  {s.conversionToOfferRate}%
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <footer className="ov-card__f">
                    Measures top-of-funnel intake down to final accepted hires per acquisition channel.
                  </footer>
                </section>
              </div>
            </div>
          )}

          {/* VIEW 4: Candidate Quality & AI Signal (UC-04) */}
          {activeView === "quality" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="pmo-charts">
                {/* Match Bands Distribution */}
                <section className="ov-card pmo-span-5">
                  <header className="ov-card__h">
                    <h3>AI JD Match Bands Distribution</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">AI Signal (UC-04)</span>
                  </header>
                  <div className="ov-card__b">
                    {data.matchBands.map((b) => (
                      <div
                        key={b.band}
                        className="ov-bar"
                        style={{ cursor: "default", gridTemplateColumns: "minmax(115px,46%) minmax(0,1fr) 32px" }}
                        title={`${b.label}: ${b.count}`}
                      >
                        <span className="ov-bar__l" style={{ fontSize: 12.5 }}>
                          {b.label}
                        </span>
                        <span className="ov-bar__t">
                          <i
                            style={{
                              width: `${Math.max(b.count ? 4 : 0, (b.count / maxBand) * 100)}%`,
                              background: BAND_COLORS[b.band],
                            }}
                          />
                        </span>
                        <span className="ov-bar__v sh-num">{b.count}</span>
                      </div>
                    ))}
                  </div>
                  <footer className="ov-card__f">
                    AI match score bands evaluated against position job descriptions.
                  </footer>
                </section>

                {/* AI Score vs Human Interview Correlation */}
                <section className="ov-card pmo-span-7">
                  <header className="ov-card__h">
                    <h3>AI Match Score vs Human Interview Outcome</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">Correlation & Validation</span>
                  </header>
                  <div className="ov-card__b" style={{ padding: 0 }}>
                    <div className="pmo-tbl-wrap" style={{ border: 0 }}>
                      <table className="pmo-tbl">
                        <thead>
                          <tr>
                            <th>Band</th>
                            <th>Total Candidates</th>
                            <th>Evaluated in Interview</th>
                            <th>Human Pass Rate %</th>
                            <th>AI Signal Validity</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.aiQuality.matchBands.map((mb) => (
                            <tr key={mb.band}>
                              <td>
                                <MatchBand band={mb.band} />
                              </td>
                              <td className="sh-num">{mb.count}</td>
                              <td className="sh-num">{mb.sampleCount}</td>
                              <td>
                                {mb.interviewPassRate != null ? (
                                  <b className="sh-num" style={{ color: mb.interviewPassRate >= 70 ? "var(--green-700)" : "inherit" }}>
                                    {mb.interviewPassRate}%
                                  </b>
                                ) : (
                                  <span style={{ color: "var(--muted)" }}>N/A (pending)</span>
                                )}
                              </td>
                              <td>
                                {mb.band === "strong" || mb.band === "good" ? (
                                  <span className="pmo-pill pmo-pill--good">High Precision</span>
                                ) : mb.band === "partial" ? (
                                  <span className="pmo-pill pmo-pill--warn">Mixed</span>
                                ) : (
                                  <span className="pmo-pill pmo-pill--danger">Low Fit</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <footer className="ov-card__f">
                    Compares initial automated AI screening against human interviewer pass decisions (BR-12).
                  </footer>
                </section>
              </div>

              {/* Rejection & Drop-off Root Causes */}
              <div className="pmo-charts">
                <section className="ov-card pmo-span-6">
                  <header className="ov-card__h">
                    <h3>Reasons for Candidate Disqualification</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">Screening & Interview Drops</span>
                  </header>
                  <div className="ov-card__b">
                    {data.aiQuality.rejectionBreakdown.map((r) => (
                      <div key={r.reason} className="ov-bar" style={{ cursor: "default", gridTemplateColumns: "minmax(180px,50%) minmax(0,1fr) 36px" }}>
                        <span className="ov-bar__l" style={{ fontSize: 12 }}>{r.reason}</span>
                        <span className="ov-bar__t">
                          <i style={{ width: `${r.pct}%`, background: "var(--danger)" }} />
                        </span>
                        <span className="ov-bar__v sh-num">{r.pct}%</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="ov-card pmo-span-6">
                  <header className="ov-card__h">
                    <h3>Offer Decline Reasons</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">Post-offer Analysis</span>
                  </header>
                  <div className="ov-card__b">
                    {data.aiQuality.offerDeclineBreakdown.map((r) => (
                      <div key={r.reason} className="ov-bar" style={{ cursor: "default", gridTemplateColumns: "minmax(180px,50%) minmax(0,1fr) 36px" }}>
                        <span className="ov-bar__l" style={{ fontSize: 12 }}>{r.reason}</span>
                        <span className="ov-bar__t">
                          <i style={{ width: `${r.pct}%`, background: "#C98816" }} />
                        </span>
                        <span className="ov-bar__v sh-num">{r.pct}%</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* VIEW 5: Velocity & Bottlenecks (UC-05) */}
          {activeView === "timing" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="pmo-charts">
                {/* Stage Timing Card */}
                <section className="ov-card pmo-span-6">
                  <header className="ov-card__h">
                    <h3>Recruitment Velocity (Average Days per Stage)</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">Time-to-Hire: ~32.5d</span>
                  </header>
                  <div className="ov-card__b" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div style={{ padding: 12, borderRadius: 6, background: "var(--surface-subtle)", border: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>Screening Duration</div>
                      <div className="sh-num" style={{ fontSize: 24, fontWeight: 700, margin: "4px 0" }}>
                        {data.timingAndBacklog.avgStageDays.screening} <span style={{ fontSize: 13, fontWeight: 500 }}>days</span>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>From receipt to qualification</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 6, background: "var(--surface-subtle)", border: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>Interview Process</div>
                      <div className="sh-num" style={{ fontSize: 24, fontWeight: 700, margin: "4px 0" }}>
                        {data.timingAndBacklog.avgStageDays.interview} <span style={{ fontSize: 13, fontWeight: 500 }}>days</span>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>Technical & culture rounds</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 6, background: "var(--surface-subtle)", border: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>Offer to Decision</div>
                      <div className="sh-num" style={{ fontSize: 24, fontWeight: 700, margin: "4px 0" }}>
                        {data.timingAndBacklog.avgStageDays.offer} <span style={{ fontSize: 13, fontWeight: 500 }}>days</span>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>Candidate response time</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 6, background: "var(--z8-green-50, #F4F9F6)", border: "1px solid var(--z8-green-200, #ADDABD)" }}>
                      <div style={{ fontSize: 12, color: "var(--green-800)" }}>Overall Pipeline Avg</div>
                      <div className="sh-num" style={{ fontSize: 24, fontWeight: 700, margin: "4px 0", color: "var(--green-800)" }}>
                        {data.timingAndBacklog.avgStageDays.overall} <span style={{ fontSize: 13, fontWeight: 500 }}>days</span>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--green-800)" }}>Average active duration</div>
                    </div>
                  </div>
                  <footer className="ov-card__f">
                    Calculated from completed candidate stage transitions in date range.
                  </footer>
                </section>

                {/* Aging Backlog Breakdown */}
                <section className="ov-card pmo-span-6">
                  <header className="ov-card__h">
                    <h3>Aging Backlog & SLA Compliance</h3>
                    <span className="ad-sp" />
                    <span className="shx-small">Current pending age</span>
                  </header>
                  <div className="ov-card__b" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                      <div style={{ padding: 10, borderRadius: 6, background: "var(--z8-green-50, #F4F9F6)", border: "1px solid var(--z8-green-200, #ADDABD)", textAlign: "center" }}>
                        <div style={{ fontSize: 11, color: "var(--green-800)" }}>&le; 7 Days</div>
                        <div className="sh-num" style={{ fontSize: 22, fontWeight: 700, color: "var(--green-800)" }}>
                          {data.timingAndBacklog.agingBacklog.onTrack}
                        </div>
                        <span className="pmo-pill pmo-pill--good" style={{ marginTop: 4 }}>On Track</span>
                      </div>
                      <div style={{ padding: 10, borderRadius: 6, background: "#FEF7EA", border: "1px solid #F9E2B8", textAlign: "center" }}>
                        <div style={{ fontSize: 11, color: "#8F5B16" }}>8 – 14 Days</div>
                        <div className="sh-num" style={{ fontSize: 22, fontWeight: 700, color: "#8F5B16" }}>
                          {data.timingAndBacklog.agingBacklog.warning}
                        </div>
                        <span className="pmo-pill pmo-pill--warn" style={{ marginTop: 4 }}>Attention</span>
                      </div>
                      <div style={{ padding: 10, borderRadius: 6, background: "#FDE8E8", border: "1px solid #F8B4B4", textAlign: "center" }}>
                        <div style={{ fontSize: 11, color: "#9B1C1C" }}>&gt; 14 Days</div>
                        <div className="sh-num" style={{ fontSize: 22, fontWeight: 700, color: "#9B1C1C" }}>
                          {data.timingAndBacklog.agingBacklog.overdue}
                        </div>
                        <span className="pmo-pill pmo-pill--danger" style={{ marginTop: 4 }}>Overdue SLA</span>
                      </div>
                    </div>

                    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)", marginTop: 4 }}>
                      Applications Exceeding SLA (&gt;14 days in stage):
                    </div>
                    {data.timingAndBacklog.agingBacklog.overdueList.length === 0 ? (
                      <span style={{ fontSize: 12, color: "var(--muted)" }}>No overdue applications. Great job!</span>
                    ) : (
                      <div className="pmo-tbl-wrap">
                        <table className="pmo-tbl">
                          <thead>
                            <tr>
                              <th>Candidate</th>
                              <th>Position</th>
                              <th>Stage</th>
                              <th>Days In Stage</th>
                              <th>Owner</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.timingAndBacklog.agingBacklog.overdueList.map((item) => (
                              <tr key={item.id}>
                                <td><b>{item.candidateName}</b></td>
                                <td style={{ fontSize: 12 }}>{item.positionTitle}</td>
                                <td>{item.stageName}</td>
                                <td>
                                  <span className="pmo-pill pmo-pill--danger sh-num">
                                    {item.daysInStage} days
                                  </span>
                                </td>
                                <td style={{ fontSize: 12 }}>{item.recruiterName}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* VIEW 6: Positions Plan & Headcount */}
          {activeView === "positions" && (
            <section className="ov-card">
              <header className="ov-card__h">
                <h3>Position Headcount Target & Fulfillment Plan</h3>
                <span className="ad-sp" />
                <span className="shx-small">Matching filtered scope</span>
              </header>
              <div className="ov-card__b" style={{ padding: 0 }}>
                <div className="pmo-tbl-wrap" style={{ border: 0 }}>
                  <table className="pmo-tbl">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Position Title</th>
                        <th>Chapter</th>
                        <th>Type</th>
                        <th>Status</th>
                        <th>Headcount (Hired / Goal)</th>
                        <th>Progress</th>
                        <th>Active Pipeline</th>
                        <th>Recruiters</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.positionBreakdown.map((p) => (
                        <tr key={p.id}>
                          <td className="sh-num" style={{ color: "var(--muted)" }}>
                            #{p.code}
                          </td>
                          <td>
                            <b>{p.title}</b>
                          </td>
                          <td style={{ fontSize: 12 }}>{p.chapterNames.join(", ")}</td>
                          <td>
                            <span className="pmo-pill">
                              {p.jobType === "full_time" ? "Full-time" : "Internship"}
                            </span>
                          </td>
                          <td>
                            <Badge
                              tone={
                                p.status === "Open"
                                  ? "success"
                                  : p.status === "Closed"
                                  ? "neutral"
                                  : p.status === "On hold"
                                  ? "warning"
                                  : "outline"
                              }
                            >
                              {p.status}
                            </Badge>
                          </td>
                          <td className="sh-num">
                            <b>{p.hired}</b> / {p.headcount}
                          </td>
                          <td style={{ minWidth: 120 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span className="sh-num" style={{ fontSize: 11, minWidth: 28 }}>
                                {p.progressPct}%
                              </span>
                              <div className="pmo-prog-bar" style={{ flex: 1 }}>
                                <div className="pmo-prog-fill" style={{ width: `${Math.min(100, p.progressPct)}%` }} />
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="pmo-pill pmo-pill--good sh-num">
                              {p.activePipeline} candidates
                            </span>
                          </td>
                          <td style={{ fontSize: 12, color: "var(--muted)" }}>
                            {p.recruiterNames.join(", ") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <footer className="ov-card__f">
                Fulfillment status across {data.matchedPositionCount} positions in current scope.
              </footer>
            </section>
          )}

          {/* VIEW 7: Evidence & Ground-Truth Candidate Records (BR-03) */}
          {activeView === "evidence" && (
            <section className="ov-card">
              <header className="ov-card__h">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <h3>Ground-Truth Candidate Records (UC-02, UC-03, UC-05)</h3>
                  <Badge tone="brand">{filteredEvidence.length} applications</Badge>
                </div>
                <span className="ad-sp" />
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <Input
                    size="sm"
                    icon="search"
                    placeholder="Search candidate, job, source…"
                    value={evidenceQuery}
                    onChange={(e) => setEvidenceQuery(e.target.value)}
                    style={{ width: 220 }}
                  />
                  <Select
                    size="sm"
                    value={evidenceStageFilter}
                    onChange={(e) => setEvidenceStageFilter(e.target.value)}
                    options={[
                      { value: "all", label: "All stage types" },
                      { value: "none", label: "None (Screening)" },
                      { value: "schedule", label: "Interview" },
                      { value: "offer", label: "Offer" },
                      { value: "probation", label: "Probation" },
                    ]}
                    style={{ width: 140 }}
                  />
                </div>
              </header>
              <div className="ov-card__b" style={{ padding: 0 }}>
                <div className="pmo-tbl-wrap" style={{ border: 0 }}>
                  <table className="pmo-tbl">
                    <thead>
                      <tr>
                        <th>Candidate</th>
                        <th>Position & Chapter</th>
                        <th>Recruiter</th>
                        <th>Source</th>
                        <th>Applied Date</th>
                        <th>AI Match</th>
                        <th>Current Stage</th>
                        <th>Days in Stage</th>
                        <th>Interview</th>
                        <th>Offer Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEvidence.length === 0 ? (
                        <tr>
                          <td colSpan={10} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                            No candidates match the current search or stage criteria.
                          </td>
                        </tr>
                      ) : (
                        filteredEvidence.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <Avatar name={row.candidateName} size={24} />
                                <b>{row.candidateName}</b>
                              </div>
                            </td>
                            <td>
                              <div>#{row.positionCode} {row.positionTitle}</div>
                              <div style={{ fontSize: 11, color: "var(--muted)" }}>{row.chapterName}</div>
                            </td>
                            <td style={{ fontSize: 12 }}>{row.recruiterName}</td>
                            <td>
                              <span className="pmo-pill">{row.source}</span>
                            </td>
                            <td className="sh-num" style={{ fontSize: 12 }}>
                              {formatDateDdMmYyyy(row.appliedAt)}
                            </td>
                            <td>
                              <MatchBand band={row.matchBand} score={row.matchScore} compact />
                            </td>
                            <td>
                              <Badge
                                tone={
                                  row.stageType === "offer"
                                    ? "success"
                                    : row.stageType === "schedule"
                                    ? "info"
                                    : row.stageType === "probation"
                                    ? "brand"
                                    : "neutral"
                                }
                              >
                                {row.stageName}
                              </Badge>
                            </td>
                            <td>
                              <span
                                className={`pmo-pill ${
                                  row.daysInStage > 14
                                    ? "pmo-pill--danger"
                                    : row.daysInStage > 7
                                    ? "pmo-pill--warn"
                                    : "pmo-pill--good"
                                } sh-num`}
                              >
                                {row.daysInStage}d
                              </span>
                            </td>
                            <td>
                              {row.interviewResult ? (
                                <span className={`pmo-pill ${row.interviewResult === "Passed" ? "pmo-pill--good" : "pmo-pill--danger"}`}>
                                  {row.interviewResult}
                                </span>
                              ) : (
                                <span style={{ color: "var(--muted)", fontSize: 11 }}>—</span>
                              )}
                            </td>
                            <td>
                              {row.offerStatus ? (
                                <span className={`pmo-pill ${row.offerStatus === "accepted" ? "pmo-pill--good" : row.offerStatus === "declined" ? "pmo-pill--danger" : "pmo-pill--warn"}`}>
                                  {row.offerStatus}
                                </span>
                              ) : (
                                <span style={{ color: "var(--muted)", fontSize: 11 }}>—</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <footer className="ov-card__f">
                All metrics on the Overview roll up from these underlying application records (BR-03).
              </footer>
            </section>
          )}
        </>
      )}

      {/* Subtle Prototype Scenario Bar for 5-user usability & edge-state evaluation */}
      <div className="pmo-proto-bar">
        <Badge tone="ai" icon="sparkles">
          Mock prototype
        </Badge>
        <span>Test edge states without backend:</span>
        {SCENARIO_LABELS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`jb-fchip${scenario === s.id ? " is-on" : ""}`}
            style={{ height: 24, fontSize: 12, padding: "0 8px" }}
            onClick={() => setScenario(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <ExportReportDialog
        open={exportOpen}
        filters={applied}
        user={user}
        scenario={scenario}
        onClose={() => setExportOpen(false)}
        onEditFilters={() => filterBarRef.current?.focus()}
        onReapplyFilters={() => {
          setScenario("normal");
          applyFilters();
        }}
        onToast={onToast}
      />
    </div>
  );
}
