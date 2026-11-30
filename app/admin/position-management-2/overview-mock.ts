/**
 * Client-only mock dataset and aggregation engine for the Position Management
 * Overview tab and Export Report dialog. Strictly frontend-only; no backend
 * queries or mutations.
 */

import type { BandKey } from "./ext";
import type { JobStatus, Role } from "./data";

export type StageTypeKey = "none" | "schedule" | "offer" | "probation";

export type ReportSectionId =
  | "recruitment_plan"
  | "cv_sources"
  | "pipeline"
  | "recruitment_timing"
  | "offer";

export type JobTypeFilter = "all" | "full_time" | "internship";

export type PrototypeScenario =
  | "normal"
  | "empty"
  | "insufficient_offer"
  | "permission_changed"
  | "preview_error"
  | "export_error";

export type OverviewFilters = {
  chapterIds: string[];
  positionIds: string[];
  jobType: JobTypeFilter;
  sources: string[];
  recruiterIds: string[];
  dateFrom: string;
  dateTo: string;
};

export type MockChapter = { id: string; name: string };
export type MockRecruiter = { id: string; name: string; title: string };

export type MockPosition = {
  id: string;
  code: number;
  title: string;
  chapterIds: string[];
  jobType: "full_time" | "internship";
  status: JobStatus;
  headcount: number;
  hired: number;
  recruiterIds: string[];
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD when closed
  grantedToRecruiter?: boolean;
};

export type MockCvUpload = {
  id: string;
  positionId: string;
  source: string;
  uploadedBy: string;
  receivedAt: string; // YYYY-MM-DD (UTC+7 business date)
};

export type MockApplication = {
  id: string;
  positionId: string;
  candidateId: string;
  candidateName: string;
  source: string;
  createdAt: string; // YYYY-MM-DD
  stopped: boolean;
  stageType: StageTypeKey;
  stageName: string;
  matchBand: BandKey;
  interviewResult: "Passed" | "Failed" | null;
  completedInterviews: number;
  offerStatus: "sent" | "accepted" | "declined" | null;
  offerSentAt: string | null;
  probationStatus: "in_progress" | "passed" | null;
  stageDurationHours: number | null;
};

export const MOCK_CHAPTERS: MockChapter[] = [
  { id: "ch-eng", name: "Engineering" },
  { id: "ch-prod", name: "Product & Design" },
  { id: "ch-qa", name: "QA & Data" },
  { id: "ch-plat", name: "Platform" },
];

export const MOCK_RECRUITERS: MockRecruiter[] = [
  { id: "rec-lan", name: "Lan Nguyen", title: "Senior Recruiter" },
  { id: "rec-minh", name: "Minh Tran", title: "Tech Recruiter" },
  { id: "rec-hoa", name: "Hoa Le", title: "Talent Partner" },
];

export const MOCK_SOURCES = [
  "LinkedIn",
  "TopCV",
  "Referral",
  "ITviec",
  "Facebook",
  "Career Site",
] as const;

export const REPORT_SECTION_DEFS: {
  id: ReportSectionId;
  label: string;
  description: string;
}[] = [
  {
    id: "recruitment_plan",
    label: "Recruitment plan and results",
    description: "Positions by status, Total CV, and Total Candidates.",
  },
  {
    id: "cv_sources",
    label: "CV sources",
    description: "CV intake volume broken down by source.",
  },
  {
    id: "pipeline",
    label: "Pipeline",
    description: "Applications by stage type, interviews, probation, and match bands.",
  },
  {
    id: "recruitment_timing",
    label: "Recruitment timing",
    description: "Average time per stage and time open for closed positions.",
  },
  {
    id: "offer",
    label: "Offer",
    description: "Offers sent and distribution by current offer status.",
  },
];

/** Local YYYY-MM-DD shifted by `offsetDays` from today (UTC+7 business date). */
export function isoDayOffset(offsetDays: number): string {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const vnDate = new Date(utcMs + 7 * 3_600_000);
  vnDate.setUTCDate(vnDate.getUTCDate() + offsetDays);
  const y = vnDate.getUTCFullYear();
  const m = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vnDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function defaultOverviewFilters(): OverviewFilters {
  return {
    chapterIds: [],
    positionIds: [],
    jobType: "all",
    sources: [],
    recruiterIds: [],
    dateFrom: isoDayOffset(-30),
    dateTo: isoDayOffset(0),
  };
}

export function formatDateDdMmYyyy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function formatVnTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function normalizeConfigKey(
  filters: OverviewFilters,
  sections: ReportSectionId[],
  includeDetails: boolean,
): string {
  return JSON.stringify({
    chapterIds: [...filters.chapterIds].sort(),
    positionIds: [...filters.positionIds].sort(),
    jobType: filters.jobType,
    sources: [...filters.sources].sort(),
    recruiterIds: [...filters.recruiterIds].sort(),
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    sections: [...sections].sort(),
    includeDetails,
  });
}

// Relative-date mock positions so the default 30-day window is always rich and realistic.
export function buildMockPositions(): MockPosition[] {
  return [
    {
      id: "pos-be-sr",
      code: 101,
      title: "Senior Backend Engineer",
      chapterIds: ["ch-eng", "ch-plat"], // Multi-chapter position to validate single-count rule
      jobType: "full_time",
      status: "Open",
      headcount: 3,
      hired: 1,
      recruiterIds: ["rec-lan", "rec-minh"],
      startDate: isoDayOffset(-45),
      endDate: null,
      grantedToRecruiter: true,
    },
    {
      id: "pos-fe-mid",
      code: 102,
      title: "Frontend Engineer (Next.js)",
      chapterIds: ["ch-eng"],
      jobType: "full_time",
      status: "Open",
      headcount: 2,
      hired: 0,
      recruiterIds: ["rec-lan"],
      startDate: isoDayOffset(-28),
      endDate: null,
      grantedToRecruiter: true,
    },
    {
      id: "pos-pd-lead",
      code: 103,
      title: "Product Designer",
      chapterIds: ["ch-prod"],
      jobType: "full_time",
      status: "Open",
      headcount: 1,
      hired: 0,
      recruiterIds: ["rec-hoa"],
      startDate: isoDayOffset(-22),
      endDate: null,
      grantedToRecruiter: false,
    },
    {
      id: "pos-qa-intern",
      code: 104,
      title: "QA Automation Intern",
      chapterIds: ["ch-qa"],
      jobType: "internship",
      status: "Open",
      headcount: 4,
      hired: 1,
      recruiterIds: ["rec-minh"],
      startDate: isoDayOffset(-18),
      endDate: null,
      grantedToRecruiter: true,
    },
    {
      id: "pos-de-sr",
      code: 105,
      title: "Data Engineer",
      chapterIds: ["ch-qa", "ch-plat"],
      jobType: "full_time",
      status: "On hold",
      headcount: 2,
      hired: 1,
      recruiterIds: ["rec-hoa"],
      startDate: isoDayOffset(-60),
      endDate: null,
      grantedToRecruiter: false,
    },
    {
      id: "pos-sre-closed",
      code: 106,
      title: "Site Reliability Engineer",
      chapterIds: ["ch-plat"],
      jobType: "full_time",
      status: "Closed",
      headcount: 1,
      hired: 1,
      recruiterIds: ["rec-lan"],
      startDate: isoDayOffset(-42),
      endDate: isoDayOffset(-6),
      grantedToRecruiter: true,
    },
    {
      id: "pos-pm-draft",
      code: 107,
      title: "Associate Product Manager",
      chapterIds: ["ch-prod"],
      jobType: "full_time",
      status: "Draft",
      headcount: 1,
      hired: 0,
      recruiterIds: [], // Unassigned recruiter (included in "All")
      startDate: isoDayOffset(-5),
      endDate: null,
      grantedToRecruiter: false,
    },
    {
      id: "pos-mob-intern",
      code: 108,
      title: "Mobile Developer Intern",
      chapterIds: ["ch-eng"],
      jobType: "internship",
      status: "Closed",
      headcount: 2,
      hired: 2,
      recruiterIds: ["rec-minh"],
      startDate: isoDayOffset(-38),
      endDate: isoDayOffset(-10),
      grantedToRecruiter: true,
    },
  ];
}

function buildMockCvUploads(): MockCvUpload[] {
  const rows: MockCvUpload[] = [
    // pos-be-sr
    { id: "cv-01", positionId: "pos-be-sr", source: "LinkedIn", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-26) },
    { id: "cv-02", positionId: "pos-be-sr", source: "LinkedIn", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-24) },
    { id: "cv-03", positionId: "pos-be-sr", source: "Referral", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-20) },
    { id: "cv-04", positionId: "pos-be-sr", source: "ITviec", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-16) },
    { id: "cv-05", positionId: "pos-be-sr", source: "ITviec", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-15) }, // re-upload / same file
    { id: "cv-06", positionId: "pos-be-sr", source: "TopCV", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-11) },
    { id: "cv-07", positionId: "pos-be-sr", source: "LinkedIn", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-8) },
    { id: "cv-08", positionId: "pos-be-sr", source: "Referral", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-3) },
    { id: "cv-09", positionId: "pos-be-sr", source: "LinkedIn", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-40) }, // outside 30d window
    // pos-fe-mid
    { id: "cv-10", positionId: "pos-fe-mid", source: "TopCV", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-25) },
    { id: "cv-11", positionId: "pos-fe-mid", source: "LinkedIn", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-19) },
    { id: "cv-12", positionId: "pos-fe-mid", source: "ITviec", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-14) },
    { id: "cv-13", positionId: "pos-fe-mid", source: "Career Site", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-9) },
    { id: "cv-14", positionId: "pos-fe-mid", source: "Facebook", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-4) },
    // pos-pd-lead
    { id: "cv-15", positionId: "pos-pd-lead", source: "LinkedIn", uploadedBy: "rec-hoa", receivedAt: isoDayOffset(-21) },
    { id: "cv-16", positionId: "pos-pd-lead", source: "Referral", uploadedBy: "rec-hoa", receivedAt: isoDayOffset(-13) },
    { id: "cv-17", positionId: "pos-pd-lead", source: "Career Site", uploadedBy: "rec-hoa", receivedAt: isoDayOffset(-7) },
    // pos-qa-intern
    { id: "cv-18", positionId: "pos-qa-intern", source: "Facebook", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-17) },
    { id: "cv-19", positionId: "pos-qa-intern", source: "TopCV", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-12) },
    { id: "cv-20", positionId: "pos-qa-intern", source: "TopCV", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-10) },
    { id: "cv-21", positionId: "pos-qa-intern", source: "Facebook", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-5) },
    { id: "cv-22", positionId: "pos-qa-intern", source: "Referral", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-2) },
    // pos-de-sr
    { id: "cv-23", positionId: "pos-de-sr", source: "LinkedIn", uploadedBy: "rec-hoa", receivedAt: isoDayOffset(-27) },
    { id: "cv-24", positionId: "pos-de-sr", source: "ITviec", uploadedBy: "rec-hoa", receivedAt: isoDayOffset(-18) },
    // pos-sre-closed
    { id: "cv-25", positionId: "pos-sre-closed", source: "LinkedIn", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-29) },
    { id: "cv-26", positionId: "pos-sre-closed", source: "Referral", uploadedBy: "rec-lan", receivedAt: isoDayOffset(-22) },
    // pos-mob-intern
    { id: "cv-27", positionId: "pos-mob-intern", source: "Facebook", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-23) },
    { id: "cv-28", positionId: "pos-mob-intern", source: "TopCV", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-16) },
    { id: "cv-29", positionId: "pos-mob-intern", source: "TopCV", uploadedBy: "rec-minh", receivedAt: isoDayOffset(-12) },
  ];
  return rows;
}

function buildMockApplications(): MockApplication[] {
  return [
    // Notice cand-01 applies to BOTH pos-be-sr and pos-fe-mid -> 1 unique candidate, 2 applications
    {
      id: "app-01",
      positionId: "pos-be-sr",
      candidateId: "cand-01",
      candidateName: "Nguyen Van An",
      source: "LinkedIn",
      createdAt: isoDayOffset(-26),
      stopped: false,
      stageType: "offer",
      stageName: "Offer",
      matchBand: "strong",
      interviewResult: "Passed",
      completedInterviews: 2,
      offerStatus: "sent",
      offerSentAt: isoDayOffset(-5),
      probationStatus: null,
      stageDurationHours: 44,
    },
    {
      id: "app-02",
      positionId: "pos-fe-mid",
      candidateId: "cand-01",
      candidateName: "Nguyen Van An",
      source: "LinkedIn",
      createdAt: isoDayOffset(-19),
      stopped: false,
      stageType: "schedule",
      stageName: "Technical Interview",
      matchBand: "good",
      interviewResult: null,
      completedInterviews: 1,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 36,
    },
    {
      id: "app-03",
      positionId: "pos-be-sr",
      candidateId: "cand-02",
      candidateName: "Tran Thi Binh",
      source: "Referral",
      createdAt: isoDayOffset(-20),
      stopped: false,
      stageType: "probation",
      stageName: "Probation",
      matchBand: "strong",
      interviewResult: "Passed",
      completedInterviews: 2,
      offerStatus: "accepted",
      offerSentAt: isoDayOffset(-11),
      probationStatus: "in_progress",
      stageDurationHours: 52,
    },
    {
      id: "app-04",
      positionId: "pos-be-sr",
      candidateId: "cand-03",
      candidateName: "Le Hoang Cuong",
      source: "ITviec",
      createdAt: isoDayOffset(-16),
      stopped: false,
      stageType: "schedule",
      stageName: "System Design",
      matchBand: "good",
      interviewResult: "Passed",
      completedInterviews: 1,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 48,
    },
    {
      id: "app-05",
      positionId: "pos-be-sr",
      candidateId: "cand-04",
      candidateName: "Pham Minh Dung",
      source: "TopCV",
      createdAt: isoDayOffset(-11),
      stopped: false,
      stageType: "none",
      stageName: "CV Screening",
      matchBand: "partial",
      interviewResult: null,
      completedInterviews: 0,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 24,
    },
    {
      id: "app-06",
      positionId: "pos-be-sr",
      candidateId: "cand-05",
      candidateName: "Vo Quoc Huy",
      source: "LinkedIn",
      createdAt: isoDayOffset(-8),
      stopped: true,
      stageType: "schedule",
      stageName: "Technical Interview",
      matchBand: "limited",
      interviewResult: "Failed",
      completedInterviews: 1,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 32,
    },
    {
      id: "app-07",
      positionId: "pos-be-sr",
      candidateId: "cand-06",
      candidateName: "Do Thanh Hai",
      source: "LinkedIn",
      createdAt: isoDayOffset(-35), // Prior to 30d window, still in progress today -> counts in Applications in progress
      stopped: false,
      stageType: "none",
      stageName: "HR Screening",
      matchBand: "review",
      interviewResult: null,
      completedInterviews: 0,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 18,
    },
    {
      id: "app-08",
      positionId: "pos-fe-mid",
      candidateId: "cand-07",
      candidateName: "Bui Ngoc Khanh",
      source: "TopCV",
      createdAt: isoDayOffset(-25),
      stopped: false,
      stageType: "none",
      stageName: "CV Screening",
      matchBand: "good",
      interviewResult: null,
      completedInterviews: 0,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 20,
    },
    {
      id: "app-09",
      positionId: "pos-fe-mid",
      candidateId: "cand-08",
      candidateName: "Dang Tuan Kiet",
      source: "ITviec",
      createdAt: isoDayOffset(-14),
      stopped: false,
      stageType: "schedule",
      stageName: "Technical Interview",
      matchBand: "strong",
      interviewResult: "Passed",
      completedInterviews: 2,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 40,
    },
    {
      id: "app-10",
      positionId: "pos-fe-mid",
      candidateId: "cand-09",
      candidateName: "Hoang Mai Linh",
      source: "Career Site",
      createdAt: isoDayOffset(-9),
      stopped: false,
      stageType: "none",
      stageName: "HR Screening",
      matchBand: "partial",
      interviewResult: null,
      completedInterviews: 0,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 15,
    },
    {
      id: "app-11",
      positionId: "pos-pd-lead",
      candidateId: "cand-10",
      candidateName: "Nguyen Thu Ha",
      source: "LinkedIn",
      createdAt: isoDayOffset(-21),
      stopped: false,
      stageType: "offer",
      stageName: "Offer",
      matchBand: "strong",
      interviewResult: "Passed",
      completedInterviews: 2,
      offerStatus: "declined",
      offerSentAt: isoDayOffset(-7),
      probationStatus: null,
      stageDurationHours: 58,
    },
    {
      id: "app-12",
      positionId: "pos-pd-lead",
      candidateId: "cand-11",
      candidateName: "Tran Duc Long",
      source: "Referral",
      createdAt: isoDayOffset(-13),
      stopped: false,
      stageType: "schedule",
      stageName: "Portfolio Review",
      matchBand: "good",
      interviewResult: null,
      completedInterviews: 1,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 30,
    },
    {
      id: "app-13",
      positionId: "pos-qa-intern",
      candidateId: "cand-12",
      candidateName: "Vu Minh Nhat",
      source: "Facebook",
      createdAt: isoDayOffset(-17),
      stopped: false,
      stageType: "probation",
      stageName: "Probation",
      matchBand: "good",
      interviewResult: "Passed",
      completedInterviews: 1,
      offerStatus: "accepted",
      offerSentAt: isoDayOffset(-9),
      probationStatus: "passed",
      stageDurationHours: 22,
    },
    {
      id: "app-14",
      positionId: "pos-qa-intern",
      candidateId: "cand-13",
      candidateName: "Ngo Bao Ngoc",
      source: "TopCV",
      createdAt: isoDayOffset(-12),
      stopped: false,
      stageType: "none",
      stageName: "CV Screening",
      matchBand: "partial",
      interviewResult: null,
      completedInterviews: 0,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 14,
    },
    {
      id: "app-15",
      positionId: "pos-qa-intern",
      candidateId: "cand-14",
      candidateName: "Truong Gia Phuc",
      source: "Referral",
      createdAt: isoDayOffset(-2),
      stopped: false,
      stageType: "none",
      stageName: "CV Screening",
      matchBand: "review",
      interviewResult: null,
      completedInterviews: 0,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: null,
    },
    {
      id: "app-16",
      positionId: "pos-de-sr",
      candidateId: "cand-15",
      candidateName: "Ly Hoang Quan",
      source: "LinkedIn",
      createdAt: isoDayOffset(-27),
      stopped: false,
      stageType: "schedule",
      stageName: "Technical Interview",
      matchBand: "good",
      interviewResult: "Passed",
      completedInterviews: 1,
      offerStatus: null,
      offerSentAt: null,
      probationStatus: null,
      stageDurationHours: 46,
    },
    {
      id: "app-17",
      positionId: "pos-sre-closed",
      candidateId: "cand-16",
      candidateName: "Mai Xuan Son",
      source: "Referral",
      createdAt: isoDayOffset(-22),
      stopped: true,
      stageType: "probation",
      stageName: "Probation",
      matchBand: "strong",
      interviewResult: "Passed",
      completedInterviews: 2,
      offerStatus: "accepted",
      offerSentAt: isoDayOffset(-14),
      probationStatus: "passed",
      stageDurationHours: 38,
    },
    {
      id: "app-18",
      positionId: "pos-mob-intern",
      candidateId: "cand-17",
      candidateName: "Hoang Phuong Thao",
      source: "TopCV",
      createdAt: isoDayOffset(-16),
      stopped: true,
      stageType: "probation",
      stageName: "Probation",
      matchBand: "strong",
      interviewResult: "Passed",
      completedInterviews: 1,
      offerStatus: "accepted",
      offerSentAt: isoDayOffset(-11),
      probationStatus: "passed",
      stageDurationHours: 26,
    },
  ];
}

export type PipelineColumnStat = {
  stageType: StageTypeKey;
  label: string;
  count: number;
  // Progressive-disclosure breakdown shown in hover tooltip
  noneBreakdown?: { stageName: string; count: number }[];
  completedInterviews?: number;
  offers?: { sent: number | null; accepted: number | null; declined: number | null };
  probation?: { inProgress: number; passed: number };
};

export type OverviewComputed = {
  snapshotAt: string;
  visiblePositionCount: number;
  matchedPositionCount: number;
  matchedPositions: MockPosition[];
  kpis: {
    totalCv: number;
    totalCandidates: number;
    applicationsInProgress: number;
  };
  cvSources: { source: string; count: number }[];
  pipelineColumns: PipelineColumnStat[];
  matchBands: { band: BandKey; label: string; count: number }[];
  insufficientOfferData: boolean;
};

export type ReportPreviewData = {
  overview: OverviewComputed;
  positionsByStatus: { status: JobStatus; count: number }[];
  timing: {
    avgStageHours: number | null;
    stageSampleCount: number;
    avgTimeOpenDays: number | null;
    closedPositionSampleCount: number;
  };
  offersSummary: {
    totalSent: number | null;
    accepted: number | null;
    declined: number | null;
    pending: number | null;
    insufficient: boolean;
  };
  appendixRows: {
    candidateName: string;
    positionTitle: string;
    chapter: string;
    source: string;
    stage: string;
    matchBand: string;
    interviewResult: string;
    offerStatus: string;
    receivedAt: string;
  }[];
};

const MATCH_BAND_LABELS: Record<BandKey, string> = {
  strong: "Strong match",
  good: "Good match",
  partial: "Partial",
  limited: "Limited",
  review: "Needs manual review",
};

/** Positions the current viewer has P-01 access to. */
export function getVisiblePositionsForRole(user: Role): MockPosition[] {
  const all = buildMockPositions();
  if (user.key === "hr" || user.allJobs) return all;
  if (user.key === "ch") {
    const ch = MOCK_CHAPTERS.find(
      (c) => c.name.toLowerCase() === (user.chapter ?? "").toLowerCase(),
    );
    if (!ch) return all.filter((p) => p.chapterIds.includes("ch-eng"));
    return all.filter((p) => p.chapterIds.includes(ch.id));
  }
  if (user.key === "rc") {
    return all.filter((p) => p.grantedToRecruiter);
  }
  return []; // Interviewer / Mentor: out of scope for Overview & Export
}

export function getCascadingPositionOptions(
  visiblePositions: MockPosition[],
  draft: Pick<OverviewFilters, "chapterIds" | "jobType" | "recruiterIds">,
): MockPosition[] {
  return visiblePositions.filter((p) => {
    if (
      draft.chapterIds.length > 0 &&
      !p.chapterIds.some((c) => draft.chapterIds.includes(c))
    ) {
      return false;
    }
    if (draft.jobType !== "all" && p.jobType !== draft.jobType) {
      return false;
    }
    if (
      draft.recruiterIds.length > 0 &&
      !p.recruiterIds.some((r) => draft.recruiterIds.includes(r))
    ) {
      return false;
    }
    return true;
  });
}

export function computeOverviewData(
  filters: OverviewFilters,
  user: Role,
  scenario: PrototypeScenario = "normal",
): OverviewComputed {
  const snapshotAt = new Date().toISOString();
  const visible = getVisiblePositionsForRole(user);

  if (scenario === "empty") {
    return {
      snapshotAt,
      visiblePositionCount: visible.length,
      matchedPositionCount: 0,
      matchedPositions: [],
      kpis: { totalCv: 0, totalCandidates: 0, applicationsInProgress: 0 },
      cvSources: [],
      pipelineColumns: [
        { stageType: "none", label: "None", count: 0, noneBreakdown: [] },
        { stageType: "schedule", label: "Allow schedule", count: 0, completedInterviews: 0 },
        { stageType: "offer", label: "Offer", count: 0, offers: { sent: 0, accepted: 0, declined: 0 } },
        { stageType: "probation", label: "Probation", count: 0, probation: { inProgress: 0, passed: 0 } },
      ],
      matchBands: (Object.keys(MATCH_BAND_LABELS) as BandKey[]).map((b) => ({
        band: b,
        label: MATCH_BAND_LABELS[b],
        count: 0,
      })),
      insufficientOfferData: false,
    };
  }

  // P-02: Filter positions; multi-chapter / multi-recruiter matches are counted ONCE.
  const matchedPositions = getCascadingPositionOptions(visible, filters).filter(
    (p) =>
      filters.positionIds.length === 0 || filters.positionIds.includes(p.id),
  );
  const matchedPosIds = new Set(matchedPositions.map((p) => p.id));

  const inRange = (d: string) =>
    (!filters.dateFrom || d >= filters.dateFrom) &&
    (!filters.dateTo || d <= filters.dateTo);

  // CV intake: when recruiter filter is active, only count CVs uploaded by those recruiters.
  const allUploads = buildMockCvUploads().filter((u) => {
    if (!matchedPosIds.has(u.positionId)) return false;
    if (!inRange(u.receivedAt)) return false;
    if (filters.sources.length > 0 && !filters.sources.includes(u.source)) {
      return false;
    }
    if (
      filters.recruiterIds.length > 0 &&
      !filters.recruiterIds.includes(u.uploadedBy)
    ) {
      return false;
    }
    return true;
  });

  const cvSourceMap = new Map<string, number>();
  for (const u of allUploads) {
    cvSourceMap.set(u.source, (cvSourceMap.get(u.source) ?? 0) + 1);
  }
  const cvSources = [...cvSourceMap.entries()]
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  const posApps = buildMockApplications().filter((a) => {
    if (!matchedPosIds.has(a.positionId)) return false;
    if (filters.sources.length > 0 && !filters.sources.includes(a.source)) {
      return false;
    }
    return true;
  });

  const appsInRange = posApps.filter((a) => inRange(a.createdAt));
  const uniqueCandidates = new Set(appsInRange.map((a) => a.candidateId));
  const activeApps = posApps.filter((a) => !a.stopped);

  // 4 Pipeline columns (sum of active applications across the 4 stage types)
  const noneApps = activeApps.filter((a) => a.stageType === "none");
  const noneStageCounts = new Map<string, number>();
  for (const a of noneApps) {
    noneStageCounts.set(a.stageName, (noneStageCounts.get(a.stageName) ?? 0) + 1);
  }
  const scheduleApps = activeApps.filter((a) => a.stageType === "schedule");
  const offerApps = activeApps.filter((a) => a.stageType === "offer");
  const probationApps = activeApps.filter((a) => a.stageType === "probation");

  const completedInterviews = posApps
    .filter((a) => inRange(a.createdAt))
    .reduce((sum, a) => sum + a.completedInterviews, 0);

  const insufficientOffer = scenario === "insufficient_offer";
  const offersInPeriod = posApps.filter(
    (a) => a.offerSentAt && inRange(a.offerSentAt),
  );
  const offerSent = insufficientOffer ? null : offersInPeriod.length;
  const offerAccepted = insufficientOffer
    ? null
    : offersInPeriod.filter((a) => a.offerStatus === "accepted").length;
  const offerDeclined = insufficientOffer
    ? null
    : offersInPeriod.filter((a) => a.offerStatus === "declined").length;

  const probInProgress = probationApps.filter(
    (a) => a.probationStatus === "in_progress",
  ).length;
  const probPassed = posApps.filter(
    (a) => a.probationStatus === "passed" && inRange(a.createdAt),
  ).length;

  const pipelineColumns: PipelineColumnStat[] = [
    {
      stageType: "none",
      label: "None",
      count: noneApps.length,
      noneBreakdown: [...noneStageCounts.entries()].map(([stageName, count]) => ({
        stageName,
        count,
      })),
    },
    {
      stageType: "schedule",
      label: "Allow schedule",
      count: scheduleApps.length,
      completedInterviews,
    },
    {
      stageType: "offer",
      label: "Offer",
      count: offerApps.length,
      offers: {
        sent: offerSent,
        accepted: offerAccepted,
        declined: offerDeclined,
      },
    },
    {
      stageType: "probation",
      label: "Probation",
      count: probationApps.length,
      probation: { inProgress: probInProgress, passed: probPassed },
    },
  ];

  const matchBands = (Object.keys(MATCH_BAND_LABELS) as BandKey[]).map((band) => ({
    band,
    label: MATCH_BAND_LABELS[band],
    count: appsInRange.filter((a) => a.matchBand === band).length,
  }));

  return {
    snapshotAt,
    visiblePositionCount: visible.length,
    matchedPositionCount: matchedPositions.length,
    matchedPositions,
    kpis: {
      totalCv: allUploads.length,
      totalCandidates: uniqueCandidates.size,
      applicationsInProgress: activeApps.length,
    },
    cvSources,
    pipelineColumns,
    matchBands,
    insufficientOfferData: insufficientOffer,
  };
}

export function computeReportPreviewData(
  filters: OverviewFilters,
  user: Role,
  scenario: PrototypeScenario = "normal",
): ReportPreviewData {
  const overview = computeOverviewData(filters, user, scenario);
  const statuses: JobStatus[] = ["Open", "Draft", "On hold", "Closed"];
  const positionsByStatus = statuses.map((status) => ({
    status,
    count: overview.matchedPositions.filter((p) => p.status === status).length,
  }));

  const posById = new Map(overview.matchedPositions.map((p) => [p.id, p]));
  const chById = new Map(MOCK_CHAPTERS.map((c) => [c.id, c.name]));

  const inRange = (d: string) =>
    (!filters.dateFrom || d >= filters.dateFrom) &&
    (!filters.dateTo || d <= filters.dateTo);

  const apps = buildMockApplications().filter(
    (a) =>
      posById.has(a.positionId) &&
      inRange(a.createdAt) &&
      (filters.sources.length === 0 || filters.sources.includes(a.source)),
  );

  const stageDurations = apps
    .map((a) => a.stageDurationHours)
    .filter((h): h is number => h != null);
  const avgStageHours = stageDurations.length
    ? Math.round(
        (stageDurations.reduce((s, h) => s + h, 0) / stageDurations.length) * 10,
      ) / 10
    : null;

  const closedWithEnd = overview.matchedPositions.filter(
    (p) => p.status === "Closed" && p.endDate && inRange(p.endDate),
  );
  const openDays = closedWithEnd.map((p) => {
    const start = Date.parse(p.startDate);
    const end = Date.parse(p.endDate!);
    return Math.max(0, Math.round((end - start) / 86_400_000));
  });
  const avgTimeOpenDays = openDays.length
    ? Math.round((openDays.reduce((s, d) => s + d, 0) / openDays.length) * 10) /
      10
    : null;

  const offerCol = overview.pipelineColumns.find((c) => c.stageType === "offer");
  const sent = offerCol?.offers?.sent ?? null;
  const accepted = offerCol?.offers?.accepted ?? null;
  const declined = offerCol?.offers?.declined ?? null;
  const pending =
    sent != null && accepted != null && declined != null
      ? Math.max(0, sent - accepted - declined)
      : null;

  // Whitelisted appendix columns only (never salary, email, phone, or private notes)
  const appendixRows = apps.map((a) => {
    const pos = posById.get(a.positionId)!;
    const chapterNames = pos.chapterIds
      .map((cid) => chById.get(cid) ?? cid)
      .join(", ");
    return {
      candidateName: a.candidateName,
      positionTitle: `#${pos.code} ${pos.title}`,
      chapter: chapterNames || "—",
      source: a.source,
      stage: a.stageName,
      matchBand: MATCH_BAND_LABELS[a.matchBand],
      interviewResult: a.interviewResult ?? "",
      offerStatus: a.offerStatus
        ? a.offerStatus.charAt(0).toUpperCase() + a.offerStatus.slice(1)
        : "—",
      receivedAt: formatDateDdMmYyyy(a.createdAt),
    };
  });

  return {
    overview,
    positionsByStatus,
    timing: {
      avgStageHours,
      stageSampleCount: stageDurations.length,
      avgTimeOpenDays,
      closedPositionSampleCount: closedWithEnd.length,
    },
    offersSummary: {
      totalSent: sent,
      accepted,
      declined,
      pending,
      insufficient: overview.insufficientOfferData,
    },
    appendixRows,
  };
}
