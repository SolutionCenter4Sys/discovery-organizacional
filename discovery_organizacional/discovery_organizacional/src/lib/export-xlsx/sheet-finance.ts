import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import { effectiveRoi } from "./helpers";
import {
  FMT_BRL,
  FMT_DECIMAL_2,
  FMT_INTEGER,
  autoWidth,
} from "./formatting";
import {
  applyZebra,
  enableAutoFilter,
  styleDataRows,
  styleHeaderRow,
  styleTotalRow,
} from "./sheet-utils";
import { applyColorScale, colRange } from "./conditional";
import { COLORS, FONT_DATA, STYLE_SECTION } from "./styles";

const HEADERS = [
  "Processo",
  "Área",
  "FTE Anual",
  "R$/h Área",
  "R$/h Dev",
  "Horas Construir",
  "Horas Trab/Mês",
  "Investimento",
  "Saving Anual",
  "ROI 1 ano",
  "ROI 3 anos",
  "Payback (meses)",
] as const;

export function buildFinanceSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("11. Financeiro", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });

  // Premissas (linha 1)
  const premiseRow = ws.getRow(1);
  premiseRow.values = [
    "Premissas: quando o processo não tem ROI configurado, aplicamos R$ 50,00/h área, R$ 150,00/h dev, 80h para construir, 168h/mês.",
  ];
  premiseRow.getCell(1).style = {
    ...STYLE_SECTION,
    font: { ...FONT_DATA, italic: true, color: { argb: COLORS.textNavy } },
  };
  premiseRow.height = 22;
  ws.mergeCells(`A1:L1`);

  // Linha 2 vazia, linha 3 = header
  ws.getRow(2).height = 6;
  styleHeaderRow(ws, [...HEADERS], 3);
  ws.views = [
    { state: "frozen", xSplit: 0, ySplit: 3, activeCell: "A4" },
  ];

  let totalInvest = 0;
  let totalSaving = 0;
  let totalRoi3 = 0;

  const lines = payload.processes
    .map((p) => {
      const roi = effectiveRoi(p);
      const fteAnnual = Number(p.scores?.fte_annual ?? 0);
      const annualHours = fteAnnual * roi.working_hours_month * 12;
      const saving = annualHours * roi.hourly_rate_area;
      const invest = roi.hourly_rate_dev * roi.hours_to_build;
      const roi1 = saving - invest;
      const roi3 = saving * 3 - invest;
      const payback = saving > 0 ? Math.ceil(invest / (saving / 12)) : null;
      return { p, fteAnnual, roi, invest, saving, roi1, roi3, payback };
    })
    .sort((a, b) => {
      const pa = a.payback ?? Number.POSITIVE_INFINITY;
      const pb = b.payback ?? Number.POSITIVE_INFINITY;
      return pa - pb;
    });

  for (const l of lines) {
    totalInvest += l.invest;
    totalSaving += l.saving;
    totalRoi3 += l.roi3;
    const row = ws.addRow([
      l.p.process_name || "",
      l.p.area_name || "",
      l.fteAnnual,
      l.roi.hourly_rate_area,
      l.roi.hourly_rate_dev,
      l.roi.hours_to_build,
      l.roi.working_hours_month,
      l.invest,
      l.saving,
      l.roi1,
      l.roi3,
      l.payback ?? null,
    ]);
    row.getCell(3).numFmt = FMT_DECIMAL_2;
    row.getCell(4).numFmt = FMT_BRL;
    row.getCell(5).numFmt = FMT_BRL;
    row.getCell(6).numFmt = FMT_DECIMAL_2;
    row.getCell(7).numFmt = FMT_DECIMAL_2;
    row.getCell(8).numFmt = FMT_BRL;
    row.getCell(9).numFmt = FMT_BRL;
    row.getCell(10).numFmt = FMT_BRL;
    row.getCell(11).numFmt = FMT_BRL;
    row.getCell(12).numFmt = FMT_INTEGER;
    if (l.payback === null) {
      row.getCell(12).value = "Sem retorno";
    }
  }

  const firstDataRow = 4;
  const lastDataRow = lines.length + 3;
  styleDataRows(ws, firstDataRow, lastDataRow, HEADERS.length);
  applyZebra(ws, firstDataRow, lastDataRow, HEADERS.length);

  if (lastDataRow >= firstDataRow) {
    // Maior melhor
    applyColorScale(ws, colRange("I", firstDataRow, lastDataRow));  // Saving anual
    applyColorScale(ws, colRange("J", firstDataRow, lastDataRow));  // ROI 1 ano
    applyColorScale(ws, colRange("K", firstDataRow, lastDataRow));  // ROI 3 anos
    // Menor melhor
    applyColorScale(ws, colRange("H", firstDataRow, lastDataRow), "lowIsBest"); // Investimento
    applyColorScale(ws, colRange("L", firstDataRow, lastDataRow), "lowIsBest"); // Payback
  }

  // Total row
  const totalRow = ws.addRow([
    "TOTAL",
    "",
    "",
    "",
    "",
    "",
    "",
    totalInvest,
    totalSaving,
    totalSaving - totalInvest,
    totalRoi3,
    totalSaving > 0 ? Math.ceil(totalInvest / (totalSaving / 12)) : null,
  ]);
  totalRow.getCell(8).numFmt = FMT_BRL;
  totalRow.getCell(9).numFmt = FMT_BRL;
  totalRow.getCell(10).numFmt = FMT_BRL;
  totalRow.getCell(11).numFmt = FMT_BRL;
  totalRow.getCell(12).numFmt = FMT_INTEGER;
  if (totalSaving <= 0) totalRow.getCell(12).value = "Sem retorno";
  styleTotalRow(totalRow, HEADERS.length);

  enableAutoFilter(ws, 3, lastDataRow, HEADERS.length);
  autoWidth(ws, { min: 14, max: 40 });
  return ws;
}
