import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { tryEmbedNotoSans } from "@/lib/evaluation/noto-fonts-for-pdf";
import type { RecruitmentReport } from "./get-recruitment-report";

export async function renderRecruitmentReportPdf(
  report: RecruitmentReport,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const fonts = await tryEmbedNotoSans(pdf);

  if (!fonts) {
    throw new Error("Could not load Vietnamese fonts.");
  }

  const { regular, bold } = fonts;
  pdf.setTitle("Recruitment report");
  pdf.setCreator("SmartHire");

  const W = 842;
  const H = 595;
  const M = 36;
  const BOTTOM = 42;
  const WIDTH = W - M * 2;
  const FONT_SIZE = 9;
  const LINE_HEIGHT = 13;
  const HEADER_HEIGHT = 25;

  let page = pdf.addPage([W, H]);
  let y = H - M;

  const newPage = () => {
    page = pdf.addPage([W, H]);
    y = H - M;
  };

  const ensure = (height: number) => {
    if (y - height < BOTTOM) newPage();
  };

  const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const formatDate = (value: string) => dateFormatter.format(new Date(value));

  const wrap = (
    value: string,
    font: PDFFont,
    size: number,
    maxWidth: number,
  ): string[] => {
    const text = value
      .normalize("NFC")
      .replace(/\r\n?/g, "\n")
      .replace(/\t/g, " ")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");

    const lines: string[] = [];

    for (const paragraph of text.split("\n")) {
      let line = "";

      for (const char of paragraph) {
        const next = line + char;

        if (line && font.widthOfTextAtSize(next, size) > maxWidth) {
          const space = line.lastIndexOf(" ");

          if (space > 0) {
            lines.push(line.slice(0, space));
            line = line.slice(space + 1) + char;
          } else {
            lines.push(line);
            line = char === " " ? "" : char;
          }
        } else {
          line = next;
        }
      }

      lines.push(line.trimEnd());
    }

    return lines.length ? lines : [""];
  };

  const text = (value: string, size = 10, font: PDFFont = regular) => {
    const lineHeight = size + 5;

    for (const line of wrap(value, font, size, WIDTH)) {
      ensure(lineHeight);

      page.drawText(line, {
        x: M,
        y: y - size,
        size,
        font,
        color: rgb(0.12, 0.18, 0.15),
      });

      y -= lineHeight;
    }
  };

  const section = (title: string) => {
    ensure(60);
    text(title, 14, bold);
    y -= 8;
  };

  const table = (headers: string[], widths: number[], rows: string[][]) => {
    if (rows.length === 0) {
      text("Không có dữ liệu.");
      return;
    }

    const drawHeader = () => {
      ensure(HEADER_HEIGHT + LINE_HEIGHT + 12);

      page.drawRectangle({
        x: M,
        y: y - HEADER_HEIGHT,
        width: WIDTH,
        height: HEADER_HEIGHT,
        color: rgb(0.89, 0.94, 0.91),
      });

      let x = M;

      headers.forEach((label, index) => {
        page.drawText(label, {
          x: x + 6,
          y: y - 16,
          size: FONT_SIZE,
          font: bold,
          color: rgb(0.08, 0.25, 0.16),
        });

        x += widths[index];
      });

      y -= HEADER_HEIGHT;
    };

    drawHeader();

    rows.forEach((row, rowIndex) => {
      const cells = widths.map((width, index) =>
        wrap(row[index] ?? "—", regular, FONT_SIZE, width - 12),
      );

      const totalLines = Math.max(...cells.map((cell) => cell.length));

      let offset = 0;

      while (offset < totalLines) {
        const remainingHeight = (totalLines - offset) * LINE_HEIGHT + 12;

        const fullPageRowHeight = H - M - BOTTOM - HEADER_HEIGHT;

        // Giữ nguyên hàng nếu nó có thể nằm trọn trên một trang.
        if (
          remainingHeight > y - BOTTOM &&
          remainingHeight <= fullPageRowHeight
        ) {
          newPage();
          drawHeader();
        }

        if (y - BOTTOM < LINE_HEIGHT + 12) {
          newPage();
          drawHeader();
        }

        const capacity = Math.floor((y - BOTTOM - 12) / LINE_HEIGHT);

        const lineCount = Math.min(totalLines - offset, capacity);

        const rowHeight = lineCount * LINE_HEIGHT + 12;

        if (rowIndex % 2 === 0) {
          page.drawRectangle({
            x: M,
            y: y - rowHeight,
            width: WIDTH,
            height: rowHeight,
            color: rgb(0.97, 0.98, 0.97),
          });
        }

        let x = M;

        cells.forEach((lines, index) => {
          lines.slice(offset, offset + lineCount).forEach((line, lineIndex) => {
            page.drawText(line, {
              x: x + 6,
              y: y - 15 - lineIndex * LINE_HEIGHT,
              size: FONT_SIZE,
              font: regular,
              color: rgb(0.15, 0.18, 0.16),
            });
          });

          x += widths[index];
        });

        y -= rowHeight;

        page.drawLine({
          start: { x: M, y },
          end: { x: W - M, y },
          thickness: 0.4,
          color: rgb(0.82, 0.86, 0.83),
        });

        offset += lineCount;

        if (offset < totalLines) {
          newPage();
          drawHeader();
        }
      }
    });

    y -= 12;
  };
  text("Recruitment report", 19, bold);
  section("Report information");

  const { filter } = report;
  const list = (values: string[]) =>
    values.length > 0 ? values.join(", ") : "All";

  const jobTypeLabels = {
    all: "All",
    full_time: "Full-time",
    internship: "Internship",
  };

  text(`Date range: ${filter.dateRange.start} to ${filter.dateRange.end}`);
  text(`Chapter: ${list(filter.chapterIds)}`);
  text(`Position filter: ${list(filter.positionIds)}`);
  text(`Job type: ${jobTypeLabels[filter.jobType]}`);
  text(`Source: ${list(filter.sources)}`);
  text(`Recruiter: ${list(filter.recruiterIds)}`);
  text(`Exported by: ${report.exportedBy}`);
  text(`Generated at: ${formatDate(report.generatedAt)} (UTC+7)`);

  text("Positions:", 10, bold);
  if (report.positions.length === 0) {
    text("No positions match the selected filters");
  }

  for (const position of report.positions) {
    text(`${position.title} (${position.id})`);
  }

  for (const reportSection of report.sections) {
    section("CV sources");

    if (reportSection.state === "no_data") {
      text("No data for the selected filters");
      continue;
    }

    table(
      ["Source", "Total CV"],
      [WIDTH - 106, 106],
      reportSection.rows.map(({ source, received }) => [
        source ?? "—",
        received.toLocaleString("en-US"),
      ]),
    );
  }

  const cvDetails = report.sections.flatMap(({ details }) => details ?? []);
  if (cvDetails.length > 0) {
    newPage();
    section("Appendix");
    section("CV sources");
    table(
      ["CV upload ID", "Position", "Received date", "Source"],
      [108, WIDTH - 368, 134, 126],
      cvDetails.map(({ uploadId, position, receivedAt, source }) => [
        uploadId,
        position,
        formatDate(receivedAt.toISOString()),
        source ?? "—",
      ]),
    );
  }

  return pdf.save();
}
