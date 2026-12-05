import type { QueryExecutor } from "@/lib/db/config/client";
import { listAllowedChaptersForJobs } from "@/lib/db/job-permissions";
import type { DashboardFilter } from "./dashboard-filter-schema";
import {
  getApplicationKpis,
  getApplicationsByJobType,
  getCandidatesOverTime,
} from "./dashboard/application-metrics";
import { listDashboardCvSources } from "./dashboard/cv-intake-metrics";
import { canOpenDashboard } from "./dashboard/dashboard-access";
import { buildCaWhere, buildJobWhere } from "./dashboard/dashboard-scope";
import { emptyFilteredResult } from "./dashboard/empty-dashboard-overview";
import { getInterviewCounts } from "./dashboard/interview-metrics";
import {
  getDashboardMatchBandRows,
  summarizeDashboardMatchBands,
} from "./dashboard/match-band-metrics";
import { getOfferCounts } from "./dashboard/offer-metrics";
import { buildPipelineDetails } from "./dashboard/pipeline-details";
import { getPipelineStageCounts } from "./dashboard/pipeline-stage-counts";
import {
  buildPositionBreakdown,
  getDashboardHiringTotals,
  getDashboardPositionOptions,
  getDashboardPositionStatusCounts,
  getFilteredDashboardPositions,
  getPositionBreakdownRows,
} from "./dashboard/position-metrics";
import { getProbationPassedCount } from "./dashboard/probation-metrics";
import type {
  DashboardOverviewResult,
  DashboardViewer,
} from "./dashboard/types";
import { jobToPositionStatus } from "./list-with-enrichment";

export type { DashboardOverviewResult } from "./dashboard/types";

export async function getDashboardOverview(
  db: QueryExecutor,
  filter: DashboardFilter,
  viewer: DashboardViewer,
): Promise<DashboardOverviewResult | null> {
  if (!(await canOpenDashboard(db, viewer))) return null;

  const jobScope = buildJobWhere(filter, viewer);
  const [positionOptions, filteredJobsRes, positionStatusCounts] =
    await Promise.all([
      getDashboardPositionOptions(db, viewer),
      getFilteredDashboardPositions(db, jobScope),
      getDashboardPositionStatusCounts(
        db,
        buildJobWhere(filter, viewer, { includeDrafts: true }),
        filter,
      ),
    ]);

  const jobRows = filteredJobsRes.rows;
  const jobIds = jobRows.map((j) => j.id);
  const caScope = buildCaWhere(jobIds, filter);
  if (jobRows.length === 0) {
    const { rows } = await getCandidatesOverTime(db, caScope);
    return emptyFilteredResult(positionOptions, positionStatusCounts, rows);
  }

  // Activity on an older position still counts on the date it occurred.
  const { start, end } = filter.dateRange;
  const positionsStartedInRange = jobRows.filter(
    ({ start_date }) => start_date !== null && start_date >= start && start_date <= end,
  );
  const headcount = positionsStartedInRange.reduce(
    (total, job) => total + Number(job.headcount ?? 0),
    0,
  );

  const openPosition = positionsStartedInRange.filter(
    (job) => jobToPositionStatus(job) === "Open",
  ).length;
  const [
    kpiRes,
    hiringTotalsRes,
    stageCountsRes,
    interviewRes,
    probationPassedRes,
    timeRes,
    jobTypeRes,
    offerCountsRes,
    cvSources,
    bandRes,
    breakdownRes,
    chapterMap,
  ] = await Promise.all([
    getApplicationKpis(db, caScope),
    getDashboardHiringTotals(
      db,
      jobIds,
      filter,
      positionsStartedInRange.map(({ id }) => id),
    ),
    getPipelineStageCounts(db, jobIds, filter),
    getInterviewCounts(db, jobIds, filter),
    getProbationPassedCount(db, jobIds, filter),
    getCandidatesOverTime(db, caScope),
    getApplicationsByJobType(db, caScope),
    getOfferCounts(db, caScope),
    listDashboardCvSources(db, jobIds, filter),
    getDashboardMatchBandRows(db, caScope),
    getPositionBreakdownRows(db, caScope),
    listAllowedChaptersForJobs(db, jobIds),
  ]);

  const kpi = kpiRes.rows[0];
  const totalCandidates = kpi?.total_candidates ?? 0;
  const hiresFromApplicationsInRange = kpi?.hired ?? 0;
  const hiringTotals = hiringTotalsRes.rows[0];
  const hiredToDate = hiringTotals?.hired_to_date ?? 0;
  const { pipeline, inProgress, unresolved } = buildPipelineDetails(
    stageCountsRes.rows,
    interviewRes.rows[0] ?? { total: 0, completed: 0 },
    probationPassedRes.rows[0]?.count ?? 0,
    offerCountsRes.rows[0],
  );
  const jobTypeRow = jobTypeRes.rows[0];
  const candidatesByJobType = {
    fullTime: jobTypeRow?.full_time ?? 0,
    internship: jobTypeRow?.internship ?? 0,
  };
  const { matchBands, scoringCounts } = summarizeDashboardMatchBands(
    bandRes.rows,
  );
  const positionBreakDown = buildPositionBreakdown(
    jobRows,
    breakdownRes.rows,
    chapterMap,
  );

  return {
    kpis: {
      headcount,
      openPosition,
      totalCandidates,
      hired: hiringTotals?.hired_in_range ?? 0,
      onboarded: hiringTotals?.onboarded ?? 0,
    },
    completion: {
      hired: hiredToDate,
      target: headcount,
      percentage:
        headcount > 0 ? Math.round((hiredToDate / headcount) * 1000) / 10 : 0,
      missing: Math.max(0, headcount - hiredToDate),
    },
    positionOptions,
    positionStatusCounts,
    pipeline,
    pipelineSummary: {
      inProgress,
      unresolved,
      rejected: kpi?.rejected ?? 0,
      hireRate:
        totalCandidates > 0
          ? Math.round((hiresFromApplicationsInRange / totalCandidates) * 1000) /
            10
          : 0,
    },
    candidatesOverTime: timeRes.rows,
    candidatesByJobType,
    totalCv: cvSources.reduce((total, { received }) => total + received, 0),
    cvSources,
    matchBands,
    scoringCounts,
    positionBreakDown,
  };
}
