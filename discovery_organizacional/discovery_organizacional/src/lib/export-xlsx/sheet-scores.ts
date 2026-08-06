import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import {
  COVERAGE_LABELS,
  FMT_DECIMAL_2,
  FMT_DECIMAL_3,
  FMT_INTEGER,
  autoWidth,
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
  "PA Final (0-5)",
  "Cobertura",
  "Estabilidade",
  "Complexidade Dados",
  "Qualidade Informação",
  "Gargalos",
  "Tecnologia",
  "Frequência",
  "Business Impact composto",
  "Q35 Time-to-Market",
  "Q36 Redução de Erros",
  "Q37 Risco Compliance",
  "Q38 Experiência Cliente",
  "Q39 Escalabilidade",
] as const;

export function buildScoresSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("6. Scores", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });
  styleHeaderRow(ws, [...HEADERS]);

  for (const p of payload.processes) {
    const s = p.scores as
      | (typeof p.scores & {
          business_impact_score?: number | null;
          time_to_market_score?: number | null;
          error_reduction_score?: number | null;
          compliance_risk_score?: number | null;
          customer_experience_score?: number | null;
          scalability_score?: number | null;
        })
      | null;
    const row = ws.addRow([
      p.process_name || "",
      p.area_name || "",
      Number(s?.automation_potential ?? 0),
      COVERAGE_LABELS[s?.automation_coverage ?? ""] ?? s?.automation_coverage ?? "",
      Number(s?.stability_score ?? 0),
      Number(s?.data_complexity_score ?? 0),
      Number(s?.info_quality_score ?? 0),
      Number(s?.bottleneck_score ?? 0),
      Number(s?.technology_score ?? 0),
      Number(s?.frequency_score ?? 0),
      Number(s?.business_impact_score ?? 0),
      Number(s?.time_to_market_score ?? 0),
      Number(s?.error_reduction_score ?? 0),
      Number(s?.compliance_risk_score ?? 0),
      Number(s?.customer_experience_score ?? 0),
      Number(s?.scalability_score ?? 0),
    ]);
    row.getCell(3).numFmt = FMT_DECIMAL_3;
    for (let c = 5; c <= 11; c++) {
      row.getCell(c).numFmt = FMT_DECIMAL_2;
    }
    for (let c = 12; c <= 16; c++) {
      row.getCell(c).numFmt = FMT_INTEGER;
    }
  }

  const lastRow = payload.processes.length + 1;
  styleDataRows(ws, 2, lastRow, HEADERS.length);
  applyZebra(ws, 2, lastRow, HEADERS.length);

  if (lastRow >= 2) {
    applyColorScale(ws, colRange("C", 2, lastRow));
    for (let i = 5; i <= 11; i++) {
      const letter = String.fromCharCode(64 + i);
      applyColorScale(ws, colRange(letter, 2, lastRow));
    }
  }

  enableAutoFilter(ws, 1, lastRow, HEADERS.length);
  autoWidth(ws, { min: 14, max: 40 });
  return ws;
}
