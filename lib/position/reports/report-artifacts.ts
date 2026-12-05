import { randomUUID } from "node:crypto";
import { z } from "zod";
import { downloadObject, uploadObject } from "@/lib/storage/s3";
import { ReportRequestSchema, type ReportRequest } from "./report-request";

export type ReportArtifactKind = "previews" | "exports";

const SavedReportSchema = z.object({
  request: ReportRequestSchema,
  jobIds: z.array(z.string().uuid()),
  fileName: z.string().regex(/^recruitment-report-[\dTZ-]+\.pdf$/),
  pdf: z.string(),
});

export type SavedReport = z.infer<typeof SavedReportSchema>;

function reportKey(ownerId: string, kind: ReportArtifactKind, id: string) {
  return `recruitment-reports/${ownerId}/${kind}/${id}.json`;
}

export async function saveReportArtifact(
  ownerId: string,
  kind: ReportArtifactKind,
  report: SavedReport,
) {
  const id = randomUUID();
  // Keep the metadata and PDF in one object so a partially saved report is never available.
  await uploadObject(
    reportKey(ownerId, kind, id),
    Buffer.from(JSON.stringify(report)),
    "application/json",
  );
  return id;
}

export async function getReportArtifact(
  ownerId: string,
  kind: ReportArtifactKind,
  id: string,
): Promise<SavedReport | null> {
  try {
    const item = await downloadObject(reportKey(ownerId, kind, id));
    return SavedReportSchema.parse(JSON.parse(item.toString("utf8")));
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "NoSuchKey" || error.name === "NotFound")
    ) {
      return null;
    }
    throw error;
  }
}

export function reportRequestKey(request: ReportRequest) {
  const { filter } = request;
  const sorted = (values: string[]) => [...new Set(values)].sort();

  return JSON.stringify([
    filter.dateRange.start,
    filter.dateRange.end,
    filter.jobType,
    sorted(filter.chapterIds),
    sorted(filter.positionIds),
    sorted(filter.recruiterIds),
    sorted(filter.sources),
    sorted(request.sections),
    request.includeDetails,
    sorted(request.expectedPositionIds),
  ]);
}
