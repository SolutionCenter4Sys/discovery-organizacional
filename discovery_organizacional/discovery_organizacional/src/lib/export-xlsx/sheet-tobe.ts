import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import {
  FMT_DECIMAL_2,
  FMT_INTEGER,
  FMT_PERCENT,
  autoWidth,
} from "./formatting";
import {
  applyZebra,
  styleDataRows,
  styleHeaderRow,
} from "./sheet-utils";
import { applyColorScale, colRange } from "./conditional";
import { COLORS, STYLE_SECTION } from "./styles";

const COMPLEXITY_LABELS: Record<string, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

const SUMMARY_HEADERS = [
  "Processo",
  "Área",
  "% Automatizável",
  "Saving (h/mês)",
  "Etapas Automatizáveis",
  "Etapas Manuais",
  "Horas Dev Estimadas",
  "Stack Recomendada",
  "Quick Wins",
  "Fases (qtd)",
];

const STEP_HEADERS = [
  "Processo",
  "Etapa #",
  "Descrição original",
  "Descrição automatizada",
  "Ferramenta",
  "Complexidade",
  "Saving h/mês",
  "Justificativa",
];

const PHASE_HEADERS = [
  "Processo",
  "Fase",
  "Descrição",
  "Semanas estimadas",
];

export function buildToBeSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("9. TO-BE", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });
  styleHeaderRow(ws, SUMMARY_HEADERS);

  const processIndex = new Map(payload.processes.map((p) => [p.id, p]));
  let count = 0;

  for (const tb of payload.toBe) {
    const p = processIndex.get(tb.process_id);
    if (!p) continue;
    const totalSaving =
      tb.automatable_steps?.reduce(
        (s, st) => s + (st.saving_hours_monthly ?? 0),
        0
      ) ?? 0;
    const automationPct = Number(tb.automation_percentage ?? 0);
    const row = ws.addRow([
      p.process_name || "",
      p.area_name || "",
      automationPct / 100,
      totalSaving,
      tb.automatable_steps?.length ?? 0,
      tb.requires_human?.length ?? 0,
      Number(tb.estimated_dev_hours ?? 0),
      tb.recommended_stack ?? "",
      (tb.quick_wins ?? []).join(" • "),
      tb.implementation_phases?.length ?? 0,
    ]);
    row.getCell(3).numFmt = FMT_PERCENT;
    row.getCell(4).numFmt = FMT_DECIMAL_2;
    row.getCell(5).numFmt = FMT_INTEGER;
    row.getCell(6).numFmt = FMT_INTEGER;
    row.getCell(7).numFmt = FMT_DECIMAL_2;
    row.getCell(10).numFmt = FMT_INTEGER;
    row.alignment = { vertical: "top", wrapText: true };
    count++;
  }

  const lastSummary = count + 1;
  if (count > 0) {
    styleDataRows(ws, 2, lastSummary, SUMMARY_HEADERS.length);
    applyZebra(ws, 2, lastSummary, SUMMARY_HEADERS.length);
    applyColorScale(ws, colRange("C", 2, lastSummary));
    applyColorScale(ws, colRange("D", 2, lastSummary));
  }

  // Section: etapas
  ws.addRow([]);
  const stepsSectionRow = ws.addRow(["Etapas Automatizáveis (detalhadas)"]);
  for (let c = 1; c <= STEP_HEADERS.length; c++) {
    stepsSectionRow.getCell(c).style = { ...STYLE_SECTION };
  }
  ws.mergeCells(`A${stepsSectionRow.number}:H${stepsSectionRow.number}`);

  const stepsHeaderRow = ws.addRow(STEP_HEADERS);
  stepsHeaderRow.eachCell((cell, colNumber) => {
    if (colNumber > STEP_HEADERS.length) return;
    cell.style = {
      font: { name: "Calibri", size: 12, bold: true, color: { argb: "FFFFFFFF" } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navyDark } },
      alignment: { vertical: "middle", horizontal: "left" },
    };
  });
  stepsHeaderRow.height = 24;
  const stepsFirstDataRow = stepsHeaderRow.number + 1;

  for (const tb of payload.toBe) {
    const p = processIndex.get(tb.process_id);
    if (!p) continue;
    for (const st of tb.automatable_steps ?? []) {
      const row = ws.addRow([
        p.process_name || "",
        st.step_order ?? "",
        st.original_description ?? "",
        st.automation_description ?? "",
        st.tool ?? "",
        COMPLEXITY_LABELS[st.complexity ?? ""] ?? st.complexity ?? "",
        Number(st.saving_hours_monthly ?? 0),
        st.justification ?? "",
      ]);
      row.getCell(2).numFmt = FMT_INTEGER;
      row.getCell(7).numFmt = FMT_DECIMAL_2;
      row.alignment = { vertical: "top", wrapText: true };
    }
  }
  const stepsLastRow = ws.lastRow?.number ?? stepsFirstDataRow;
  if (stepsLastRow >= stepsFirstDataRow) {
    styleDataRows(ws, stepsFirstDataRow, stepsLastRow, STEP_HEADERS.length);
    applyZebra(ws, stepsFirstDataRow, stepsLastRow, STEP_HEADERS.length);
    applyColorScale(ws, colRange("G", stepsFirstDataRow, stepsLastRow));
  }

  // Section: phases
  ws.addRow([]);
  const phasesSectionRow = ws.addRow(["Fases de Implementação"]);
  for (let c = 1; c <= PHASE_HEADERS.length; c++) {
    phasesSectionRow.getCell(c).style = { ...STYLE_SECTION };
  }
  ws.mergeCells(`A${phasesSectionRow.number}:D${phasesSectionRow.number}`);

  const phasesHeaderRow = ws.addRow(PHASE_HEADERS);
  phasesHeaderRow.eachCell((cell, colNumber) => {
    if (colNumber > PHASE_HEADERS.length) return;
    cell.style = {
      font: { name: "Calibri", size: 12, bold: true, color: { argb: "FFFFFFFF" } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navyDark } },
      alignment: { vertical: "middle", horizontal: "left" },
    };
  });
  phasesHeaderRow.height = 24;
  const phasesFirstDataRow = phasesHeaderRow.number + 1;

  for (const tb of payload.toBe) {
    const p = processIndex.get(tb.process_id);
    if (!p) continue;
    for (const ph of tb.implementation_phases ?? []) {
      const row = ws.addRow([
        p.process_name || "",
        ph.phase ?? "",
        ph.description ?? "",
        Number(ph.estimated_weeks ?? 0),
      ]);
      row.getCell(4).numFmt = FMT_INTEGER;
      row.alignment = { vertical: "top", wrapText: true };
    }
  }
  const phasesLastRow = ws.lastRow?.number ?? phasesFirstDataRow;
  if (phasesLastRow >= phasesFirstDataRow) {
    styleDataRows(ws, phasesFirstDataRow, phasesLastRow, PHASE_HEADERS.length);
    applyZebra(ws, phasesFirstDataRow, phasesLastRow, PHASE_HEADERS.length);
  }

  if (!payload.toBe.length) {
    ws.addRow([]);
    ws.addRow([
      "Nenhuma análise TO-BE persistida foi encontrada para os processos selecionados.",
    ]);
    ws.addRow([
      "TO-BE é gerado quando o processo passa pela análise via IA na aba 'TO-BE' do detalhe do processo.",
    ]);
  }

  autoWidth(ws, { min: 14, max: 80 });
  return ws;
}
