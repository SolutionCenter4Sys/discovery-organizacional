import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import {
  FMT_BRL,
  FMT_DECIMAL_2,
  FMT_INTEGER,
  FMT_PERCENT,
  PIPELINE_LABELS,
  autoWidth,
} from "./formatting";
import {
  applyZebra,
  styleDataRows,
  styleHeaderRow,
  styleTotalRow,
} from "./sheet-utils";
import { applyColorScale, colRange } from "./conditional";
import { COLORS, STYLE_SECTION } from "./styles";

const STAGES: (keyof typeof PIPELINE_LABELS)[] = [
  "identified",
  "assessed",
  "prioritized",
  "approved",
  "in_development",
  "automated",
];

const SUMMARY_HEADERS = [
  "Estágio",
  "Nº Processos",
  "FTE Anual",
  "ROI Anual",
  "% do total",
];

const DETAIL_HEADERS = [
  "Estágio",
  "Processo",
  "Área",
  "PA",
  "FTE Anual",
  "ROI Anual",
];

export function buildPipelineSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("4. Pipeline", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });

  styleHeaderRow(ws, SUMMARY_HEADERS);

  const total = payload.processes.length || 1;
  const totalsByStage = STAGES.map((stage) => {
    const list = payload.processes.filter((p) => p.pipeline_stage === stage);
    let fte = 0;
    let roi = 0;
    for (const p of list) {
      fte += Number(p.scores?.fte_annual) || 0;
      roi += Number(p.scores?.roi_annual) || 0;
    }
    return { stage, list, fte, roi };
  });

  let totalCount = 0;
  let totalFte = 0;
  let totalRoi = 0;
  for (const t of totalsByStage) {
    const row = ws.addRow([
      PIPELINE_LABELS[t.stage],
      t.list.length,
      t.fte,
      t.roi,
      t.list.length / total,
    ]);
    row.getCell(2).numFmt = FMT_INTEGER;
    row.getCell(3).numFmt = FMT_DECIMAL_2;
    row.getCell(4).numFmt = FMT_BRL;
    row.getCell(5).numFmt = FMT_PERCENT;
    totalCount += t.list.length;
    totalFte += t.fte;
    totalRoi += t.roi;
  }

  const lastSummaryRow = STAGES.length + 1;
  styleDataRows(ws, 2, lastSummaryRow, SUMMARY_HEADERS.length);
  applyZebra(ws, 2, lastSummaryRow, SUMMARY_HEADERS.length);
  applyColorScale(ws, colRange("C", 2, lastSummaryRow));
  applyColorScale(ws, colRange("D", 2, lastSummaryRow));

  const totalRow = ws.addRow([
    "TOTAL",
    totalCount,
    totalFte,
    totalRoi,
    1,
  ]);
  totalRow.getCell(2).numFmt = FMT_INTEGER;
  totalRow.getCell(3).numFmt = FMT_DECIMAL_2;
  totalRow.getCell(4).numFmt = FMT_BRL;
  totalRow.getCell(5).numFmt = FMT_PERCENT;
  styleTotalRow(totalRow, SUMMARY_HEADERS.length);

  // Espaço + sub-section
  ws.addRow([]);
  const sectionRow = ws.addRow(["Detalhamento por estágio"]);
  for (let c = 1; c <= DETAIL_HEADERS.length; c++) {
    const cell = sectionRow.getCell(c);
    cell.style = { ...STYLE_SECTION };
  }
  ws.mergeCells(`A${sectionRow.number}:F${sectionRow.number}`);

  const detailHeaderRow = ws.addRow(DETAIL_HEADERS);
  detailHeaderRow.eachCell((cell, colNumber) => {
    if (colNumber > DETAIL_HEADERS.length) return;
    cell.style = {
      font: {
        name: "Calibri",
        size: 12,
        bold: true,
        color: { argb: "FFFFFFFF" },
      },
      fill: {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.navyDark },
      },
      alignment: { vertical: "middle", horizontal: "left" },
    };
  });
  detailHeaderRow.height = 24;
  const detailHeaderRowNumber = detailHeaderRow.number;

  const detailFirstRow = detailHeaderRowNumber + 1;
  for (const t of totalsByStage) {
    if (!t.list.length) continue;
    for (const p of t.list) {
      const row = ws.addRow([
        PIPELINE_LABELS[t.stage],
        p.process_name || "",
        p.area_name || "",
        Number(p.scores?.automation_potential ?? 0),
        Number(p.scores?.fte_annual ?? 0),
        Number(p.scores?.roi_annual ?? 0),
      ]);
      row.getCell(4).numFmt = FMT_DECIMAL_2;
      row.getCell(5).numFmt = FMT_DECIMAL_2;
      row.getCell(6).numFmt = FMT_BRL;
    }
  }
  const detailLastRow = ws.lastRow?.number ?? detailFirstRow;
  if (detailLastRow >= detailFirstRow) {
    styleDataRows(ws, detailFirstRow, detailLastRow, DETAIL_HEADERS.length);
    applyZebra(ws, detailFirstRow, detailLastRow, DETAIL_HEADERS.length);
    applyColorScale(ws, colRange("D", detailFirstRow, detailLastRow));
    applyColorScale(ws, colRange("E", detailFirstRow, detailLastRow));
    applyColorScale(ws, colRange("F", detailFirstRow, detailLastRow));
  }

  autoWidth(ws, { min: 14, max: 60 });
  return ws;
}
