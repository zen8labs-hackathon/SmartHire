"use client";

import * as React from "react";
import type { Role } from "./data";
import { Banner, Button } from "./ext";
import { CandidatesOverTimeCard } from "./dashboard/candidates-over-time-card";
import { DashboardReportExport } from "./dashboard/dashboard-report-export";
import { DashboardFilterBar } from "./dashboard/dashboard-filters";
import { DashboardSignalCards } from "./dashboard/dashboard-signal-cards";
import { DashboardSkeleton } from "./dashboard/dashboard-skeleton";
import { DashboardSummary } from "./dashboard/dashboard-summary";
import { OfferByStateCard } from "./dashboard/offer-by-state-card";
import { PipelineCard } from "./dashboard/pipeline-card";
import { PositionStatusCard } from "./dashboard/position-status-card";
import { RecruitmentTimingCard } from "./dashboard/recruitment-timing-card";
import { useAnimatedReady } from "./dashboard/use-dashboard-animation";
import {
  getDashboardSourceOptions,
  useDashboardFilterOptions,
} from "./dashboard/use-dashboard-filter-options";
import { useDashboardFilters } from "./dashboard/use-dashboard-filters";
import { useDashboardOverview } from "./dashboard/use-dashboard-overview";

export function DashboardTab({
  user,
  actionHost,
}: {
  user: Role;
  actionHost: HTMLSpanElement | null;
}) {
  const pipelineTooltipId = React.useId();
  const dashboard = React.useRef<HTMLDivElement>(null);
  const filters = useDashboardFilters();
  const { positionId, source } = filters.values;
  const { chapters, people } = useDashboardFilterOptions(user.key);
  const { data, loadedRequestKey, error, isCurrentData, retry } = useDashboardOverview(
    filters.values,
    filters.isDateRangeReady,
  );
  const positions = data?.positionOptions ?? [];
  const hasLoaded = data !== null;
  const ready = useAnimatedReady([hasLoaded]);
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

  if (!data) {
    return (
      <div className="db-wrap" ref={dashboard}>
        {!error?.accessDenied && filterBar}
        {error ? (
          <Banner
            tone="warning"
            icon="triangle-alert"
            title={error.accessDenied ? "Dashboard access restricted" : "Could not load dashboard"}
            action={
              error.accessDenied ? undefined : (
                <Button size="sm" onClick={retry}>Retry</Button>
              )
            }
          >
            {error.message}
          </Banner>
        ) : <DashboardSkeleton />}
      </div>
    );
  }

  const {
    kpis,
    completion,
    pipeline,
    pipelineSummary,
    stageConversions,
    rejectionReasons,
    offerDeclineReasons,
    candidatesOverTime,
    candidatesByJobType,
    totalCv,
    cvSources,
    matchBands,
    scoringCounts,
    positionStatusCounts,
    recruitmentTiming,
  } = data;
  const offerDetails =
    pipeline.find(({ stageType }) => stageType === "offer")?.details ?? [];
  const positionLabel = positionId
    ? (positions.find((p) => p.id === positionId)?.title ?? "Selected position")
    : "All Positions";

  return (
    <div className="db-wrap" ref={dashboard}>
      {filterBar}
      {actionHost && (
        <DashboardReportExport
          actionHost={actionHost}
          data={data}
          filters={filters.values}
          chapters={chapters}
          people={people}
          enabled={isCurrentData}
          onScopeChanged={retry}
          onEditFilters={() =>
            dashboard.current
              ?.querySelector<HTMLElement>(
                '[data-dashboard-date-range] [role="spinbutton"]',
              )
              ?.focus()
          }
        />
      )}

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

      <DashboardSummary
        kpis={kpis}
        completion={completion}
        totalCv={totalCv}
        positions={positions}
        hasLoaded={hasLoaded}
        ready={ready}
        overviewReady={ready}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {/* Row 1: Pipeline + Candidates over time */}
        <div className="db-grid2">
          <PipelineCard
            pipeline={pipeline}
            pipelineSummary={pipelineSummary}
            stageConversions={stageConversions ?? []}
            rejectionReasons={rejectionReasons ?? []}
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

        <div className="db-detail-grid">
          <OfferByStateCard
            offerDetails={offerDetails}
            declineReasons={offerDeclineReasons ?? []}
            animationKey={loadedRequestKey}
          />
          <PositionStatusCard
            counts={positionStatusCounts}
            animationKey={loadedRequestKey}
            ready={ready}
            source={source}
          />
          <DashboardSignalCards
            cvSources={cvSources}
            matchBands={matchBands}
            scoringCounts={scoringCounts}
            source={source}
            ready={ready}
          />
        </div>
        {recruitmentTiming && (
          <RecruitmentTimingCard timing={recruitmentTiming} hasSelectedPosition={!!positionId} />
        )}
      </div>
    </div>
  );
}
