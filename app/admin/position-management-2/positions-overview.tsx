"use client";

import * as React from "react";
import { srcInfo, type Role } from "./data";
import { Badge, Banner, Button, Checkbox, Icon, Input, Select, type BandKey } from "./ext";
import { Pop } from "./shell";
import { ExportReportDialog } from "./export-report-dialog";
import {
  MOCK_CHAPTERS,
  MOCK_RECRUITERS,
  MOCK_SOURCES,
  computeOverviewData,
  defaultOverviewFilters,
  formatDateDdMmYyyy,
  getCascadingPositionOptions,
  getVisiblePositionsForRole,
  isoDayOffset,
  type OverviewComputed,
  type OverviewFilters,
  type PipelineColumnStat,
  type PrototypeScenario,
} from "./overview-mock";

const BAND_COLORS: Record<BandKey, string> = {
  strong: "var(--green-700)",
  good: "var(--z8-green-500, #2E8B57)",
  partial: "var(--z8-green-300, #7FC29B)",
  limited: "var(--z8-green-100, #D6EDDE)",
  review: "var(--neutral-300, #C5CEC9)",
};

const SCENARIO_LABELS: { id: PrototypeScenario; label: string }[] = [
  { id: "normal", label: "Happy path" },
  { id: "empty", label: "Empty scope" },
  { id: "insufficient_offer", label: "Insufficient offer data" },
  { id: "permission_changed", label: "Permission changed" },
  { id: "preview_error", label: "Preview error" },
  { id: "export_error", label: "Export error" },
];

type MultiOpt = { value: string; label: string; hint?: string };

function MultiFilterPopover({
  label,
  options,
  value,
  onChange,
  searchable,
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
  const [draft, setDraft] = React.useState<string[]>(value);
  const [query, setQuery] = React.useState("");

  const toggleOpen = () => {
    if (!open) {
      setDraft(value);
      setQuery("");
    }
    setOpen((o) => !o);
  };

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.hint && o.hint.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const toggle = (v: string) =>
    setDraft((prev) =>
      prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v],
    );

  const count = value.length;
  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <Button
        size="sm"
        variant="secondary"
        iconRight="chevron-down"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={count ? "jb-fbtn--on" : undefined}
        onClick={toggleOpen}
      >
        {label}
        {count > 0 && (
          <span
            className="shx-cnt"
            style={{ background: "var(--accent)", color: "#fff" }}
          >
            {count}
          </span>
        )}
      </Button>
      <Pop open={open} onClose={() => setOpen(false)} top={34} width={280}>
        <div className="sh-popover jb-fpop" style={{ width: 280 }} role="dialog" aria-label={`Select ${label}`}>
          <div className="jb-overline" style={{ padding: "8px 12px 4px" }}>
            {label}
          </div>
          {note && (
            <div className="shx-small" style={{ padding: "0 12px 6px" }}>
              {note}
            </div>
          )}
          {searchable && (
            <div style={{ padding: "0 10px 6px" }}>
              <Input
                size="sm"
                icon="search"
                placeholder={`Search ${label.toLowerCase()}…`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              padding: "0 4px 6px",
              maxHeight: 240,
              overflow: "auto",
            }}
          >
            {filtered.length ? (
              filtered.map((o) => (
                <Checkbox
                  key={o.value}
                  className="jb-fopt"
                  checked={draft.includes(o.value)}
                  onChange={() => toggle(o.value)}
                  label={
                    <span className="shx-row" style={{ flex: 1, minWidth: 0 }}>
                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={o.label}
                      >
                        {o.label}
                      </span>
                      {o.hint && (
                        <span className="shx-small" style={{ flex: "none" }}>
                          {o.hint}
                        </span>
                      )}
                    </span>
                  }
                />
              ))
            ) : (
              <span className="shx-small" style={{ padding: "8px 10px" }}>
                No matching options
              </span>
            )}
          </div>
          <div
            className="shx-row"
            style={{ padding: "8px 12px", borderTop: "1px solid var(--border)" }}
          >
            <button
              type="button"
              className="sh-btn sh-btn--ghost sh-btn--sm"
              disabled={!draft.length}
              onClick={() => setDraft([])}
            >
              Clear
            </button>
            <span className="shx-sp" />
            <Button
              size="sm"
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              Done
            </Button>
          </div>
        </div>
      </Pop>
    </span>
  );
}

const niceMax = (v: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, v))));
  return ([1, 2, 5, 10].find((m) => m * p >= v) || 10) * p;
};

const STAGE_COL_COLORS: Record<PipelineColumnStat["stageType"], string> = {
  none: "var(--neutral-500, #6B7872)",
  schedule: "var(--info, #1D4ED8)",
  offer: "var(--z8-gold-500, #D97706)",
  probation: "var(--green-700)",
};

function PipelineStageTypeChart({
  columns,
  insufficientOffer,
}: {
  columns: PipelineColumnStat[];
  insufficientOffer: boolean;
}) {
  const [hovered, setHovered] = React.useState<number | null>(null);
  const yMax = niceMax(Math.max(1, ...columns.map((c) => c.count)) * 1.15);

  return (
    <div className="pmo-pipe-chart">
      <div className="hpc__y" style={{ height: 190 }}>
        {[0, 25, 50, 75, 100].map((t) => (
          <span key={t} className="sh-num" style={{ bottom: `${t}%` }}>
            {Math.round((yMax * t) / 100)}
          </span>
        ))}
      </div>
      <div className="hpc__plot" style={{ height: 190 }}>
        {[25, 50, 75, 100].map((t) => (
          <div key={t} className="hpc__grid" style={{ bottom: `${t}%` }} />
        ))}
        <div className="pmo-pipe-cols">
          {columns.map((col, idx) => (
            <div
              key={col.stageType}
              className="hpc__col"
              tabIndex={0}
              aria-label={`${col.label}: ${col.count} active applications`}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(idx)}
              onBlur={() => setHovered(null)}
            >
              <div
                className="hpc__bar"
                style={{
                  height: `${Math.max(col.count > 0 ? 4 : 0, (col.count / yMax) * 100)}%`,
                  background: STAGE_COL_COLORS[col.stageType],
                  borderRadius: "4px 4px 0 0",
                }}
              >
                <em className="sh-num">{col.count}</em>
              </div>
              {hovered === idx && (
                <div
                  className="hpc__tip"
                  style={
                    idx < 2
                      ? { left: "calc(50% + 24px)", width: 220 }
                      : { right: "calc(50% + 24px)", width: 220 }
                  }
                >
                  <b>
                    {col.label} · {col.count} active
                  </b>
                  {col.stageType === "none" && (
                    <>
                      {col.noneBreakdown?.length ? (
                        col.noneBreakdown.map((b) => (
                          <div key={b.stageName}>
                            <span>{b.stageName}</span>
                            <span className="sh-num">{b.count}</span>
                          </div>
                        ))
                      ) : (
                        <div>
                          <span>No active applications</span>
                          <span className="sh-num">0</span>
                        </div>
                      )}
                    </>
                  )}
                  {col.stageType === "schedule" && (
                    <div>
                      <span>Completed interviews</span>
                      <span className="sh-num">
                        {col.completedInterviews ?? 0} sessions
                      </span>
                    </div>
                  )}
                  {col.stageType === "offer" && (
                    <>
                      {insufficientOffer ? (
                        <p style={{ marginTop: 2, paddingTop: 4 }}>
                          Offer breakdown: <b>Insufficient data</b>
                        </p>
                      ) : (
                        <>
                          <div>
                            <span>Sent</span>
                            <span className="sh-num">{col.offers?.sent ?? 0}</span>
                          </div>
                          <div>
                            <span>Accepted</span>
                            <span className="sh-num">{col.offers?.accepted ?? 0}</span>
                          </div>
                          <div>
                            <span>Declined</span>
                            <span className="sh-num">{col.offers?.declined ?? 0}</span>
                          </div>
                        </>
                      )}
                    </>
                  )}
                  {col.stageType === "probation" && (
                    <>
                      <div>
                        <span>In probation</span>
                        <span className="sh-num">
                          {col.probation?.inProgress ?? 0}
                        </span>
                      </div>
                      <div>
                        <span>Passed probation</span>
                        <span className="sh-num">{col.probation?.passed ?? 0}</span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="pmo-pipe-x">
        {columns.map((col) => (
          <div key={col.stageType} className="pmo-pipe-xlab" title={col.label}>
            {col.label}
          </div>
        ))}
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} aria-busy="true">
      <div className="pmo-kpis">
        {[0, 1, 2].map((i) => (
          <div key={i} className="pmo-kpi">
            <span className="jb-skel" style={{ height: 14, width: "42%" }} />
            <span className="jb-skel" style={{ height: 32, width: "30%", marginTop: 6 }} />
            <span className="jb-skel" style={{ height: 12, width: "70%", marginTop: 4 }} />
          </div>
        ))}
      </div>
      <div className="pmo-charts">
        <div className="ov-card pmo-span-4" style={{ padding: 16, gap: 10 }}>
          <span className="jb-skel" style={{ height: 16, width: "40%" }} />
          <span className="jb-skel" style={{ height: 160, width: "100%" }} />
        </div>
        <div className="ov-card pmo-span-5" style={{ padding: 16, gap: 10 }}>
          <span className="jb-skel" style={{ height: 16, width: "35%" }} />
          <span className="jb-skel" style={{ height: 160, width: "100%" }} />
        </div>
        <div className="ov-card pmo-span-3" style={{ padding: 16, gap: 10 }}>
          <span className="jb-skel" style={{ height: 16, width: "45%" }} />
          <span className="jb-skel" style={{ height: 160, width: "100%" }} />
        </div>
      </div>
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

  // Clean out selected positionIds that no longer belong after chapter/jobType/recruiter change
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
    }, 260);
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

  if (user.key === "iv") {
    return (
      <Banner tone="neutral" icon="lock" title="Overview is not available for your role">
        Overview and Export report are available to HR, Admin, Chapter Head, and Recruiter within their permitted positions.
      </Banner>
    );
  }

  const maxSource = Math.max(1, ...data.cvSources.map((s) => s.count));
  const maxBand = Math.max(1, ...data.matchBands.map((b) => b.count));

  // Build overflow-safe applied filter chips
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
            </span>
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
          <Icon name="filter-x" size={22} />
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
          {/* Row 1: 3 KPI Cards */}
          <div className="pmo-kpis">
            <section className="pmo-kpi">
              <div className="pmo-kpi__top">
                <span>Total CV</span>
                <Icon name="file-up" size={16} />
              </div>
              <div className="pmo-kpi__val sh-num">{data.kpis.totalCv}</div>
              <div className="pmo-kpi__meta">
                CV files received in date range
                {applied.recruiterIds.length > 0 ? " (uploaded by selected recruiters)" : ""}
              </div>
            </section>

            <section className="pmo-kpi">
              <div className="pmo-kpi__top">
                <span>Total Candidates</span>
                <Icon name="users" size={16} />
              </div>
              <div className="pmo-kpi__val sh-num">{data.kpis.totalCandidates}</div>
              <div className="pmo-kpi__meta">
                Unique people with applications added in date range
              </div>
            </section>

            <section className="pmo-kpi">
              <div className="pmo-kpi__top">
                <span>Applications in progress</span>
                <Icon name="layers" size={16} />
              </div>
              <div className="pmo-kpi__val sh-num">
                {data.kpis.applicationsInProgress}
              </div>
              <div className="pmo-kpi__meta">
                Active applications not yet completed, rejected, or withdrawn
              </div>
            </section>
          </div>

          {/* Row 2: 3 Analytics Charts */}
          <div className="pmo-charts">
            {/* Chart 1: CV sources */}
            <section className="ov-card pmo-span-4">
              <header className="ov-card__h">
                <h3>CV sources</h3>
                <span className="ad-sp" />
                <span className="shx-small sh-num">{data.kpis.totalCv} CV</span>
              </header>
              <div className="ov-card__b">
                {data.cvSources.length === 0 ? (
                  <div className="hc-empty">
                    <Icon name="inbox" size={18} />
                    <span>No CV files in this date range.</span>
                  </div>
                ) : (
                  data.cvSources.map(({ source, count }) => {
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
                  })
                )}
              </div>
              <footer className="ov-card__f">
                Counts CV file intake records matching Total CV.
              </footer>
            </section>

            {/* Chart 2: Pipeline (4 stage types + hover breakdown) */}
            <section className="ov-card pmo-span-5">
              <header className="ov-card__h">
                <h3>Pipeline</h3>
                <span className="ad-sp" />
                <span className="shx-small">Hover columns for breakdown</span>
              </header>
              <div className="ov-card__b">
                <PipelineStageTypeChart
                  columns={data.pipelineColumns}
                  insufficientOffer={data.insufficientOfferData}
                />
              </div>
              <footer className="ov-card__f">
                Grouped by stage type across {data.kpis.applicationsInProgress} active applications.
              </footer>
            </section>

            {/* Chart 3: Match bands */}
            <section className="ov-card pmo-span-3">
              <header className="ov-card__h">
                <h3>Match bands</h3>
                <span className="ad-sp" />
                <span className="shx-small">AI signal</span>
              </header>
              <div className="ov-card__b">
                {data.matchBands.map((b) => (
                  <div
                    key={b.band}
                    className="ov-bar"
                    style={{ cursor: "default", gridTemplateColumns: "minmax(108px,46%) minmax(0,1fr) 32px" }}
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
                Active CV version scores for applications added in date range.
              </footer>
            </section>
          </div>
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
