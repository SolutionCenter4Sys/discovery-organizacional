import type { Workbook, Worksheet } from "exceljs";
import { QUESTIONS } from "@/lib/questions";
import type { FullExportPayload } from "./types";
import { FMT_INTEGER, autoWidth } from "./formatting";
import {
  applyZebra,
  enableAutoFilter,
  styleDataRows,
  styleHeaderRow,
} from "./sheet-utils";

const HEADERS = [
  "Processo",
  "Área",
  "Q#",
  "Categoria",
  "Pergunta",
  "Tipo",
  "Resposta",
  "Score (1-5)",
  "Score sugerido (IA)",
  "Observações",
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  stability: "Estabilidade",
  data_complexity: "Complexidade dos Dados",
  info_quality: "Qualidade da Informação",
  bottleneck: "Gargalos",
  technology: "Tecnologia",
  frequency: "Frequência e Prazo",
  business_impact: "Impacto no Negócio",
};

export function buildResponsesSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("7. Respostas", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });
  styleHeaderRow(ws, [...HEADERS]);

  const processIndex = new Map(payload.processes.map((p) => [p.id, p]));

  let count = 0;
  for (const r of payload.responses) {
    const p = processIndex.get(r.process_id);
    if (!p) continue;
    const q = QUESTIONS.find((x) => x.number === r.question_number);
    const promptText = q?.description || q?.label || r.question_key || "";
    const row = ws.addRow([
      p.process_name || "",
      p.area_name || "",
      r.question_number,
      r.category ? (CATEGORY_LABELS[r.category] ?? r.category) : "",
      promptText,
      q?.type ?? "",
      r.answer ?? "",
      r.score ?? null,
      r.ai_suggested_score ?? null,
      r.observations ?? "",
    ]);
    row.getCell(3).numFmt = FMT_INTEGER;
    row.getCell(8).numFmt = FMT_INTEGER;
    row.getCell(9).numFmt = FMT_INTEGER;
    row.alignment = { vertical: "top", wrapText: true };
    count++;
  }

  const lastRow = count + 1;
  if (count > 0) {
    styleDataRows(ws, 2, lastRow, HEADERS.length);
    applyZebra(ws, 2, lastRow, HEADERS.length);
    enableAutoFilter(ws, 1, lastRow, HEADERS.length);
  }

  autoWidth(ws, { min: 14, max: 80 });
  return ws;
}
