import type { StaffProfileAccess } from "@/lib/admin/profile-access";
import type { JobStatus } from "@/lib/db/jobs";
import type { MatchBand } from "../list-position-candidates";
import type { PositionStatus } from "../list-with-enrichment";

export type DashboardViewer = Pick<
  StaffProfileAccess,
  "userId" | "isHr" | "role" | "headedChapterIds"
>;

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

  positionOptions: { id: string; title: string }[];

  pipeline: {
    stage: string;
    stageType: string;
    count: number;
    details: {
      label: string;
      count: number;
      unit?: "interviews" | "applications" | "offers";
    }[];
  }[];

  pipelineSummary: {
    inProgress: number;
    unresolved: number;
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

  totalCv: number;

  cvSources: {
    source: string | null;
    received: number;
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

export type JobSummaryRow = {
  id: string;
  position: string;
  status: JobStatus;
  update_note: string | null;
  employment_status: string | null;
  headcount: number | null;
};

export type FixedDashboardOverview = {
  kpis: Omit<DashboardOverviewResult["kpis"], "totalCandidates">;
  completion: DashboardOverviewResult["completion"];
  positionOptions: DashboardOverviewResult["positionOptions"];
};
