import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import { rankAll, recommendation } from "./helpers";
import {
  COVERAGE_LABELS,
  FMT_BRL,
  FMT_DECIMAL_2,
  PIPELINE_LABELS,
  autoWidth,
} from "./formatting";
import { COLORS, FONT_DATA } from "./styles";
import {
  enableAutoFilter,
  styleDataRows,
  styleHeaderRow,
} from "./sheet-utils";
import { applyColorScale, colRange } from "./conditional";

const HEADERS = [
  "",
  "#",
  "Processo",
  "Área",
  "Sub Área",
  "Pipeline",
  "PA (0-5)",
  "Cobertura",
  "FTE Anual",
  "ROI Anual",
  "Impacto Negócio",
  "Score Prioridade",
  "Recomendação",
] as const;

export function buildRankingSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("2. Ranking", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });

  styleHeaderRow(ws, [...HEADERS]);

  const ranked = rankAll(payload.processes);

  for (const r of ranked) {
    const semaforo = semaforoFor(r.pa, r.roiAnnual, r.coverage);
    const row = ws.addRow([
      semaforo.icon,
      r.rank,
      r.process.process_name || "",
      r.process.area_name || "",
      r.process.sub_area_name || "",
      PIPELINE_LABELS[r.process.pipeline_stage] ?? r.process.pipeline_stage,
      r.pa,
      COVERAGE_LABELS[r.coverage] ?? r.coverage,
      r.fteAnnual,
      r.roiAnnual,
      r.businessImpact,
      r.priority,
      recommendation(r),
    ]);
    row.getCell(1).font = { ...FONT_DATA, size: 14, color: { argb: semaforo.color } };
    row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(7).numFmt = FMT_DECIMAL_2;
    row.getCell(9).numFmt = FMT_DECIMAL_2;
    row.getCell(10).numFmt = FMT_BRL;
    row.getCell(11).numFmt = FMT_DECIMAL_2;
    row.getCell(12).numFmt = FMT_DECIMAL_2;
  }

  const lastRow = ranked.length + 1;
  styleDataRows(ws, 2, lastRow, HEADERS.length);

  // Color scales — colunas G (PA), I (FTE), J (ROI), L (Score Prioridade)
  if (lastRow >= 2) {
    applyColorScale(ws, colRange("G", 2, lastRow));
    applyColorScale(ws, colRange("I", 2, lastRow));
    applyColorScale(ws, colRange("J", 2, lastRow));
    applyColorScale(ws, colRange("L", 2, lastRow));
  }

  // Zebra apenas em colunas sem gradiente (B-F, H, K, M)
  applyZebraSelected(ws, 2, lastRow, [2, 3, 4, 5, 6, 8, 11, 13]);
  enableAutoFilter(ws, 1, lastRow, HEADERS.length);
  autoWidth(ws, { min: 12, max: 60 });
  // Coluna do semáforo enxuta
  if (ws.columns?.[0]) ws.columns[0].width = 4;
  return ws;
}

function semaforoFor(
  pa: number,
  roi: number,
  coverage: "low" | "medium" | "high"
): { icon: string; color: string } {
  if (pa >= 3.5 && roi > 0 && coverage !== "low")
    return { icon: "●", color: COLORS.success };
  if (pa >= 2.5 && roi > 0) return { icon: "●", color: COLORS.warning };
  return { icon: "●", color: COLORS.danger };
}

function applyZebraSelected(
  ws: Worksheet,
  firstRow: number,
  lastRow: number,
  columns: number[]
): void {
  for (let r = firstRow; r <= lastRow; r++) {
    if ((r - firstRow) % 2 !== 1) continue;
    const row = ws.getRow(r);
    for (const c of columns) {
      const cell = row.getCell(c);
      if (!cell.fill || cell.fill.type !== "pattern") {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: COLORS.surfaceZebra },
        };
      }
    }
  }
}
