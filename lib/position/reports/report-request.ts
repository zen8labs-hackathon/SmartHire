import { z } from "zod";
import {
  DashboardFilterSchema,
  DateRangeSchema,
} from "../dashboard-filter-schema";

export const REPORT_SECTIONS = [
  "recruitment_plan_and_results",
  "pipeline",
  "cv_sources",
  "recruitment_timing",
  "offer",
] as const;

export const AVAILABLE_REPORT_SECTIONS: readonly ReportSection[] = ["cv_sources"];
export type ReportSection = (typeof REPORT_SECTIONS)[number];

export const ReportRequestSchema = z.object({
  filter: DashboardFilterSchema.extend({
    dateRange: DateRangeSchema,
  }),
  sections: z
    .array(z.enum(REPORT_SECTIONS))
    .min(1, "Select at least one report section")
    .transform((selected) =>
      REPORT_SECTIONS.filter((section) => selected.includes(section)),
    ),
  includeDetails: z.boolean().default(false),
  expectedPositionIds: z.array(z.string().uuid()),
});

export const ReportExportRequestSchema = ReportRequestSchema.extend({
  previewId: z.string().uuid().optional(),
});

export type ReportRequest = z.infer<typeof ReportRequestSchema>;
