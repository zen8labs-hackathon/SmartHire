import * as React from "react";
import {
  AVAILABLE_REPORT_SECTIONS,
  REPORT_SECTIONS,
  type ReportRequest,
  type ReportSection,
} from "@/lib/position/reports/report-request";
import { Banner, Button, Checkbox, Dialog } from "../ext";
import { useReportExport } from "./use-report-export";
import styles from "./export-report-dialog.module.css";

const sectionLabels: Record<ReportSection, string> = {
  recruitment_plan_and_results: "Recruitment plan and results",
  pipeline: "Pipeline",
  cv_sources: "CV sources",
  recruitment_timing: "Recruitment timing",
  offer: "Offer",
};

type ExportReportDialogProps = {
  scope: Pick<ReportRequest, "filter" | "expectedPositionIds">;
  filterLabels: { label: string; value: string }[];
  positions: { id: string; title: string }[];
  onClose: () => void;
  onEditFilters: (scopeChanged: boolean) => void;
};

export function ExportReportDialog({
  scope,
  filterLabels,
  positions,
  onClose,
  onEditFilters,
}: ExportReportDialogProps) {
  const [sections, setSections] = React.useState<ReportSection[]>([...AVAILABLE_REPORT_SECTIONS]);
  const [includeDetails, setIncludeDetails] = React.useState(false);
  const {
    preview, download, pending, failure, scopeChanged, canPrepare, clearResults, run,
  } = useReportExport({ ...scope, sections, includeDetails });

  function selectSection(section: ReportSection, checked: boolean) {
    setSections((previous) => checked
      ? [...previous, section]
      : previous.filter((value) => value !== section));
    clearResults();
  }

  function close() {
    if (scopeChanged) onEditFilters(true);
    else onClose();
  }

  return (
    <Dialog
      title="Export report"
      width={preview ? 940 : 640}
      onClose={close}
      footer={
        <div className={styles.actions}>
          <Button variant="secondary" onClick={close}>Close</Button>
          <Button
            variant="secondary"
            disabled={sections.length === 0 || !!pending || scopeChanged}
            onClick={() => void run("preview")}
          >
            {pending === "preview" ? "Preparing preview…" : "Preview"}
          </Button>
          {download ? (
            <Button icon="download" disabled={!canPrepare} onClick={() => void run("download")}>
              {pending === "download" ? "Downloading…" : "Download file"}
            </Button>
          ) : (
            <Button icon="download" disabled={!canPrepare} onClick={() => void run("prepare")}>
              {pending === "prepare" ? "Exporting…" : "Download PDF"}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.content} aria-busy={!!pending}>
        <section className={styles.scope}>
          <div className={styles.scopeHeading}>
            <h3>Scope</h3>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onEditFilters(scopeChanged)}
            >
              Edit filters
            </Button>
          </div>
          <dl className={styles.filters}>
            {filterLabels.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {positions.length > 0 ? (
            <details className={styles.positions} open={positions.length <= 3}>
              <summary>Positions ({positions.length})</summary>
              <ul>
                {positions.map(({ id, title }) => <li key={id}>{title}</li>)}
              </ul>
            </details>
          ) : (
            <p className={styles.note}>No positions match the selected filters.</p>
          )}
        </section>

        <fieldset className={styles.sections} disabled={!!pending || scopeChanged}>
          <legend>Report sections</legend>
          <div className={styles.options}>
            {REPORT_SECTIONS.map((section) => (
              <Checkbox
                key={section}
                label={sectionLabels[section]}
                checked={sections.includes(section)}
                disabled={!AVAILABLE_REPORT_SECTIONS.includes(section)}
                onChange={(event) => selectSection(section, event.target.checked)}
              />
            ))}
          </div>
          {AVAILABLE_REPORT_SECTIONS.length < REPORT_SECTIONS.length && (
            <p className={styles.note}>Only CV sources is currently available.</p>
          )}
          {sections.length === 0 && (
            <p className={styles.validation} role="status">Select at least one report section</p>
          )}
          <div className={styles.details}>
            <Checkbox
              label="Include details"
              checked={includeDetails}
              onChange={(event) => {
                setIncludeDetails(event.target.checked);
                clearResults();
              }}
            />
            <p className={styles.note}>Add individual CV records to the PDF appendix.</p>
          </div>
        </fieldset>

        {failure && (
          <Banner
            tone="danger"
            action={scopeChanged ? undefined : (
              <Button size="sm" variant="secondary" onClick={() => void run(failure.action)}>
                Retry
              </Button>
            )}
          >
            {failure.message}
          </Banner>
        )}
        {download && (
          <Banner tone="success" title="PDF is ready">
            {download.fileName}
          </Banner>
        )}
        {preview && (
          <section className={styles.preview}>
            <h3>PDF preview</h3>
            <object
              className={styles.viewer}
              data={preview.url}
              type="application/pdf"
              aria-label="Recruitment report preview"
            >
              <div className={styles.previewFallback}>
                <p>Could not display the PDF preview.</p>
                <a href={preview.url} target="_blank" rel="noreferrer">Open PDF in a new tab</a>
              </div>
            </object>
          </section>
        )}
      </div>
    </Dialog>
  );
}
