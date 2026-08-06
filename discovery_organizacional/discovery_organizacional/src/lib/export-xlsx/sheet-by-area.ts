import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload, ProcessWithScore } from "./types";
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
  enableAutoFilter,
  styleDataRows,
  styleHeaderRow,
  styleTotalRow,
} from "./sheet-utils";
import { applyColorScale, colRange } from "./conditional";

const HEADERS = [
  "Área",
  "Nº Processos",
  "PA Médio",
  "FTE Anual (soma)",
  "ROI Anual (soma)",
  "% Concluídos",
  "Estágios mais comuns",
  "Top processo (PA)",
  "Top processo (ROI)",
] as const;

export function buildByAreaSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("3. Por Área", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });

  styleHeaderRow(ws, [...HEADERS]);

  const groups = new Map<string, ProcessWithScore[]>();
  for (const p of payload.processes) {
    const key = (p.area_name || "Sem área").trim() || "Sem área";
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  const aggregated = Array.from(groups.entries())
    .map(([area, list]) => {
      let paSum = 0;
      let paCount = 0;
      let fte = 0;
      let roi = 0;
      let completed = 0;
      const stages: Record<string, number> = {};
      let topPa: ProcessWithScore | null = null;
      let topRoi: ProcessWithScore | null = null;
      for (const p of list) {
        if (p.scores) {
          paSum += Number(p.scores.automation_potential) || 0;
          paCount++;
          fte += Number(p.scores.fte_annual) || 0;
          roi += Number(p.scores.roi_annual) || 0;
          if (
            !topPa ||
            Number(p.scores.automation_potential) >
              Number(topPa.scores?.automation_potential ?? 0)
          )
            topPa = p;
          if (
            !topRoi ||
            Number(p.scores.roi_annual) > Number(topRoi.scores?.roi_annual ?? 0)
          )
            topRoi = p;
        }
        if (p.status === "completed") completed++;
        stages[p.pipeline_stage] = (stages[p.pipeline_stage] ?? 0) + 1;
      }
      const topStages = Object.entries(stages)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, v]) => `${PIPELINE_LABELS[k] ?? k}: ${v}`)
        .join(", ");
      return {
        area,
        count: list.length,
        paAvg: paCount ? paSum / paCount : 0,
        fte,
        roi,
        completedPct: list.length ? completed / list.length : 0,
        topStages,
        topPa: topPa
          ? `${topPa.process_name} (PA ${(Number(topPa.scores?.automation_potential) || 0).toFixed(2)})`
          : "",
        topRoi: topRoi
          ? `${topRoi.process_name}`
          : "",
      };
    })
    .sort((a, b) => b.roi - a.roi);

  let totalCount = 0;
  let totalFte = 0;
  let totalRoi = 0;
  let weightedPaSum = 0;
  let weightedPaCount = 0;
  let totalCompleted = 0;
  let totalProcesses = 0;

  for (const g of aggregated) {
    const row = ws.addRow([
      g.area,
      g.count,
      g.paAvg,
      g.fte,
      g.roi,
      g.completedPct,
      g.topStages,
      g.topPa,
      g.topRoi,
    ]);
    row.getCell(2).numFmt = FMT_INTEGER;
    row.getCell(3).numFmt = FMT_DECIMAL_2;
    row.getCell(4).numFmt = FMT_DECIMAL_2;
    row.getCell(5).numFmt = FMT_BRL;
    row.getCell(6).numFmt = FMT_PERCENT;

    totalCount += g.count;
    totalFte += g.fte;
    totalRoi += g.roi;
    weightedPaSum += g.paAvg * g.count;
    weightedPaCount += g.count;
    totalCompleted += g.completedPct * g.count;
    totalProcesses += g.count;
  }

  const lastDataRow = aggregated.length + 1;
  styleDataRows(ws, 2, lastDataRow, HEADERS.length);
  applyZebra(ws, 2, lastDataRow, HEADERS.length);

  if (lastDataRow >= 2) {
    applyColorScale(ws, colRange("C", 2, lastDataRow));
    applyColorScale(ws, colRange("D", 2, lastDataRow));
    applyColorScale(ws, colRange("E", 2, lastDataRow));
    applyColorScale(ws, colRange("F", 2, lastDataRow));
  }

  // Total row
  const totalRow = ws.addRow([
    "TOTAL",
    totalCount,
    weightedPaCount ? weightedPaSum / weightedPaCount : 0,
    totalFte,
    totalRoi,
    totalProcesses ? totalCompleted / totalProcesses : 0,
    "",
    "",
    "",
  ]);
  totalRow.getCell(2).numFmt = FMT_INTEGER;
  totalRow.getCell(3).numFmt = FMT_DECIMAL_2;
  totalRow.getCell(4).numFmt = FMT_DECIMAL_2;
  totalRow.getCell(5).numFmt = FMT_BRL;
  totalRow.getCell(6).numFmt = FMT_PERCENT;
  styleTotalRow(totalRow, HEADERS.length);

  enableAutoFilter(ws, 1, lastDataRow, HEADERS.length);
  autoWidth(ws, { min: 14, max: 50 });
  return ws;
}
