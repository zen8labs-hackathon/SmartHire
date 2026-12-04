"use client";

import * as React from "react";
import type { Role } from "./data";
import { Banner, Button } from "./ext";
import { CandidatesOverTimeCard } from "./dashboard/candidates-over-time-card";
import { DashboardFilterBar } from "./dashboard/dashboard-filters";
import { DashboardSignalCards } from "./dashboard/dashboard-signal-cards";
import { DashboardSkeleton } from "./dashboard/dashboard-skeleton";
import { DashboardSummary } from "./dashboard/dashboard-summary";
import { HiringProgressByPositionCard } from "./dashboard/hiring-progress-by-position-card";
import { OfferByStateCard } from "./dashboard/offer-by-state-card";
import { PipelineCard } from "./dashboard/pipeline-card";
import { useAnimatedReady } from "./dashboard/use-dashboard-animation";
import {
  getDashboardSourceOptions,
  useDashboardFilterOptions,
} from "./dashboard/use-dashboard-filter-options";
import { useDashboardFilters } from "./dashboard/use-dashboard-filters";
import { useDashboardOverview } from "./dashboard/use-dashboard-overview";

export function DashboardTab({ user }: { user: Role }) {
  const pipelineTooltipId = React.useId();
  const filters = useDashboardFilters();
  const { positionId, source } = filters.values;
  const { chapters, people } = useDashboardFilterOptions(user.key);
  const { data, loading, error, retry } = useDashboardOverview(filters.values);
  const positions = data?.positionOptions ?? [];
  const ready = useAnimatedReady([data]);
  const hasLoaded = data !== null;
  const overviewReady = useAnimatedReady([hasLoaded]);
  const filterBar = (
    <DashboardFilterBar
      filters={filters}
      options={{
        chapters,
        people,
        positions,
        sourcesOptions: getDashboardSourceOptions(data?.cvSources, source),
      }}
      user={user}
    />
  );

  if (loading && !data) {
    return (
      <div className="db-wrap">
        <div className="db-head">
          <h2>Overview</h2>
        </div>
        {filterBar}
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
        {!error.accessDenied && filterBar}
        <Banner
          tone="warning"
          icon="triangle-alert"
          title={
            error.accessDenied ? "Dashboard access restricted" : "Could not load dashboard"
          }
          action={
            error.accessDenied ? undefined : (
              <Button size="sm" onClick={retry}>
                Retry
              </Button>
            )
          }
        >
          {error.message}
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
    totalCv,
    cvSources,
    matchBands,
    scoringCounts,
    positionBreakDown,
  } = data;
  const offerDetails =
    pipeline.find(({ stageType }) => stageType === "offer")?.details ?? [];
  const positionLabel = positionId
    ? (positions.find((p) => p.id === positionId)?.title ?? "Selected position")
    : "All Positions";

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
            <Button size="sm" onClick={retry}>
              Retry
            </Button>
          }
        >
          {error.message}
        </Banner>
      )}

      {filterBar}

      <DashboardSummary
        kpis={kpis}
        completion={completion}
        totalCv={totalCv}
        positions={positions}
        hasLoaded={hasLoaded}
        ready={ready}
        overviewReady={overviewReady}
      />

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
          <PipelineCard
            pipeline={pipeline}
            pipelineSummary={pipelineSummary}
            positionLabel={positionLabel}
            pipelineTooltipId={pipelineTooltipId}
            ready={ready}
          />
          <CandidatesOverTimeCard
            candidatesOverTime={candidatesOverTime}
            candidatesByJobType={candidatesByJobType}
            ready={ready}
          />
        </div>

        <div className="db-grid-asym">
          <OfferByStateCard offerDetails={offerDetails} />
          <DashboardSignalCards
            cvSources={cvSources}
            matchBands={matchBands}
            scoringCounts={scoringCounts}
            source={source}
            setSource={filters.setSource}
            ready={ready}
          />
        </div>

        <HiringProgressByPositionCard
          positionBreakDown={positionBreakDown}
          ready={ready}
        />
      </div>
    </div>
  );
}
