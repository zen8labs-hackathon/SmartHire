import { jobAclVisibleSql } from "@/lib/authz/job-access";
import type { QueryExecutor } from "@/lib/db/config/client";
import { listAllowedChaptersForJobs } from "@/lib/db/job-permissions";
import type { JobStatus } from "@/lib/db/jobs";
import { applicationStoppedSql } from "./application-state";
import { type DashboardFilter } from "./dashboard-filter-schema";
import {
  type MatchBand,
  matchStatusToScoring,
  scoreToBand,
} from "./list-position-candidates";
import {
  jobToPositionStatus,
  type PositionStatus,
} from "./list-with-enrichment";

export type DashboardViewer = {
  userId: string;
  isHr: boolean;
  chapterHeadId: string[];
};

export type DashboardOverviewResult = {
  kpis: {
    headcount: number;
    openPosition: number;
    totalCandidates: number;
    hired: number;
    onboarded: number;
  };

  completion: {
    hired: number;
    target: number;
    percentage: number;
    missing: number;
  };

  pipeline: {
    stage: string;
    stageType: string;
    count: number;
  }[];

  pipelineSummary: {
    inProgress: number;
    rejected: number;
    hireRate: number;
  };

  candidatesOverTime: {
    month: string;
    candidates: number;
    hired: number;
  }[];

  candidatesByJobType: {
    fullTime: number;
    internship: number;
  };

  offerSummary: {
    acceptanceRate: number;
    accepted: number;
    declined: number;
    pending: number;
    totalSent: number;
  };

  cvSources: {
    source: string;
    received: number;
    passed: number;
  }[];

  matchBands: {
    band: MatchBand;
    count: number;
  }[];

  scoringCounts: {
    scoring: number;
    failed: number;
  };

  positionBreakDown: {
    jobId: string;
    title: string;
    chapter: string;
    status: PositionStatus;
    headcount: number;
    hired: number;
    onboarded: number;
    remaining: number;
    completionPercentage: number;
  }[];
};

type JobSummaryRow = {
  id: string;
  position: string;
  status: JobStatus;
  update_note: string | null;
  employment_status: string | null;
  headcount: number | null;
};

const MATCH_BANDS_ORDER: MatchBand[] = [
  "strong",
  "good",
  "partial",
  "limited",
  "review",
];

const SOURCE_LABEL_SQL =
  "CASE WHEN ca.source::text = 'Other' AND ca.source_other IS NOT NULL AND ca.source_other <> '' THEN ca.source_other ELSE ca.source::text END";

export async function getDashboardOverview(
  db: QueryExecutor,
  filter: DashboardFilter,
  viewer: DashboardViewer,
): Promise<DashboardOverviewResult> {
  // Query 0 (Fixed Overview): scoped ONLY by viewer RBAC, never affected by UI filters
  // Query 1 (Filtered Jobs): scoped by viewer RBAC + UI filters for charts & breakdown table
  const jobScope = buildJobWhere(filter, viewer);
  const [overview, filteredJobsRes] = await Promise.all([
    fetchFixedOverview(db, viewer),
    db.query<JobSummaryRow>(
      `SELECT j.id, j.position, j.status, j.update_note, j.employment_status, j.headcount
       FROM jobs j
       WHERE ${jobScope.where}`,
      jobScope.values,
    ),
  ]);

  const jobRows = filteredJobsRes.rows;
  if (jobRows.length === 0) {
    return emptyFilteredResult(overview.kpis, overview.completion);
  }

  const jobIds = jobRows.map((j) => j.id);
  const caScope = buildCaWhere(jobIds, filter);

  // Queries 2-7 in parallel
  const [
    kpiRes,
    funnelRes,
    timeRes,
    jobTypeRes,
    offerRes,
    sourceRes,
    bandRes,
    breakdownRes,
    chapterMap,
  ] = await Promise.all([
    // Query 2: Candidate KPIs
    db.query<{
      total_applications: number;
      total_candidates: number;
      hired: number;
      onboarded: number;
      in_progress: number;
      rejected: number;
    }>(
      `SELECT
         COUNT(*)::int AS total_applications,
         COUNT(DISTINCT ca.candidate_id)::int AS total_candidates,
         COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired,
         COUNT(*) FILTER (
           WHERE ps.stage_type = 'probation' AND pss.is_passed = true
         )::int AS onboarded,
         COUNT(*) FILTER (
           WHERE ca.hired_at IS NULL AND NOT ${applicationStoppedSql()}
         )::int AS in_progress,
         COUNT(*) FILTER (
           WHERE ca.hired_at IS NULL AND ${applicationStoppedSql()}
         )::int AS rejected
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
       LEFT JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
       LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
       WHERE ${caScope.where}`,
      caScope.values,
    ),

    // Query 3: Pipeline funnel stage counts (applications that reached each stage_type)
    db.query<{ stage_type: string; count: number }>(
      `SELECT
         ps.stage_type,
         COUNT(DISTINCT ca.id)::int AS count
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       JOIN candidate_stage_history csh ON csh.campaign_applied_id = ca.id
       JOIN job_stage_mappings jsm ON jsm.id = csh.to_stage_mapping_id
       JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
       WHERE ${caScope.where}
       GROUP BY ps.stage_type`,
      caScope.values,
    ),

    // Query 4a: Candidates & hired over time by month (VN timezone)
    db.query<{ month: string; candidates: number; hired: number }>(
      `SELECT
         TO_CHAR(ca.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS month,
         COUNT(DISTINCT ca.candidate_id)::int AS candidates,
         COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       WHERE ${caScope.where}
       GROUP BY 1
       ORDER BY 1 ASC`,
      caScope.values,
    ),

    // Query 4b: Candidates by job type
    db.query<{ full_time: number; internship: number }>(
      `SELECT
         COUNT(*) FILTER (
           WHERE j.employment_status IS NULL OR j.employment_status NOT ILIKE '%intern%'
         )::int AS full_time,
         COUNT(*) FILTER (
           WHERE j.employment_status ILIKE '%intern%'
         )::int AS internship
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       JOIN jobs j ON j.id = ca.job_id
       WHERE ${caScope.where}`,
      caScope.values,
    ),

    // Query 5: Offer acceptance summary
    db.query<{ accepted: number; declined: number; pending: number }>(
      `SELECT
         COUNT(*) FILTER (
           WHERE ca.hired_at IS NOT NULL OR (ps.stage_type = 'offer' AND pss.is_passed = true)
         )::int AS accepted,
         COUNT(*) FILTER (
           WHERE ps.stage_type = 'offer'
             AND (pss.is_withdraw = true OR (pss.is_terminal = true AND pss.is_passed = false))
         )::int AS declined,
         COUNT(*) FILTER (
           WHERE ps.stage_type = 'offer'
             AND COALESCE(pss.is_terminal, false) = false
             AND COALESCE(pss.is_passed, false) = false
         )::int AS pending
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
       LEFT JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
       LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
       WHERE ${caScope.where}
         AND (ps.stage_type = 'offer' OR ca.hired_at IS NOT NULL)`,
      caScope.values,
    ),

    // Query 6a: CV sources
    db.query<{ source: string; received: number; passed: number }>(
      `WITH first_stage AS (
         SELECT job_id, MIN(sequence_number) AS min_seq
         FROM job_stage_mappings
         WHERE job_id = ANY($1::uuid[]) AND deleted_at IS NULL
         GROUP BY job_id
       )
       SELECT
         ${SOURCE_LABEL_SQL} AS source,
         COUNT(*)::int AS received,
         COUNT(*) FILTER (
           WHERE ca.hired_at IS NOT NULL
              OR jsm.sequence_number > COALESCE(fs.min_seq, 1)
              OR (jsm.sequence_number = COALESCE(fs.min_seq, 1) AND pss.is_passed = true)
         )::int AS passed
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN first_stage fs ON fs.job_id = ca.job_id
       LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
       LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
       WHERE ${caScope.where}
       GROUP BY 1
       ORDER BY received DESC`,
      caScope.values,
    ),

    // Query 6b: Match bands (reads active CV version first, falls back to campaign_applied)
    db.query<{
      score: number | null;
      status: string | null;
      count: number;
    }>(
      `SELECT
         COALESCE(cv.jd_match_score, ca.jd_match_score) AS score,
         COALESCE(cv.jd_match_status, ca.jd_match_status) AS status,
         COUNT(*)::int AS count
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN cv_detail_versions cv ON cv.id = ca.active_cv_version_id
       WHERE ${caScope.where}
       GROUP BY 1, 2`,
      caScope.values,
    ),

    // Query 7: Hired & onboarded counts grouped by job
    db.query<{ job_id: string; hired: number; onboarded: number }>(
      `SELECT
         ca.job_id,
         COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired,
         COUNT(*) FILTER (
           WHERE ps.stage_type = 'probation' AND pss.is_passed = true
         )::int AS onboarded
       FROM campaign_applied ca
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
       LEFT JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
       LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
       WHERE ${caScope.where}
       GROUP BY ca.job_id`,
      caScope.values,
    ),

    listAllowedChaptersForJobs(db, jobIds),
  ]);

  // Filtered KPIs for charts below the filter bar
  const kpi = kpiRes.rows[0];
  const totalApplications = kpi?.total_applications ?? 0;
  const totalCandidates = kpi?.total_candidates ?? 0;
  const hired = kpi?.hired ?? 0;

  // Normalize 5-stage pipeline funnel
  const funnelMap = new Map(funnelRes.rows.map((r) => [r.stage_type, r.count]));
  const pipeline = [
    { stage: "Tiếp nhận", stageType: "received", count: totalApplications },
    { stage: "Sàng lọc", stageType: "none", count: funnelMap.get("none") ?? 0 },
    {
      stage: "Phỏng vấn",
      stageType: "schedule",
      count: funnelMap.get("schedule") ?? 0,
    },
    { stage: "Offer", stageType: "offer", count: funnelMap.get("offer") ?? 0 },
    { stage: "Đã tuyển", stageType: "hired", count: hired },
  ];

  // Job type counts
  const jobTypeRow = jobTypeRes.rows[0];
  const candidatesByJobType = {
    fullTime: jobTypeRow?.full_time ?? 0,
    internship: jobTypeRow?.internship ?? 0,
  };

  // Offer summary
  const offer = offerRes.rows[0];
  const accepted = offer?.accepted ?? 0;
  const declined = offer?.declined ?? 0;
  const pending = offer?.pending ?? 0;
  const totalSent = accepted + declined + pending;
  const decided = accepted + declined;
  const acceptanceRate =
    decided > 0 ? Math.round((accepted / decided) * 1000) / 10 : 0;

  // Match bands (guarantee all 5 bands are present) + scoring counts
  const bandCounts = new Map<MatchBand, number>(
    MATCH_BANDS_ORDER.map((b) => [b, 0]),
  );
  let scoring = 0;
  let scoringFailed = 0;
  for (const row of bandRes.rows) {
    const state = matchStatusToScoring(row.status, row.score);
    if (state === "scoring") scoring += row.count;
    if (state === "error") scoringFailed += row.count;
    const band =
      state === "done" || state === "error"
        ? scoreToBand(row.score, row.status)
        : null;
    if (band) {
      bandCounts.set(band, (bandCounts.get(band) ?? 0) + row.count);
    }
  }
  const matchBands = MATCH_BANDS_ORDER.map((band) => ({
    band,
    count: bandCounts.get(band) ?? 0,
  }));
  const scoringCounts = { scoring, failed: scoringFailed };

  // Position breakdown
  const breakdownMap = new Map(
    breakdownRes.rows.map((r) => [
      r.job_id,
      { hired: r.hired, onboarded: r.onboarded },
    ]),
  );
  const statusOrder: Record<PositionStatus, number> = {
    Open: 0,
    "On hold": 1,
    Draft: 2,
    Closed: 3,
  };
  const positionBreakDown = jobRows
    .map((j) => {
      const chapters = chapterMap.get(j.id) ?? [];
      const hc = Number(j.headcount ?? 0);
      const stats = breakdownMap.get(j.id) ?? { hired: 0, onboarded: 0 };
      return {
        jobId: j.id,
        title: j.position,
        chapter: chapters.map((c) => c.name).join(", ") || "—",
        status: jobToPositionStatus(j),
        headcount: hc,
        hired: stats.hired,
        onboarded: stats.onboarded,
        remaining: Math.max(0, hc - stats.hired),
        completionPercentage: hc > 0 ? Math.round((stats.hired / hc) * 100) : 0,
      };
    })
    .sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        b.headcount - a.headcount ||
        a.title.localeCompare(b.title),
    );

  return {
    kpis: overview.kpis,
    completion: overview.completion,
    pipeline,
    pipelineSummary: {
      inProgress: kpi?.in_progress ?? 0,
      rejected: kpi?.rejected ?? 0,
      hireRate:
        totalCandidates > 0
          ? Math.round((hired / totalCandidates) * 1000) / 10
          : 0,
    },
    candidatesOverTime: timeRes.rows,
    candidatesByJobType,
    offerSummary: {
      acceptanceRate,
      accepted,
      declined,
      pending,
      totalSent,
    },
    cvSources: sourceRes.rows,
    matchBands,
    scoringCounts,
    positionBreakDown,
  };
}

async function fetchFixedOverview(
  db: QueryExecutor,
  viewer: DashboardViewer,
): Promise<Pick<DashboardOverviewResult, "kpis" | "completion">> {
  const conditions = ["j.deleted_at IS NULL", "j.flow_version = 2"];
  const values: unknown[] = [];
  if (!viewer.isHr) {
    values.push(viewer.userId);
    conditions.push(jobAclVisibleSql(values.length, "j.id"));
  }
  const jobWhere = conditions.join(" AND ");

  const [jobsRes, candRes] = await Promise.all([
    db.query<Pick<JobSummaryRow, "id" | "status" | "update_note" | "headcount">>(
      `SELECT j.id, j.status, j.update_note, j.headcount
       FROM jobs j
       WHERE ${jobWhere}`,
      values,
    ),
    db.query<{
      total_candidates: number;
      hired: number;
      onboarded: number;
    }>(
      `SELECT
         COUNT(DISTINCT ca.candidate_id)::int AS total_candidates,
         COUNT(*) FILTER (WHERE ca.hired_at IS NOT NULL)::int AS hired,
         COUNT(*) FILTER (
           WHERE ps.stage_type = 'probation' AND pss.is_passed = true
         )::int AS onboarded
       FROM campaign_applied ca
       JOIN jobs j ON j.id = ca.job_id AND ${jobWhere}
       JOIN candidates c ON c.id = ca.candidate_id AND c.deleted_at IS NULL
       LEFT JOIN job_stage_mappings jsm ON jsm.id = ca.current_job_stage_mapping_id
       LEFT JOIN pipeline_stages ps ON ps.id = jsm.pipeline_stage_id
       LEFT JOIN pipeline_sub_stages pss ON pss.id = ca.current_sub_state_id
       WHERE ca.deleted_at IS NULL`,
      values,
    ),
  ]);

  const headcount = jobsRes.rows.reduce(
    (sum, j) => sum + Number(j.headcount ?? 0),
    0,
  );
  const openPosition = jobsRes.rows.filter(
    (j) => jobToPositionStatus(j) === "Open",
  ).length;
  const c = candRes.rows[0];
  const totalCandidates = c?.total_candidates ?? 0;
  const hired = c?.hired ?? 0;
  const onboarded = c?.onboarded ?? 0;
  const missing = Math.max(0, headcount - hired);
  const percentage =
    headcount > 0 ? Math.round((hired / headcount) * 1000) / 10 : 0;

  return {
    kpis: {
      headcount,
      openPosition,
      totalCandidates,
      hired,
      onboarded,
    },
    completion: {
      hired,
      target: headcount,
      percentage,
      missing,
    },
  };
}

function emptyFilteredResult(
  kpis: DashboardOverviewResult["kpis"],
  completion: DashboardOverviewResult["completion"],
): DashboardOverviewResult {
  return {
    kpis,
    completion,
    pipeline: [
      { stage: "Tiếp nhận", stageType: "received", count: 0 },
      { stage: "Sàng lọc", stageType: "none", count: 0 },
      { stage: "Phỏng vấn", stageType: "schedule", count: 0 },
      { stage: "Offer", stageType: "offer", count: 0 },
      { stage: "Đã tuyển", stageType: "hired", count: 0 },
    ],
    pipelineSummary: {
      inProgress: 0,
      rejected: 0,
      hireRate: 0,
    },
    candidatesOverTime: [],
    candidatesByJobType: {
      fullTime: 0,
      internship: 0,
    },
    offerSummary: {
      acceptanceRate: 0,
      accepted: 0,
      declined: 0,
      pending: 0,
      totalSent: 0,
    },
    cvSources: [],
    matchBands: MATCH_BANDS_ORDER.map((band) => ({ band, count: 0 })),
    scoringCounts: { scoring: 0, failed: 0 },
    positionBreakDown: [],
  };
}

// Helper: builds WHERE clause for jobs filtered by RBAC and UI filters
function buildJobWhere(filter: DashboardFilter, viewer: DashboardViewer) {
  const conditions = ["j.deleted_at IS NULL", "j.flow_version = 2"];
  const values: unknown[] = [];

  if (!viewer.isHr) {
    values.push(viewer.userId);
    conditions.push(jobAclVisibleSql(values.length, "j.id"));
  }

  if (filter.positionIds.length > 0) {
    values.push(filter.positionIds);
    conditions.push(`j.id = ANY($${values.length}::uuid[])`);
  }

  if (filter.chapterIds.length > 0) {
    values.push(filter.chapterIds);
    conditions.push(
      `EXISTS (
         SELECT 1 FROM job_allowed_chapters jac
         WHERE jac.job_id = j.id
           AND jac.chapter_id = ANY($${values.length}::uuid[])
       )`,
    );
  }

  if (filter.recruiterIds.length > 0) {
    values.push(filter.recruiterIds);
    conditions.push(
      `EXISTS (
         SELECT 1 FROM job_allowed_profiles jap
         WHERE jap.job_id = j.id
           AND jap.profile_id = ANY($${values.length}::uuid[])
           AND jap.role = 'recruiter'
       )`,
    );
  }

  if (filter.jobType === "internship") {
    conditions.push(`j.employment_status ILIKE '%intern%'`);
  } else if (filter.jobType === "full_time") {
    conditions.push(
      `(j.employment_status IS NULL OR j.employment_status NOT ILIKE '%intern%')`,
    );
  }

  return { where: conditions.join(" AND "), values };
}

// Helper: builds shared WHERE clause for campaign_applied queries
function buildCaWhere(jobIds: string[], filter: DashboardFilter) {
  const { start, end } = filter.dateRange;
  const values: unknown[] = [jobIds, start, end];
  const conditions = [
    "ca.deleted_at IS NULL",
    "ca.job_id = ANY($1::uuid[])",
    "(ca.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date",
  ];

  if (filter.sources.length > 0) {
    values.push(filter.sources);
    conditions.push(`${SOURCE_LABEL_SQL} = ANY($${values.length}::text[])`);
  }

  return { where: conditions.join(" AND "), values };
}
