import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import {
  FLOWCHART_STATUS_LABELS,
  FMT_DATE,
  FMT_INTEGER,
  autoWidth,
  toDate,
} from "./formatting";
import {
  applyZebra,
  styleDataRows,
  styleHeaderRow,
} from "./sheet-utils";

const HEADERS = [
  "Processo",
  "Área",
  "Versão",
  "Status",
  "Aprovado em",
  "Atualizado em",
  "Sistemas",
  "Atores",
  "Triggers",
  "Descrição consolidada",
  "Mermaid (AS-IS)",
] as const;

export function buildFlowchartSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("8. Fluxograma", {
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

  for (const fc of payload.flowcharts) {
    const p = processIndex.get(fc.process_id);
    if (!p) continue;
    const ci = fc.consolidated_input ?? {
      description: "",
      systems: [],
      actors: [],
      triggers: [],
      sources: [],
    };
    const row = ws.addRow([
      p.process_name || "",
      p.area_name || "",
      fc.version,
      FLOWCHART_STATUS_LABELS[fc.status] ?? fc.status,
      toDate(fc.approved_at),
      toDate(fc.updated_at),
      (fc.systems ?? []).join(", "),
      (ci.actors ?? []).join(", "),
      (ci.triggers ?? []).join(", "),
      ci.description || "",
      fc.mermaid_definition || "",
    ]);
    row.getCell(3).numFmt = FMT_INTEGER;
    row.getCell(5).numFmt = FMT_DATE;
    row.getCell(6).numFmt = FMT_DATE;
    row.alignment = { vertical: "top", wrapText: true };
    const lines = (fc.mermaid_definition || "").split("\n").length;
    if (lines > 4) {
      row.height = Math.min(lines * 14, 280);
    }
    count++;
  }

  const lastRow = count + 1;
  if (count > 0) {
    styleDataRows(ws, 2, lastRow, HEADERS.length);
    applyZebra(ws, 2, lastRow, HEADERS.length);
  } else {
    ws.addRow(["Nenhum fluxograma persistido para os processos selecionados."]);
  }

  autoWidth(ws, { min: 14, max: 80 });
  // Coluna do Mermaid recebe largura fixa generosa
  if (ws.columns?.[10]) ws.columns[10].width = 80;
  return ws;
}
