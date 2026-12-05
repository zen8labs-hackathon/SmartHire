import type { StaffProfileAccess } from "@/lib/admin/profile-access";
import type { JobStatus } from "@/lib/db/jobs";
import type { MatchBand } from "../list-position-candidates";
import type { PositionStatus } from "../list-with-enrichment";

export type DashboardViewer = Pick<
  StaffProfileAccess,
  "userId" | "isHr" | "role" | "headedChapterIds"
>;

export type CandidateTimePeriod = {
  granularity: "day" | "week" | "month";
  startDate: string;
  endDate: string;
  partial: boolean;
  candidates: number;
  hired: number;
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

  positionOptions: { id: string; title: string }[];
  positionStatusCounts: Record<PositionStatus, number>;

  pipeline: {
    stage: string;
    stageType: string;
    count: number;
    details: {
      label: string;
      count: number;
      unit?: "interviews" | "applications" | "offers";
      metric?: "totalInterviews" | "completedInterviews";
    }[];
  }[];

  pipelineSummary: {
    inProgress: number;
    unresolved: number;
    rejected: number;
    hireRate: number;
  };

  candidatesOverTime: CandidateTimePeriod[];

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
  start_date: string | null;
};
