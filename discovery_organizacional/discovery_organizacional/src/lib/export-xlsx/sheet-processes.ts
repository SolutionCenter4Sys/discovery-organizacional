import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import {
  COVERAGE_LABELS,
  DISCOVERY_MODE_LABELS,
  FMT_BRL,
  FMT_DATE,
  FMT_DECIMAL_2,
  FMT_DECIMAL_3,
  FMT_INTEGER,
  PIPELINE_LABELS,
  REVIEW_LABELS,
  STATUS_LABELS,
  autoWidth,
  toDate,
} from "./formatting";
import {
  applyZebra,
  enableAutoFilter,
  styleDataRows,
  styleHeaderRow,
} from "./sheet-utils";
import { applyColorScale, colRange } from "./conditional";

const HEADERS = [
  "Processo",
  "Área",
  "Sub Área",
  "Entrevistado",
  "Contato Entrevistado",
  "Gestor",
  "Contato Gestor",
  "Status",
  "Pipeline",
  "Modo Discovery",
  "Status Revisão",
  "Notas Revisor",
  "PA (0-5)",
  "Cobertura",
  "Estabilidade",
  "Complexidade Dados",
  "Qualidade Informação",
  "Gargalos",
  "Tecnologia",
  "Frequência",
  "Impacto Negócio",
  "Score Prioridade",
  "FTE Semanal",
  "FTE Anual",
  "ROI Anual",
  "R$/h Área",
  "R$/h Dev",
  "Horas para Construir",
  "Horas Trabalho/Mês",
  "# Respostas",
  "# Documentos",
  "# Versões Fluxograma",
  "Calculado em",
  "Criado em",
  "Atualizado em",
] as const;

const NUMERIC_COL_FORMATS: Record<number, string> = {
  13: FMT_DECIMAL_3,
  15: FMT_DECIMAL_2,
  16: FMT_DECIMAL_2,
  17: FMT_DECIMAL_2,
  18: FMT_DECIMAL_2,
  19: FMT_DECIMAL_2,
  20: FMT_DECIMAL_2,
  21: FMT_DECIMAL_2,
  22: FMT_DECIMAL_3,
  23: FMT_DECIMAL_3,
  24: FMT_DECIMAL_2,
  25: FMT_BRL,
  26: FMT_BRL,
  27: FMT_BRL,
  28: FMT_DECIMAL_2,
  29: FMT_DECIMAL_2,
  30: FMT_INTEGER,
  31: FMT_INTEGER,
  32: FMT_INTEGER,
  33: FMT_DATE,
  34: FMT_DATE,
  35: FMT_DATE,
};

export function buildProcessesSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("5. Processos", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });

  styleHeaderRow(ws, [...HEADERS]);

  const documentsByProcess = countByKey(payload.documents.map((d) => d.process_id));

  for (const p of payload.processes) {
    const s = p.scores as
      | (typeof p.scores & {
          business_impact_score?: number | null;
          priority_score?: number | null;
        })
      | null;
    const row = ws.addRow([
      p.process_name || "",
      p.area_name || "",
      p.sub_area_name || "",
      p.interviewee_name || "",
      p.interviewee_contact || "",
      p.manager_name || "",
      p.manager_contact || "",
      STATUS_LABELS[p.status] ?? p.status,
      PIPELINE_LABELS[p.pipeline_stage] ?? p.pipeline_stage,
      DISCOVERY_MODE_LABELS[p.discovery_mode] ?? p.discovery_mode,
      REVIEW_LABELS[p.review_status] ?? p.review_status,
      p.reviewer_notes ?? "",
      Number(s?.automation_potential ?? 0),
      COVERAGE_LABELS[s?.automation_coverage ?? ""] ?? s?.automation_coverage ?? "",
      Number(s?.stability_score ?? 0),
      Number(s?.data_complexity_score ?? 0),
      Number(s?.info_quality_score ?? 0),
      Number(s?.bottleneck_score ?? 0),
      Number(s?.technology_score ?? 0),
      Number(s?.frequency_score ?? 0),
      Number(s?.business_impact_score ?? 0),
      Number(s?.priority_score ?? 0),
      Number(s?.fte_weekly ?? 0),
      Number(s?.fte_annual ?? 0),
      Number(s?.roi_annual ?? 0),
      Number(p.roi_hourly_rate_area ?? 0),
      Number(p.roi_hourly_rate_dev ?? 0),
      Number(p.roi_hours_to_build ?? 0),
      Number(p.roi_working_hours_month ?? 0),
      payload.responseCounts[p.id] ?? 0,
      documentsByProcess[p.id] ?? 0,
      payload.flowchartVersionCounts[p.id] ?? 0,
      toDate(s?.calculated_at ?? null),
      toDate(p.created_at),
      toDate(p.updated_at),
    ]);
    for (const [colStr, fmt] of Object.entries(NUMERIC_COL_FORMATS)) {
      row.getCell(Number(colStr)).numFmt = fmt;
    }
  }

  const lastRow = payload.processes.length + 1;
  styleDataRows(ws, 2, lastRow, HEADERS.length);
  applyZebra(ws, 2, lastRow, HEADERS.length);

  if (lastRow >= 2) {
    applyColorScale(ws, colRange("M", 2, lastRow));   // PA
    applyColorScale(ws, colRange("V", 2, lastRow));   // Score Prioridade
    applyColorScale(ws, colRange("X", 2, lastRow));   // FTE Anual
    applyColorScale(ws, colRange("Y", 2, lastRow));   // ROI Anual
  }

  enableAutoFilter(ws, 1, lastRow, HEADERS.length);
  autoWidth(ws, { min: 12, max: 40 });
  return ws;
}

function countByKey(keys: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of keys) out[k] = (out[k] ?? 0) + 1;
  return out;
}
