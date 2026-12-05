import * as React from "react";
import type { ReportRequest } from "@/lib/position/reports/report-request";
import {
  createReportPreview,
  fetchReportFile,
  prepareReportDownload,
  ReportRequestError,
  type DownloadableReport,
} from "./report-export-api";

type ReportAction = "preview" | "prepare" | "download";

const failureTitles: Record<ReportAction, string> = {
  preview: "Could not generate preview.",
  prepare: "Could not create PDF file.",
  download: "Could not download the PDF file.",
};

export function useReportExport(request: ReportRequest) {
  const [preview, setPreview] = React.useState<{ id: string; url: string }>();
  const [download, setDownload] = React.useState<DownloadableReport>();
  const [pending, setPending] = React.useState<ReportAction>();
  const [failure, setFailure] = React.useState<{
    action: ReportAction;
    message: string;
    code?: string;
  }>();
  const controller = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => controller.current?.abort(), []);

  const previewUrl = preview?.url;
  React.useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const scopeChanged = failure?.code === "REPORT_SCOPE_CHANGED" ||
    failure?.code === "REPORT_FORBIDDEN";
  const canPrepare = request.sections.length > 0 && !pending && !scopeChanged &&
    !(failure?.action === "preview" && failure.code === "REPORT_DATA_LOAD_FAILED");

  function clearResults() {
    setPreview(undefined);
    setDownload(undefined);
    setFailure(undefined);
  }

  async function run(action: ReportAction) {
    if (controller.current || request.sections.length === 0 || scopeChanged) return;
    const next = new AbortController();
    controller.current = next;
    const { signal } = next;
    setPending(action);
    setFailure(undefined);

    try {
      if (action === "preview") {
        setPreview(undefined);
        setDownload(undefined);
        const { previewId } = await createReportPreview(request, signal);
        const file = await fetchReportFile("previews", previewId, signal);
        if (!signal.aborted) setPreview({ id: previewId, url: URL.createObjectURL(file) });
      } else if (action === "prepare") {
        const file = await prepareReportDownload(request, signal, preview?.id);
        if (!signal.aborted) setDownload(file);
      } else if (download) {
        const pdf = await fetchReportFile("exports", download.exportId, signal);
        if (!signal.aborted) {
          const url = URL.createObjectURL(pdf);
          const link = document.createElement("a");
          link.href = url;
          link.download = download.fileName;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      const code = error instanceof ReportRequestError ? error.code : undefined;
      const message = error instanceof ReportRequestError ? error.message : failureTitles[action];
      // If a saved artifact disappeared, Retry prepares a fresh one.
      if (code === "REPORT_NOT_FOUND" || code === "REPORT_SCOPE_CHANGED" || code === "REPORT_FORBIDDEN") {
        setPreview(undefined);
        setDownload(undefined);
      }
      setFailure({
        action: code === "REPORT_NOT_FOUND" && action === "download" ? "prepare" : action,
        message,
        code,
      });
    } finally {
      controller.current = null;
      if (!signal.aborted) setPending(undefined);
    }
  }

  return { preview, download, pending, failure, scopeChanged, canPrepare, clearResults, run };
}
