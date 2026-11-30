"use client";

import * as React from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Badge, Banner, Button, Checkbox, Dialog, Icon, Switch } from "./ext";
import type { Role } from "./data";
import {
  MOCK_CHAPTERS,
  MOCK_RECRUITERS,
  REPORT_SECTION_DEFS,
  computeReportPreviewData,
  formatDateDdMmYyyy,
  formatVnTimestamp,
  normalizeConfigKey,
  type OverviewFilters,
  type PrototypeScenario,
  type ReportPreviewData,
  type ReportSectionId,
} from "./overview-mock";

const DEFAULT_SECTIONS: ReportSectionId[] = REPORT_SECTION_DEFS.map((s) => s.id);

type PreviewState = {
  configKey: string;
  data: ReportPreviewData;
  pages: PreviewPage[];
};

type PreviewPage =
  | { kind: "summary"; pageNo: number }
  | { kind: "appendix"; pageNo: number; rows: ReportPreviewData["appendixRows"]; startIndex: number };

const APPENDIX_ROWS_PER_PAGE = 8;

function buildPreviewPages(
  data: ReportPreviewData,
  includeDetails: boolean,
): PreviewPage[] {
  const pages: PreviewPage[] = [{ kind: "summary", pageNo: 1 }];
  if (!includeDetails) return pages;
  const rows = data.appendixRows;
  if (rows.length === 0) {
    pages.push({ kind: "appendix", pageNo: 2, rows: [], startIndex: 0 });
    return pages;
  }
  for (let i = 0; i < rows.length; i += APPENDIX_ROWS_PER_PAGE) {
    pages.push({
      kind: "appendix",
      pageNo: pages.length + 1,
      rows: rows.slice(i, i + APPENDIX_ROWS_PER_PAGE),
      startIndex: i,
    });
  }
  return pages;
}

/** Strips non-WinAnsi characters safely for client-side StandardFonts PDF mock export. */
function pdfSafe(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ");
}

async function generateMockPdfBytes(
  data: ReportPreviewData,
  filters: OverviewFilters,
  sections: ReportSectionId[],
  includeDetails: boolean,
  exportedBy: string,
  scopeSummary: {
    chaptersLabel: string;
    positionsLabel: string;
    jobTypeLabel: string;
    sourcesLabel: string;
    recruitersLabel: string;
  },
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Recruitment report");
  pdf.setCreator("SmartHire (Prototype Mock)");

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const W = 842;
  const H = 595;
  const M = 36;
  const BOTTOM = 42;
  const WIDTH = W - M * 2;
  const LINE_H = 14;

  let page = pdf.addPage([W, H]);
  let y = H - M;

  const newPage = () => {
    page = pdf.addPage([W, H]);
    y = H - M;
  };
  const ensure = (h: number) => {
    if (y - h < BOTTOM) newPage();
  };
  const drawText = (
    txt: string,
    size = 9.5,
    font = regular,
    color = rgb(0.11, 0.16, 0.14),
    x = M,
  ) => {
    ensure(size + 5);
    page.drawText(pdfSafe(txt), { x, y: y - size, size, font, color });
    y -= size + 5;
  };
  const drawSectionHeading = (title: string) => {
    y -= 6;
    ensure(22);
    page.drawText(pdfSafe(title), {
      x: M,
      y: y - 11,
      size: 11,
      font: bold,
      color: rgb(0.03, 0.37, 0.2),
    });
    y -= 16;
    page.drawLine({
      start: { x: M, y },
      end: { x: M + WIDTH, y },
      thickness: 0.7,
      color: rgb(0.84, 0.87, 0.85),
    });
    y -= 8;
  };
  const drawTable = (
    headers: string[],
    widths: number[],
    rows: string[][],
  ) => {
    const rowH = 18;
    const drawHeader = () => {
      ensure(rowH + 4);
      page.drawRectangle({
        x: M,
        y: y - rowH,
        width: WIDTH,
        height: rowH,
        color: rgb(0.95, 0.97, 0.96),
      });
      let cx = M + 6;
      headers.forEach((h, i) => {
        page.drawText(pdfSafe(h), {
          x: cx,
          y: y - 13,
          size: 8.5,
          font: bold,
          color: rgb(0.24, 0.3, 0.27),
        });
        cx += widths[i];
      });
      y -= rowH;
    };

    drawHeader();
    for (const row of rows) {
      if (y - rowH < BOTTOM) {
        newPage();
        drawHeader();
      }
      page.drawLine({
        start: { x: M, y: y - rowH },
        end: { x: M + WIDTH, y: y - rowH },
        thickness: 0.4,
        color: rgb(0.9, 0.92, 0.91),
      });
      let cx = M + 6;
      row.forEach((cell, i) => {
        const maxChars = Math.max(8, Math.floor((widths[i] - 10) / 4.8));
        const clipped =
          cell.length > maxChars ? `${cell.slice(0, maxChars - 1)}...` : cell;
        page.drawText(pdfSafe(clipped), {
          x: cx,
          y: y - 13,
          size: 8.5,
          font: regular,
          color: rgb(0.12, 0.16, 0.14),
        });
        cx += widths[i];
      });
      y -= rowH;
    }
    y -= 6;
  };

  drawText("Recruitment report", 16, bold, rgb(0.08, 0.18, 0.13));
  drawText(
    `Date range (UTC+7): ${formatDateDdMmYyyy(filters.dateFrom)} - ${formatDateDdMmYyyy(filters.dateTo)}   |   Exported by: ${exportedBy}   |   Snapshot: ${formatVnTimestamp(data.overview.snapshotAt)}`,
    9,
    regular,
    rgb(0.35, 0.42, 0.38),
  );
  drawText(
    `Scope: Chapters [${scopeSummary.chaptersLabel}] · Job type [${scopeSummary.jobTypeLabel}] · Source [${scopeSummary.sourcesLabel}] · Recruiter [${scopeSummary.recruitersLabel}]`,
    8.5,
    regular,
    rgb(0.35, 0.42, 0.38),
  );
  drawText(
    `Positions (${data.overview.matchedPositionCount}): ${scopeSummary.positionsLabel}`,
    8.5,
    regular,
    rgb(0.35, 0.42, 0.38),
  );

  const has = (id: ReportSectionId) => sections.includes(id);

  if (has("recruitment_plan")) {
    drawSectionHeading("1. Recruitment plan and results");
    drawTable(
      ["Metric", "Value", "Notes"],
      [220, 140, WIDTH - 360],
      [
        ["Total CV", `${data.overview.kpis.totalCv} CV files`, "CV files received in date range"],
        ["Total Candidates", `${data.overview.kpis.totalCandidates} people`, "Unique candidates in date range"],
        ["Applications in progress", `${data.overview.kpis.applicationsInProgress} applications`, "Active applications at snapshot"],
        ...data.positionsByStatus.map((s) => [
          `Positions - ${s.status}`,
          String(s.count),
          "Positions matching position filters",
        ]),
      ],
    );
  }

  if (has("cv_sources")) {
    drawSectionHeading("2. CV sources");
    if (data.overview.cvSources.length === 0) {
      drawText("No data for the selected filters.", 9.5, regular, rgb(0.45, 0.5, 0.48));
    } else {
      drawTable(
        ["Source", "CV files", "Share"],
        [240, 140, WIDTH - 380],
        data.overview.cvSources.map((s) => [
          s.source,
          String(s.count),
          data.overview.kpis.totalCv
            ? `${Math.round((s.count / data.overview.kpis.totalCv) * 100)}%`
            : "N/A",
        ]),
      );
    }
  }

  if (has("pipeline")) {
    drawSectionHeading("3. Pipeline & Match bands");
    drawTable(
      ["Stage type", "Active applications", "Breakdown"],
      [180, 140, WIDTH - 320],
      data.overview.pipelineColumns.map((col) => {
        let note = "—";
        if (col.stageType === "none" && col.noneBreakdown?.length) {
          note = col.noneBreakdown.map((b) => `${b.stageName}: ${b.count}`).join(", ");
        } else if (col.stageType === "schedule") {
          note = `Completed interviews: ${col.completedInterviews ?? 0} sessions`;
        } else if (col.stageType === "offer") {
          note = data.offersSummary.insufficient
            ? "Insufficient data for historical offer status"
            : `Sent: ${col.offers?.sent ?? 0}, Accepted: ${col.offers?.accepted ?? 0}, Declined: ${col.offers?.declined ?? 0}`;
        } else if (col.stageType === "probation") {
          note = `In probation: ${col.probation?.inProgress ?? 0}, Passed: ${col.probation?.passed ?? 0}`;
        }
        return [col.label, String(col.count), note];
      }),
    );
    drawTable(
      ["AI Match band", "Applications"],
      [280, WIDTH - 280],
      data.overview.matchBands.map((b) => [b.label, String(b.count)]),
    );
  }

  if (has("recruitment_timing")) {
    drawSectionHeading("4. Recruitment timing");
    drawTable(
      ["Timing metric", "Value", "Sample size"],
      [260, 180, WIDTH - 440],
      [
        [
          "Average time per stage",
          data.timing.avgStageHours != null ? `${data.timing.avgStageHours} hours` : "Insufficient data",
          `${data.timing.stageSampleCount} transitions`,
        ],
        [
          "Average time open (closed positions)",
          data.timing.avgTimeOpenDays != null ? `${data.timing.avgTimeOpenDays} days` : "No data for the selected filters",
          `${data.timing.closedPositionSampleCount} closed positions`,
        ],
      ],
    );
  }

  if (has("offer")) {
    drawSectionHeading("5. Offer summary");
    if (data.offersSummary.insufficient) {
      drawText(
        "Insufficient data: missing offer send/response timestamps in selected records.",
        9.5,
        regular,
        rgb(0.65, 0.35, 0.05),
      );
    } else if (data.offersSummary.totalSent === 0) {
      drawText("No data for the selected filters.", 9.5, regular, rgb(0.45, 0.5, 0.48));
    } else {
      drawTable(
        ["Offer metric", "Count"],
        [320, WIDTH - 320],
        [
          ["Offers sent", String(data.offersSummary.totalSent ?? 0)],
          ["Accepted", String(data.offersSummary.accepted ?? 0)],
          ["Declined", String(data.offersSummary.declined ?? 0)],
          ["Awaiting response", String(data.offersSummary.pending ?? 0)],
        ],
      );
    }
  }

  if (includeDetails) {
    newPage();
    drawSectionHeading("Appendix: Application evidence (whitelisted fields)");
    if (data.appendixRows.length === 0) {
      drawText("No data for the selected filters.", 9.5, regular, rgb(0.45, 0.5, 0.48));
    } else {
      drawTable(
        ["Candidate", "Position", "Source", "Stage", "Match band", "Interview", "Offer", "Received"],
        [110, 155, 70, 100, 105, 70, 75, WIDTH - 685],
        data.appendixRows.map((r) => [
          r.candidateName,
          r.positionTitle,
          r.source,
          r.stage,
          r.matchBand,
          r.interviewResult || "—",
          r.offerStatus,
          r.receivedAt,
        ]),
      );
    }
  }

  // Footer note on last page
  ensure(LINE_H);
  page.drawText(
    "Generated by SmartHire Position Management (Frontend Mock Prototype)",
    { x: M, y: 20, size: 8, font: regular, color: rgb(0.5, 0.55, 0.52) },
  );

  return pdf.save();
}

export function ExportReportDialog({
  open,
  filters,
  user,
  scenario,
  onClose,
  onEditFilters,
  onReapplyFilters,
  onToast,
}: {
  open: boolean;
  filters: OverviewFilters;
  user: Role;
  scenario: PrototypeScenario;
  onClose: () => void;
  onEditFilters: () => void;
  onReapplyFilters: () => void;
  onToast?: (title: string, body?: string, icon?: string) => void;
}) {
  const [sections, setSections] = React.useState<ReportSectionId[]>(DEFAULT_SECTIONS);
  const [includeDetails, setIncludeDetails] = React.useState(false);
  const [preview, setPreview] = React.useState<PreviewState | null>(null);
  const [pageIndex, setPageIndex] = React.useState(0);
  const [staleNotice, setStaleNotice] = React.useState(false);
  const [previewBusy, setPreviewBusy] = React.useState(false);
  const [exportBusy, setExportBusy] = React.useState(false);
  const [previewErr, setPreviewErr] = React.useState<string | null>(null);
  const [exportErr, setExportErr] = React.useState<string | null>(null);
  const [permErr, setPermErr] = React.useState<string | null>(null);
  const [readyDataForDirectDownload, setReadyDataForDirectDownload] =
    React.useState<ReportPreviewData | null>(null);

  const currentConfigKey = React.useMemo(
    () => normalizeConfigKey(filters, sections, includeDetails),
    [filters, sections, includeDetails],
  );

  // Reset transient preview/errors when modal opens with a new applied filter snapshot
  React.useEffect(() => {
    if (!open) return;
    setPreview(null);
    setPageIndex(0);
    setStaleNotice(false);
    setPreviewErr(null);
    setExportErr(null);
    setPermErr(null);
    setReadyDataForDirectDownload(null);
  }, [open, filters]);

  // Clear preview immediately whenever Report sections or Include details change (A2)
  const updateSections = (next: ReportSectionId[]) => {
    if (preview) setStaleNotice(true);
    setPreview(null);
    setPreviewErr(null);
    setReadyDataForDirectDownload(null);
    setSections(next);
  };

  const updateIncludeDetails = (next: boolean) => {
    if (preview) setStaleNotice(true);
    setPreview(null);
    setPreviewErr(null);
    setReadyDataForDirectDownload(null);
    setIncludeDetails(next);
  };

  const toggleSection = (id: ReportSectionId) => {
    updateSections(
      sections.includes(id) ? sections.filter((s) => s !== id) : [...sections, id],
    );
  };

  const scopeData = React.useMemo(
    () => computeReportPreviewData(filters, user, scenario),
    [filters, user, scenario],
  );

  const scopeSummary = React.useMemo(() => {
    const chMap = new Map(MOCK_CHAPTERS.map((c) => [c.id, c.name]));
    const recMap = new Map(MOCK_RECRUITERS.map((r) => [r.id, r.name]));
    const chaptersLabel = filters.chapterIds.length
      ? filters.chapterIds.map((id) => chMap.get(id) ?? id).join(", ")
      : "All permitted chapters";
    const positionsLabel = filters.positionIds.length
      ? scopeData.overview.matchedPositions
          .map((p) => `#${p.code} ${p.title}`)
          .join(", ") || `${filters.positionIds.length} selected`
      : `All matched (${scopeData.overview.matchedPositionCount})`;
    const jobTypeLabel =
      filters.jobType === "all"
        ? "All types"
        : filters.jobType === "full_time"
          ? "Full-time"
          : "Internship";
    const sourcesLabel = filters.sources.length
      ? filters.sources.join(", ")
      : "All sources";
    const recruitersLabel = filters.recruiterIds.length
      ? filters.recruiterIds.map((id) => recMap.get(id) ?? id).join(", ")
      : "All recruiters";
    return {
      chaptersLabel,
      positionsLabel,
      jobTypeLabel,
      sourcesLabel,
      recruitersLabel,
    };
  }, [filters, scopeData.overview.matchedPositionCount, scopeData.overview.matchedPositions]);

  if (!open) return null;

  const noSections = sections.length === 0;
  const isPermBlocked = scenario === "permission_changed" || !!permErr;

  const handlePreview = () => {
    if (noSections || previewBusy || exportBusy) return;
    setPreviewErr(null);
    setExportErr(null);
    setPermErr(null);
    setStaleNotice(false);
    setPreviewBusy(true);

    window.setTimeout(() => {
      setPreviewBusy(false);
      if (scenario === "permission_changed") {
        setPermErr(
          "Your access to one or more positions in this scope changed. Re-apply filters within your permitted positions to continue.",
        );
        return;
      }
      const freshData = computeReportPreviewData(filters, user, scenario);
      if (scenario === "preview_error") {
        // Spec A5: Data loaded cleanly, only preview display failed -> allow direct PDF download!
        setReadyDataForDirectDownload(freshData);
        setPreviewErr(
          "Could not render the inline preview. The report data is ready, so you can retry Preview or download the PDF directly.",
        );
        return;
      }
      const pages = buildPreviewPages(freshData, includeDetails);
      setPreview({ configKey: currentConfigKey, data: freshData, pages });
      setPageIndex(0);
    }, 320);
  };

  const handleDownload = async () => {
    if (noSections || exportBusy || previewBusy) return;
    setExportErr(null);
    setPermErr(null);
    setExportBusy(true);

    await new Promise((r) => window.setTimeout(r, 380));

    if (scenario === "permission_changed") {
      setExportBusy(false);
      setPermErr(
        "Your access to one or more positions in this scope changed. Re-apply filters within your permitted positions before downloading.",
      );
      return;
    }

    if (scenario === "export_error") {
      setExportBusy(false);
      setExportErr(
        "Could not generate the PDF file. Your filter and section selections are preserved — please retry.",
      );
      return;
    }

    try {
      const dataToUse =
        preview && preview.configKey === currentConfigKey
          ? preview.data
          : readyDataForDirectDownload ??
            computeReportPreviewData(filters, user, scenario);

      const bytes = await generateMockPdfBytes(
        dataToUse,
        filters,
        sections,
        includeDetails,
        `${user.name} (${user.role})`,
        scopeSummary,
      );

      const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `recruitment-report-${filters.dateFrom}-to-${filters.dateTo}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      onToast?.(
        "Report ready",
        `Downloaded recruitment-report-${filters.dateFrom}-to-${filters.dateTo}.pdf`,
        "file-check",
      );
    } catch {
      setExportErr("Could not generate the PDF file in the browser. Please retry.");
    } finally {
      setExportBusy(false);
    }
  };

  const activePreview =
    preview && preview.configKey === currentConfigKey ? preview : null;
  const activePage = activePreview?.pages[pageIndex] ?? null;

  return (
    <Dialog
      title="Export report"
      description="Configure PDF sections and preview the exact numbers from your currently applied Overview filters."
      width={activePreview ? 1040 : 880}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <span className="shx-sp" />
          <Button
            variant="secondary"
            icon="eye"
            disabled={noSections || previewBusy || exportBusy}
            aria-busy={previewBusy}
            onClick={handlePreview}
          >
            {previewBusy ? "Preparing preview…" : "Preview"}
          </Button>
          <Button
            variant="primary"
            icon="download"
            disabled={noSections || exportBusy || previewBusy || isPermBlocked}
            aria-busy={exportBusy}
            onClick={() => void handleDownload()}
          >
            {exportBusy ? "Exporting…" : "Download PDF"}
          </Button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {permErr && (
          <Banner
            tone="warning"
            icon="shield"
            title="Scope needs updating"
            action={
              <Button
                size="sm"
                onClick={() => {
                  setPermErr(null);
                  onReapplyFilters();
                }}
              >
                Re-apply scope
              </Button>
            }
          >
            {permErr}
          </Banner>
        )}

        {exportErr && (
          <Banner
            tone="danger"
            icon="triangle-alert"
            title="Export failed"
            action={
              <Button size="sm" variant="secondary" onClick={() => void handleDownload()}>
                Retry
              </Button>
            }
          >
            {exportErr}
          </Banner>
        )}

        <div className="pmo-exp-grid">
          {/* Left column: Scope summary + Configuration */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="pmo-scope-box">
              <div className="shx-row">
                <b style={{ fontSize: 12, color: "var(--foreground)" }}>
                  Applied report scope
                </b>
                <span className="shx-sp" />
                <button
                  type="button"
                  className="jb-textlink"
                  style={{ fontSize: 12 }}
                  onClick={() => {
                    onClose();
                    onEditFilters();
                  }}
                >
                  Edit filters
                </button>
              </div>
              <dl className="jb-dl" style={{ gridTemplateColumns: "86px 1fr", gap: "4px 8px", fontSize: 12 }}>
                <dt>Date range</dt>
                <dd className="sh-num">
                  {formatDateDdMmYyyy(filters.dateFrom)} – {formatDateDdMmYyyy(filters.dateTo)} (UTC+7)
                </dd>
                <dt>Chapter</dt>
                <dd>{scopeSummary.chaptersLabel}</dd>
                <dt>Positions</dt>
                <dd>{scopeSummary.positionsLabel}</dd>
                <dt>Job type</dt>
                <dd>{scopeSummary.jobTypeLabel}</dd>
                <dt>Source</dt>
                <dd>{scopeSummary.sourcesLabel}</dd>
                <dt>Recruiter</dt>
                <dd>{scopeSummary.recruitersLabel}</dd>
              </dl>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="shx-row">
                <span className="jb-overline">Report sections</span>
                <span className="shx-sp" />
                <button
                  type="button"
                  className="jb-textlink"
                  style={{ fontSize: 12 }}
                  onClick={() =>
                    updateSections(
                      sections.length === DEFAULT_SECTIONS.length
                        ? []
                        : DEFAULT_SECTIONS,
                    )
                  }
                >
                  {sections.length === DEFAULT_SECTIONS.length
                    ? "Clear all"
                    : "Select all"}
                </button>
              </div>

              <div className="pmo-sec-list">
                {REPORT_SECTION_DEFS.map((sec) => {
                  const on = sections.includes(sec.id);
                  return (
                    <div
                      key={sec.id}
                      className={`pmo-sec-item${on ? " pmo-sec-item--on" : ""}`}
                    >
                      <Checkbox
                        checked={on}
                        onChange={() => toggleSection(sec.id)}
                        label={<span style={{ fontWeight: 600, fontSize: 13 }}>{sec.label}</span>}
                      />
                      <span className="shx-small" style={{ paddingLeft: 24 }}>
                        {sec.description}
                      </span>
                    </div>
                  );
                })}
              </div>

              {noSections && (
                <span className="sh-field__error" role="alert">
                  Select at least one report section
                </span>
              )}
            </div>

            <div
              style={{
                padding: "10px 12px",
                border: "1px solid var(--border)",
                borderRadius: 8,
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <Switch
                checked={includeDetails}
                onChange={updateIncludeDetails}
                label={<span style={{ fontWeight: 600, fontSize: 13 }}>Include details (Appendix)</span>}
              />
              <span className="shx-small" style={{ paddingLeft: 44 }}>
                Appends whitelisted candidate application records at the end of the PDF. Salary and private contact fields are omitted.
              </span>
            </div>
          </div>

          {/* Right column: Paginated PDF Preview */}
          <div className="pmo-preview-pane">
            <div className="pmo-preview-bar">
              <Icon name="file-text" size={14} />
              <b>PDF Preview</b>
              {activePreview && (
                <>
                  <Badge tone="brand">
                    Page {pageIndex + 1} / {activePreview.pages.length}
                  </Badge>
                  <span className="shx-sp" />
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="chevron-left"
                    disabled={pageIndex === 0}
                    onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
                  >
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    iconRight="chevron-right"
                    disabled={pageIndex >= activePreview.pages.length - 1}
                    onClick={() =>
                      setPageIndex((i) =>
                        Math.min(activePreview.pages.length - 1, i + 1),
                      )
                    }
                  >
                    Next
                  </Button>
                </>
              )}
            </div>

            <div className="pmo-preview-scroll">
              {previewBusy ? (
                <div className="pmo-sheet" aria-busy="true">
                  <span className="jb-skel" style={{ height: 22, width: "45%" }} />
                  <span className="jb-skel" style={{ height: 14, width: "80%" }} />
                  <span className="jb-skel" style={{ height: 120, width: "100%" }} />
                  <span className="jb-skel" style={{ height: 120, width: "100%" }} />
                </div>
              ) : previewErr ? (
                <div className="jb-empty" style={{ background: "#fff" }}>
                  <Icon name="triangle-alert" size={22} />
                  <b>Preview unavailable</b>
                  <span className="shx-small" style={{ textAlign: "center", maxWidth: 380 }}>
                    {previewErr}
                  </span>
                  <div className="shx-row">
                    <Button size="sm" variant="secondary" icon="rotate-ccw" onClick={handlePreview}>
                      Retry preview
                    </Button>
                    <Button size="sm" icon="download" onClick={() => void handleDownload()}>
                      Download PDF directly
                    </Button>
                  </div>
                </div>
              ) : !activePreview || !activePage ? (
                <div className="jb-empty" style={{ background: "#fff", minHeight: 340, justifyContent: "center" }}>
                  <Icon name="eye" size={22} />
                  <b>
                    {staleNotice
                      ? "Preview cleared after changing options"
                      : "Optional PDF preview"}
                  </b>
                  <span className="shx-small" style={{ textAlign: "center", maxWidth: 380 }}>
                    {staleNotice
                      ? "Your report sections or Appendix setting changed. Click Preview to inspect the updated layout, or Download PDF directly."
                      : "Click Preview to verify the paginated PDF layout, or click Download PDF to export immediately."}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="eye"
                    disabled={noSections || isPermBlocked}
                    onClick={handlePreview}
                  >
                    Generate preview
                  </Button>
                </div>
              ) : activePage.kind === "summary" ? (
                <div className="pmo-sheet">
                  <div className="shx-row" style={{ alignItems: "flex-start" }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                        Recruitment report
                      </h3>
                      <div className="shx-small">
                        Date range: {formatDateDdMmYyyy(filters.dateFrom)} – {formatDateDdMmYyyy(filters.dateTo)} (UTC+7)
                      </div>
                    </div>
                    <span className="shx-sp" />
                    <div className="shx-small" style={{ textAlign: "right" }}>
                      <div>Exported by: {user.name} ({user.role})</div>
                      <div>Snapshot: {formatVnTimestamp(activePreview.data.overview.snapshotAt)}</div>
                    </div>
                  </div>

                  <div style={{ fontSize: 11.5, color: "var(--fg-2)", background: "var(--surface-subtle)", padding: "8px 10px", borderRadius: 6 }}>
                    <b>Filters:</b> Chapter: {scopeSummary.chaptersLabel} · Positions ({activePreview.data.overview.matchedPositionCount}): {scopeSummary.positionsLabel} · Type: {scopeSummary.jobTypeLabel} · Source: {scopeSummary.sourcesLabel} · Recruiter: {scopeSummary.recruitersLabel}
                  </div>

                  {sections.includes("recruitment_plan") && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <h4>Recruitment plan and results</h4>
                      <table className="pmo-sheet-tbl">
                        <thead>
                          <tr>
                            <th>Metric</th>
                            <th style={{ width: 120 }}>Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>Total CV</td>
                            <td className="sh-num">{activePreview.data.overview.kpis.totalCv} CV files</td>
                          </tr>
                          <tr>
                            <td>Total Candidates</td>
                            <td className="sh-num">{activePreview.data.overview.kpis.totalCandidates} people</td>
                          </tr>
                          <tr>
                            <td>Applications in progress</td>
                            <td className="sh-num">{activePreview.data.overview.kpis.applicationsInProgress} applications</td>
                          </tr>
                          {activePreview.data.positionsByStatus.map((s) => (
                            <tr key={s.status}>
                              <td>Positions · {s.status}</td>
                              <td className="sh-num">{s.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {sections.includes("cv_sources") && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <h4>CV sources</h4>
                      {activePreview.data.overview.cvSources.length === 0 ? (
                        <span className="shx-small">No data for the selected filters.</span>
                      ) : (
                        <table className="pmo-sheet-tbl">
                          <thead>
                            <tr>
                              <th>Source</th>
                              <th style={{ width: 100 }}>CV files</th>
                              <th style={{ width: 80 }}>Share</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activePreview.data.overview.cvSources.map((s) => (
                              <tr key={s.source}>
                                <td>{s.source}</td>
                                <td className="sh-num">{s.count}</td>
                                <td className="sh-num">
                                  {activePreview.data.overview.kpis.totalCv
                                    ? `${Math.round((s.count / activePreview.data.overview.kpis.totalCv) * 100)}%`
                                    : "N/A"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}

                  {sections.includes("pipeline") && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <h4>Pipeline &amp; Match bands</h4>
                      <table className="pmo-sheet-tbl">
                        <thead>
                          <tr>
                            <th>Stage type</th>
                            <th style={{ width: 90 }}>Active</th>
                            <th>Stage / Interview / Offer / Probation detail</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activePreview.data.overview.pipelineColumns.map((col) => (
                            <tr key={col.stageType}>
                              <td>{col.label}</td>
                              <td className="sh-num">{col.count}</td>
                              <td>
                                {col.stageType === "none" &&
                                  (col.noneBreakdown?.length
                                    ? col.noneBreakdown.map((b) => `${b.stageName}: ${b.count}`).join(" · ")
                                    : "0")}
                                {col.stageType === "schedule" &&
                                  `Completed interviews: ${col.completedInterviews ?? 0} sessions`}
                                {col.stageType === "offer" &&
                                  (activePreview.data.offersSummary.insufficient
                                    ? "Insufficient data"
                                    : `Sent: ${col.offers?.sent ?? 0} · Accepted: ${col.offers?.accepted ?? 0} · Declined: ${col.offers?.declined ?? 0}`)}
                                {col.stageType === "probation" &&
                                  `In probation: ${col.probation?.inProgress ?? 0} · Passed: ${col.probation?.passed ?? 0}`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <table className="pmo-sheet-tbl">
                        <thead>
                          <tr>
                            <th>Match band</th>
                            <th style={{ width: 120 }}>Applications</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activePreview.data.overview.matchBands.map((b) => (
                            <tr key={b.band}>
                              <td>{b.label}</td>
                              <td className="sh-num">{b.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {sections.includes("recruitment_timing") && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <h4>Recruitment timing</h4>
                      <table className="pmo-sheet-tbl">
                        <thead>
                          <tr>
                            <th>Metric</th>
                            <th style={{ width: 140 }}>Value</th>
                            <th style={{ width: 140 }}>Sample</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>Average time per stage</td>
                            <td className="sh-num">
                              {activePreview.data.timing.avgStageHours != null
                                ? `${activePreview.data.timing.avgStageHours} hrs`
                                : "Insufficient data"}
                            </td>
                            <td className="sh-num">
                              {activePreview.data.timing.stageSampleCount} transitions
                            </td>
                          </tr>
                          <tr>
                            <td>Time open (closed positions)</td>
                            <td className="sh-num">
                              {activePreview.data.timing.avgTimeOpenDays != null
                                ? `${activePreview.data.timing.avgTimeOpenDays} days`
                                : "No data for the selected filters"}
                            </td>
                            <td className="sh-num">
                              {activePreview.data.timing.closedPositionSampleCount} positions
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                  {sections.includes("offer") && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <h4>Offer</h4>
                      {activePreview.data.offersSummary.insufficient ? (
                        <Badge tone="warning" icon="triangle-alert">
                          Insufficient data — offer send/response timestamps are incomplete
                        </Badge>
                      ) : activePreview.data.offersSummary.totalSent === 0 ? (
                        <span className="shx-small">No data for the selected filters.</span>
                      ) : (
                        <table className="pmo-sheet-tbl">
                          <thead>
                            <tr>
                              <th>Sent</th>
                              <th>Accepted</th>
                              <th>Declined</th>
                              <th>Awaiting response</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="sh-num">{activePreview.data.offersSummary.totalSent}</td>
                              <td className="sh-num">{activePreview.data.offersSummary.accepted}</td>
                              <td className="sh-num">{activePreview.data.offersSummary.declined}</td>
                              <td className="sh-num">{activePreview.data.offersSummary.pending}</td>
                            </tr>
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="pmo-sheet">
                  <div className="shx-row">
                    <h4 style={{ border: 0, padding: 0 }}>
                      Appendix: Application details (Page {activePage.pageNo})
                    </h4>
                    <span className="shx-sp" />
                    <span className="shx-small">Whitelisted columns only</span>
                  </div>
                  {activePage.rows.length === 0 ? (
                    <span className="shx-small">No data for the selected filters.</span>
                  ) : (
                    <table className="pmo-sheet-tbl">
                      <thead>
                        <tr>
                          <th>Candidate</th>
                          <th>Position</th>
                          <th>Source</th>
                          <th>Stage</th>
                          <th>Match band</th>
                          <th>Interview result</th>
                          <th>Offer</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activePage.rows.map((r, idx) => (
                          <tr key={activePage.startIndex + idx}>
                            <td>{r.candidateName}</td>
                            <td>{r.positionTitle}</td>
                            <td>{r.source}</td>
                            <td>{r.stage}</td>
                            <td>{r.matchBand}</td>
                            <td>{r.interviewResult || ""}</td>
                            <td>{r.offerStatus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
