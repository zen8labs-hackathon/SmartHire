"use client";

import * as React from "react";
import { getVNDate } from "@/lib/position/dashboard-filter-schema";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import {
  fetchChapters,
  fetchPeople,
  fetchPositions,
  type ChapterOption,
  type PersonChoice,
} from "./api";
import { type Role } from "./data";
import { Badge, Banner, Button, Input, Select } from "./ext";
import { ST_TONE } from "./list";
import { CvSourcesCard, MatchBandsCard, type MatchBandKey } from "./overview";

const SOURCE_OPTIONS = [
  "LinkedIn",
  "TopCV",
  "ITViec",
  "Facebook",
  "TopDev",
  "Other",
];

const FUNNEL_COLORS = ["#0F7656", "#239B7E", "#54B399", "#87CCB7", "#A9DACB"];

const BAND_ORDER: MatchBandKey[] = [
  "strong",
  "good",
  "partial",
  "limited",
  "review",
];

function useAnimatedReady(deps: React.DependencyList): boolean {
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    setReady(false);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ready;
}

function useCountUp(target: number, deps: React.DependencyList): number {
  const [val, setVal] = React.useState(0);

  React.useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const duration = 450;

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, ...deps]);

  return val;
}

function niceMax(v: number): number {
  const safe = Math.max(3, v);
  const p = Math.pow(10, Math.floor(Math.log10(safe)));
  return ([1, 2, 3, 5, 6, 10].find((m) => m * p >= safe) || 10) * p;
}

function formatMonth(ym: string): string {
  const parts = ym.split("-");
  if (parts.length !== 2) return ym;
  const m = Number(parts[1]);
  return Number.isFinite(m) ? `Tháng ${m}/${parts[0].slice(2)}` : ym;
}

function fmtPct(part: number, total: number, digits = 0): string {
  if (!total) return "0%";
  const factor = Math.pow(10, digits);
  return Math.round((part / total) * 100 * factor) / factor + "%";
}

function DashboardSkeleton() {
  return (
    <div className="db-wrap">
      <div className="db-kpis">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="db-kpi">
            <span className="jb-skel" style={{ width: 90, height: 14 }} />
            <span
              className="jb-skel"
              style={{ width: 64, height: 30, marginTop: 4 }}
            />
            <span
              className="jb-skel"
              style={{ width: 110, height: 12, marginTop: 6 }}
            />
          </div>
        ))}
      </div>
      <span className="jb-skel" style={{ width: "100%", height: 56 }} />
      <div className="db-grid2">
        <span className="jb-skel" style={{ width: "100%", height: 280 }} />
        <span className="jb-skel" style={{ width: "100%", height: 280 }} />
      </div>
      <div className="db-grid-asym">
        <span className="jb-skel" style={{ width: "100%", height: 320 }} />
        <span className="jb-skel" style={{ width: "100%", height: 320 }} />
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  progressPct = 100,
  variant = "default",
  ready,
  deps,
}: {
  label: string;
  value: number;
  sub?: string;
  progressPct?: number;
  variant?: "default" | "slate" | "accent";
  ready: boolean;
  deps: React.DependencyList;
}) {
  const display = useCountUp(value, deps);
  const cls =
    variant === "accent"
      ? "db-kpi db-kpi--accent"
      : variant === "slate"
        ? "db-kpi db-kpi--slate"
        : "db-kpi";

  return (
    <div className={cls}>
      <span className="db-kpi__label">{label}</span>
      <span className="db-kpi__value">{display.toLocaleString("vi-VN")}</span>
      {sub && <span className="db-kpi__sub">{sub}</span>}
      <div className="db-kpi__prog">
        <i style={{ width: ready ? Math.min(100, progressPct) + "%" : "0%" }} />
      </div>
    </div>
  );
}

export function DashboardTab({ user }: { user: Role }) {
  const [start, setStart] = React.useState(() => getVNDate(-3));
  const [end, setEnd] = React.useState(() => getVNDate(0));
  const [jobType, setJobType] = React.useState<
    "all" | "full_time" | "internship"
  >("all");
  const [chapterId, setChapterId] = React.useState("");
  const [positionId, setPositionId] = React.useState("");
  const [recruiterId, setRecruiterId] = React.useState("");
  const [source, setSource] = React.useState("");

  const [chapters, setChapters] = React.useState<ChapterOption[]>([]);
  const [positions, setPositions] = React.useState<
    { id: string; title: string }[]
  >([]);
  const [people, setPeople] = React.useState<PersonChoice[]>([]);

  const [data, setData] = React.useState<DashboardOverviewResult | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Load filter dropdown options once
  React.useEffect(() => {
    const ac = new AbortController();
    Promise.all([
      fetchChapters(ac.signal).catch(() => null),
      fetchPositions(ac.signal).catch(() => null),
      user.key !== "rc"
        ? fetchPeople("", ac.signal).catch(() => [])
        : Promise.resolve([]),
    ]).then(([chInfo, posRes, ppl]) => {
      if (ac.signal.aborted) return;
      if (chInfo) setChapters(chInfo.chapters);
      if (posRes) {
        setPositions(
          posRes.jobs
            .filter((job) => job.status !== "Draft")
            .map((job) => ({
              id: posRes.uuidById.get(job.id) ?? "",
              title: job.title,
            }))
            .filter((position) => position.id !== ""),
        );
      }
      setPeople(ppl ?? []);
    });
    return () => ac.abort();
  }, [user.key]);

  // Fetch dashboard overview whenever filters change
  React.useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (start) params.set("start", start);
    if (end) params.set("end", end);
    if (jobType !== "all") params.set("jobType", jobType);
    if (chapterId) params.set("chapterIds", chapterId);
    if (positionId) params.set("positionIds", positionId);
    if (recruiterId) params.set("recruiterIds", recruiterId);
    if (source) params.set("sources", source);

    fetch(`/api/admin/position-management-2/dashboard?${params.toString()}`, {
      signal: ac.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(
            (body as { error?: string }).error || `HTTP ${res.status}`,
          );
        }
        return (await res.json()) as DashboardOverviewResult;
      })
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (err.name === "AbortError") return;
        setError(err.message || "Không thể tải dữ liệu Dashboard.");
        setLoading(false);
      });

    return () => ac.abort();
  }, [
    start,
    end,
    jobType,
    chapterId,
    positionId,
    recruiterId,
    source,
    reloadKey,
  ]);

  const ready = useAnimatedReady([data]);
  const hasLoaded = data !== null;
  const overviewReady = useAnimatedReady([hasLoaded]);
  const today = React.useMemo(() => getVNDate(0), []);

  const hasActiveFilters =
    jobType !== "all" ||
    chapterId !== "" ||
    positionId !== "" ||
    recruiterId !== "" ||
    source !== "";

  const resetFilters = () => {
    setStart(getVNDate(-3));
    setEnd(getVNDate(0));
    setJobType("all");
    setChapterId("");
    setPositionId("");
    setRecruiterId("");
    setSource("");
  };

  const filterBar = (
    <div className="db-filters">
      <div className="db-fgroup">
        <span className="db-fgroup__label">Date range</span>
        <div className="db-fgroup__dates">
          <Input
            size="sm"
            type="date"
            aria-label="Start date"
            value={start}
            max={end || today}
            onChange={(e) => setStart(e.target.value)}
            style={{ width: 140 }}
          />
          <span style={{ color: "var(--muted)" }}>–</span>
          <Input
            size="sm"
            type="date"
            aria-label="End date"
            value={end}
            min={start || undefined}
            max={today}
            onChange={(e) => setEnd(e.target.value)}
            style={{ width: 140 }}
          />
        </div>
      </div>

      {user.key !== "rc" && (
        <div className="db-fgroup">
          <span className="db-fgroup__label">Recruiter</span>
          <Select
            size="sm"
            aria-label="Recruiter"
            value={recruiterId}
            onChange={(e) => setRecruiterId(e.target.value)}
            options={[
              { value: "", label: "Tất cả recruiter" },
              ...people.map((p) => ({ value: p.id, label: p.name })),
            ]}
            style={{ width: 165 }}
          />
        </div>
      )}

      {user.allJobs && (
        <div className="db-fgroup">
          <span className="db-fgroup__label">Chapter</span>
          <Select
            size="sm"
            aria-label="Chapter"
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
            options={[
              { value: "", label: "Tất cả chapter" },
              ...chapters.map((c) => ({ value: c.id, label: c.name })),
            ]}
            style={{ width: 160 }}
          />
        </div>
      )}

      <div className="db-fgroup">
        <span className="db-fgroup__label">Position</span>
        <Select
          size="sm"
          aria-label="Position"
          value={positionId}
          onChange={(e) => setPositionId(e.target.value)}
          options={[
            { value: "", label: "Tất cả vị trí" },
            ...positions.map((p) => ({ value: p.id, label: p.title })),
          ]}
          style={{ width: 190 }}
        />
      </div>

      <div className="db-fgroup">
        <span className="db-fgroup__label">Job type</span>
        <Select
          size="sm"
          aria-label="Job type"
          value={jobType}
          onChange={(e) =>
            setJobType(e.target.value as "all" | "full_time" | "internship")
          }
          options={[
            { value: "all", label: "Tất cả loại hình" },
            { value: "full_time", label: "Full-time" },
            { value: "internship", label: "Internship" },
          ]}
          style={{ width: 145 }}
        />
      </div>

      <div className="db-fgroup">
        <span className="db-fgroup__label">Source</span>
        <Select
          size="sm"
          aria-label="Source"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          options={[
            { value: "", label: "Tất cả nguồn" },
            ...SOURCE_OPTIONS.map((s) => ({ value: s, label: s })),
          ]}
          style={{ width: 140 }}
        />
      </div>

      {hasActiveFilters && (
        <Button
          size="sm"
          variant="ghost"
          icon="rotate-ccw"
          onClick={resetFilters}
        >
          Reset
        </Button>
      )}
    </div>
  );

  if (loading && !data) {
    return (
      <div className="db-wrap">
        <div className="db-head">
          <h2>Overview</h2>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="db-wrap">
        <div className="db-head">
          <h2>Overview</h2>
        </div>
        {filterBar}
        <Banner
          tone="warning"
          icon="triangle-alert"
          title="Không thể tải Dashboard"
          action={
            <Button size="sm" onClick={() => setReloadKey((k) => k + 1)}>
              Thử lại
            </Button>
          }
        >
          {error}
        </Banner>
      </div>
    );
  }

  if (!data) return null;

  const {
    kpis,
    completion,
    pipeline,
    pipelineSummary,
    candidatesOverTime,
    candidatesByJobType,
    offerSummary,
    cvSources,
    matchBands,
    scoringCounts,
    positionBreakDown,
  } = data;

  const maxFunnel = Math.max(1, pipeline[0]?.count ?? 0);
  const rawMaxTime = Math.max(
    1,
    ...candidatesOverTime.map((m) => m.candidates),
  );
  const yMax = niceMax(rawMaxTime);
  const yTicks = [0, Math.round(yMax / 3), Math.round((2 * yMax) / 3), yMax];

  const totalByType =
    candidatesByJobType.fullTime + candidatesByJobType.internship;
  const maxPosHc = Math.max(
    1,
    ...positionBreakDown.map((r) =>
      Math.max(r.headcount, r.hired, r.onboarded),
    ),
  );
  const filteredTarget = positionBreakDown.reduce((s, r) => s + r.headcount, 0);
  const filteredHired = positionBreakDown.reduce((s, r) => s + r.hired, 0);
  const filteredOnboarded = positionBreakDown.reduce(
    (s, r) => s + r.onboarded,
    0,
  );
  const filteredMissing = Math.max(0, filteredTarget - filteredHired);
  const filteredPct =
    filteredTarget > 0
      ? Math.round((filteredHired / filteredTarget) * 1000) / 10
      : 0;
  const filteredOpenCount = positionBreakDown.filter(
    (r) => r.status === "Open",
  ).length;
  const filteredClosedCount = positionBreakDown.filter(
    (r) => r.status === "Closed",
  ).length;

  // Map data to existing reusable CvSourcesCard & MatchBandsCard props from overview.tsx
  const cvSourceItems = cvSources.map((s) => ({
    src: s.source,
    n: s.received,
    p: s.passed,
  }));
  const bandMap = new Map(matchBands.map((b) => [b.band, b.count]));
  const matchBandEntries = BAND_ORDER.map(
    (b) => [b, bandMap.get(b) ?? 0] as const,
  );
  const unscoredEntries = [
    ["Scoring", scoringCounts.scoring, "scoring"],
    ["Scoring failed", scoringCounts.failed, "failed"],
  ] as const;

  return (
    <div className="db-wrap">
      <div className="db-head">
        <h2>Overview</h2>
      </div>

      {error && (
        <Banner
          tone="warning"
          icon="triangle-alert"
          action={
            <Button size="sm" onClick={() => setReloadKey((k) => k + 1)}>
              Thử lại
            </Button>
          }
        >
          {error}
        </Banner>
      )}

      {/* 5 Fixed Overview KPI Cards (scoped by RBAC only, unaffected by filter bar) */}
      <div className="db-kpis">
        <KpiCard
          label="Headcount"
          value={kpis.headcount}
          progressPct={100}
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Open Position"
          value={kpis.openPosition}
          progressPct={
            kpis.openPosition > 0
              ? Math.min(
                  100,
                  Math.round(
                    (kpis.openPosition /
                      Math.max(1, positions.length || kpis.openPosition)) *
                      100,
                  ),
                )
              : 0
          }
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Total Candidates"
          value={kpis.totalCandidates}
          variant="slate"
          progressPct={100}
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Đã tuyển thành công"
          value={kpis.hired}
          sub={`Mục tiêu ${completion.target}`}
          variant="accent"
          progressPct={completion.percentage}
          ready={overviewReady}
          deps={[hasLoaded]}
        />
        <KpiCard
          label="Đã onboard"
          value={kpis.onboarded}
          sub="Tổng toàn hệ thống"
          progressPct={kpis.hired > 0 ? (kpis.onboarded / kpis.hired) * 100 : 0}
          ready={overviewReady}
          deps={[hasLoaded]}
        />
      </div>

      {/* Fixed Completion Banner */}
      <div className="db-completion">
        <div className="db-completion__left">
          <span className="db-completion__overline">Hoàn thành kế hoạch</span>
          <span className="db-completion__label">
            {completion.hired} / {completion.target} người
          </span>
        </div>
        <div className="db-completion__bar">
          <i
            style={{
              width: overviewReady
                ? Math.min(100, completion.percentage) + "%"
                : "0%",
            }}
          />
        </div>
        <div className="db-completion__right">
          <span className="db-completion__pct">
            {String(completion.percentage).replace(".", ",")}%
          </span>
          <span className="db-completion__note">
            Còn thiếu {completion.missing} người
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      {filterBar}

      {/* Filtered Analytics Section */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 16,
          opacity: loading ? 0.65 : 1,
          transition: "opacity 180ms ease",
        }}
      >
        {/* Row 1: Pipeline + Candidates over time */}
        <div className="db-grid2">
          <section className="ov-card">
            <header className="ov-card__h">
              <div>
                <h3>Pipeline</h3>
                <span className="shx-small">
                  Số ứng viên theo stage ·{" "}
                  {positionId
                    ? (positions.find((p) => p.id === positionId)?.title ??
                      "Vị trí đã chọn")
                    : "Tất cả vị trí"}
                </span>
              </div>
            </header>
            <div className="ov-card__b" style={{ gap: 12 }}>
              <div className="db-funnel">
                {pipeline.map((step, i) => {
                  const w = (step.count / maxFunnel) * 100;
                  return (
                    <div key={step.stageType} className="db-funnel__row">
                      <span className="db-funnel__label">{step.stage}</span>
                      <span className="db-funnel__track">
                        <i
                          className="db-funnel__fill"
                          style={{
                            width: ready
                              ? (step.count > 0 ? Math.max(2, w) : 0) + "%"
                              : "0%",
                            background: FUNNEL_COLORS[i] ?? "var(--green-700)",
                          }}
                        />
                      </span>
                      <span className="db-funnel__count">{step.count}</span>
                      <span className="db-funnel__pct">
                        {fmtPct(step.count, maxFunnel, 1).replace(".", ",")}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="db-pipe-stats">
                <div className="db-pipe-stat">
                  <small>Đang xử lý</small>
                  <b>{pipelineSummary.inProgress.toLocaleString("vi-VN")}</b>
                  <div className="db-pipe-stat__bar">
                    <i
                      style={{
                        width: ready
                          ? fmtPct(pipelineSummary.inProgress, maxFunnel)
                          : "0%",
                        background: "var(--green-700)",
                      }}
                    />
                  </div>
                </div>
                <div className="db-pipe-stat">
                  <small>Đã loại</small>
                  <b>{pipelineSummary.rejected.toLocaleString("vi-VN")}</b>
                  <div className="db-pipe-stat__bar">
                    <i
                      style={{
                        width: ready
                          ? fmtPct(pipelineSummary.rejected, maxFunnel)
                          : "0%",
                        background: "#C26D2D",
                      }}
                    />
                  </div>
                </div>
                <div className="db-pipe-stat">
                  <small>Tỷ lệ tuyển / ứng viên</small>
                  <b>{String(pipelineSummary.hireRate).replace(".", ",")}%</b>
                  <div className="db-pipe-stat__bar">
                    <i
                      style={{
                        width: ready
                          ? Math.min(100, pipelineSummary.hireRate) + "%"
                          : "0%",
                        background: "#1F3A4D",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="ov-card">
            <header className="ov-card__h">
              <h3>Ứng viên theo thời gian</h3>
              <span className="ad-sp" />
              <div className="db-tc__legend">
                <span>
                  <i style={{ background: "#239B7E" }} />
                  Ứng viên
                </span>
                <span>
                  <i style={{ background: "#1F3A4D" }} />
                  Đã tuyển
                </span>
              </div>
            </header>
            <div className="ov-card__b">
              {candidatesOverTime.length > 0 ? (
                <div className="db-tc">
                  <div className="db-tc__y">
                    {yTicks.map((t) => (
                      <span key={t} style={{ bottom: (t / yMax) * 100 + "%" }}>
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="db-tc__plot">
                    {yTicks.slice(1).map((t) => (
                      <div
                        key={t}
                        className="db-tc__grid"
                        style={{ bottom: (t / yMax) * 100 + "%" }}
                      />
                    ))}
                    <div className="db-tc__cols">
                      {candidatesOverTime.map((m) => (
                        <div key={m.month} className="db-tc__col">
                          <div className="db-tc__barwrap">
                            <span className="db-tc__val">{m.candidates}</span>
                            <i
                              className="db-tc__bar db-tc__bar--cand"
                              style={{
                                height: ready
                                  ? Math.max(
                                      m.candidates ? 4 : 0,
                                      Math.round((m.candidates / yMax) * 156),
                                    ) + "px"
                                  : "0px",
                              }}
                            />
                          </div>
                          <div className="db-tc__barwrap">
                            <span className="db-tc__val">{m.hired}</span>
                            <i
                              className="db-tc__bar db-tc__bar--hire"
                              style={{
                                height: ready
                                  ? Math.max(
                                      m.hired ? 4 : 0,
                                      Math.round((m.hired / yMax) * 156),
                                    ) + "px"
                                  : "0px",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="db-tc__x">
                    {candidatesOverTime.map((m) => (
                      <span key={m.month} className="db-tc__xlabel">
                        {formatMonth(m.month)}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ padding: "48px 0", textAlign: "center" }}>
                  <span className="shx-small">
                    Chưa có dữ liệu ứng viên trong khoảng thời gian này.
                  </span>
                </div>
              )}

              <div className="db-tc__types">
                <span className="db-tc__typehead">Ứng viên theo job type</span>
                <div className="db-tc__type">
                  <span>Full-time</span>
                  <b>{candidatesByJobType.fullTime.toLocaleString("vi-VN")}</b>
                  <small>
                    {fmtPct(candidatesByJobType.fullTime, totalByType)}
                  </small>
                </div>
                <div className="db-tc__type">
                  <span>Intern</span>
                  <b>
                    {candidatesByJobType.internship.toLocaleString("vi-VN")}
                  </b>
                  <small>
                    {fmtPct(candidatesByJobType.internship, totalByType)}
                  </small>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Row 2: Offer by state (left) + Reused CV sources & Match bands stacked (right) */}
        <div className="db-grid-asym">
          <section className="ov-card">
            <header className="ov-card__h">
              <div>
                <h3>Offer by state</h3>
                <span className="shx-small">Tỷ lệ chấp nhận offer</span>
              </div>
            </header>
            <div className="ov-card__b">
              <div className="db-offer">
                <div>
                  <div className="db-offer__rate-num">
                    {String(offerSummary.acceptanceRate).replace(".", ",")}%
                  </div>
                  <div className="db-offer__sub">
                    {offerSummary.accepted} offer chấp nhận /{" "}
                    {offerSummary.totalSent} offer đã gửi
                  </div>
                </div>

                <div className="db-offer__stacked">
                  <span
                    className="db-offer__seg"
                    style={{
                      width: ready
                        ? fmtPct(offerSummary.accepted, offerSummary.totalSent)
                        : "0%",
                      background: "var(--green-700)",
                    }}
                  />
                  <span
                    className="db-offer__seg"
                    style={{
                      width: ready
                        ? fmtPct(offerSummary.declined, offerSummary.totalSent)
                        : "0%",
                      background: "#C26D2D",
                    }}
                  />
                  <span
                    className="db-offer__seg"
                    style={{
                      width: ready
                        ? fmtPct(offerSummary.pending, offerSummary.totalSent)
                        : "0%",
                      background: "var(--neutral-300, #C5CEC9)",
                    }}
                  />
                </div>

                <div className="db-offer__cols">
                  <div className="db-offer__col">
                    <span className="db-offer__col-lbl">
                      <i style={{ background: "var(--green-700)" }} />
                      Chấp nhận
                    </span>
                    <span
                      className="db-offer__col-val"
                      style={{ color: "var(--green-700)" }}
                    >
                      {offerSummary.accepted}
                    </span>
                  </div>
                  <div className="db-offer__col">
                    <span className="db-offer__col-lbl">
                      <i style={{ background: "#C26D2D" }} />
                      Từ chối
                    </span>
                    <span
                      className="db-offer__col-val"
                      style={{ color: "#C26D2D" }}
                    >
                      {offerSummary.declined}
                    </span>
                  </div>
                  <div className="db-offer__col">
                    <span className="db-offer__col-lbl">
                      <i
                        style={{ background: "var(--neutral-400, #9CA3AF)" }}
                      />
                      Chờ phản hồi
                    </span>
                    <span
                      className="db-offer__col-val"
                      style={{ color: "var(--fg-2)" }}
                    >
                      {offerSummary.pending}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="db-stack">
            <CvSourcesCard
              sources={cvSourceItems}
              note="Passed = cleared the first stage or later"
              ready={ready}
              onSelect={(src) => setSource((prev) => (prev === src ? "" : src))}
            />
            <MatchBandsCard
              bands={matchBandEntries}
              unscored={unscoredEntries}
              ready={ready}
            />
          </div>
        </div>

        {/* Row 3: Chi tiết tuyển dụng theo từng vị trí */}
        <section className="ov-card">
          <header className="ov-card__h">
            <h3>Chi tiết tuyển dụng theo từng vị trí</h3>
            <span className="ad-sp" />
            <span className="shx-small sh-num">
              {positionBreakDown.length} vị trí
            </span>
          </header>
          <div className="ov-card__b">
            {positionBreakDown.length > 0 ? (
              <div className="db-breakdown">
                <div className="db-breakdown__inner">
                  <div className="db-breakdown__head">
                    <span>Vị trí / Chapter</span>
                    <div className="db-breakdown__legend">
                      <span>
                        <i style={{ background: "#C5D0CD" }} />
                        Cần tuyển
                      </span>
                      <span>
                        <i style={{ background: "#1B8F6A" }} />
                        Đã tuyển
                      </span>
                      <span>
                        <i style={{ background: "#233B4D" }} />
                        Đã onboard
                      </span>
                    </div>
                    <span>Trạng thái</span>
                    <span style={{ textAlign: "center" }}>Còn thiếu</span>
                    <span>Hoàn thành</span>
                  </div>

                  {positionBreakDown.map((row) => {
                    const [tone, icon] = ST_TONE[row.status];
                    const totalSlots = Math.max(
                      row.headcount,
                      row.hired,
                      row.onboarded,
                    );
                    const segOnboard = row.onboarded;
                    const segHiredOnly = Math.max(0, row.hired - row.onboarded);
                    const segRemaining = Math.max(
                      0,
                      row.headcount - Math.max(row.hired, row.onboarded),
                    );
                    const barWidth =
                      totalSlots > 0
                        ? Math.max(
                            4,
                            Math.min(76, (totalSlots / maxPosHc) * 76),
                          )
                        : 0;
                    return (
                      <div key={row.jobId} className="db-breakdown__row">
                        <div className="db-breakdown__pos">
                          <b>{row.title}</b>
                          <small>{row.chapter}</small>
                        </div>

                        <div className="db-breakdown__barrow">
                          {totalSlots > 0 && (
                            <span
                              className="db-breakdown__singlebar"
                              title={`Cần tuyển: ${row.headcount} · Đã tuyển: ${row.hired} · Đã onboard: ${row.onboarded}`}
                              style={{ width: ready ? barWidth + "%" : "0%" }}
                            >
                              {segOnboard > 0 && (
                                <i
                                  style={{
                                    width:
                                      (segOnboard / totalSlots) * 100 + "%",
                                    background: "#233B4D",
                                  }}
                                />
                              )}
                              {segHiredOnly > 0 && (
                                <i
                                  style={{
                                    width:
                                      (segHiredOnly / totalSlots) * 100 + "%",
                                    background: "#1B8F6A",
                                  }}
                                />
                              )}
                              {segRemaining > 0 && (
                                <i
                                  style={{
                                    width:
                                      (segRemaining / totalSlots) * 100 + "%",
                                    background: "#C5D0CD",
                                  }}
                                />
                              )}
                            </span>
                          )}
                          <span
                            className="db-breakdown__barnum"
                            style={{ marginLeft: totalSlots > 0 ? 8 : 0 }}
                          >
                            <span style={{ color: "var(--muted)" }}>
                              {row.headcount}
                            </span>
                            {" / "}
                            <span style={{ color: "var(--green-700)" }}>
                              {row.hired}
                            </span>
                            {" / "}
                            <span style={{ color: "#233B4D" }}>
                              {row.onboarded}
                            </span>
                          </span>
                        </div>

                        <span>
                          <Badge tone={tone} icon={icon}>
                            {row.status}
                          </Badge>
                        </span>

                        <span className="db-breakdown__missing">
                          {row.remaining}
                        </span>

                        <div className="db-breakdown__done">
                          <b>{row.completionPercentage}%</b>
                          <div className="db-breakdown__prog">
                            <i
                              style={{
                                width: ready
                                  ? Math.min(100, row.completionPercentage) +
                                    "%"
                                  : "0%",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <div className="db-breakdown__foot">
                    <span>Tổng cộng</span>
                    <span className="sh-num" style={{ fontSize: 12.5 }}>
                      <span style={{ color: "var(--muted)" }}>
                        {filteredTarget} cần tuyển
                      </span>
                      {" / "}
                      <span style={{ color: "var(--green-700)" }}>
                        {filteredHired} đã tuyển
                      </span>
                      {" / "}
                      <span style={{ color: "#233B4D" }}>
                        {filteredOnboarded} onboard
                      </span>
                    </span>
                    <span className="sh-num" style={{ fontSize: 12.5 }}>
                      {filteredOpenCount} mở / {filteredClosedCount} đóng
                    </span>
                    <span className="db-breakdown__missing">
                      {filteredMissing}
                    </span>
                    <span
                      className="sh-num"
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: "var(--green-700)",
                      }}
                    >
                      {String(filteredPct).replace(".", ",")}%
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <span className="shx-small">
                Không có vị trí nào khớp với bộ lọc hiện tại.
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
