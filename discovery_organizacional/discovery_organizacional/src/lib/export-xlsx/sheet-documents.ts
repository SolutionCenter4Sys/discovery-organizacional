import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import {
  FMT_DATE,
  FMT_INTEGER,
  autoWidth,
  toDate,
} from "./formatting";
import {
  applyZebra,
  enableAutoFilter,
  styleDataRows,
  styleHeaderRow,
} from "./sheet-utils";
import { COLORS } from "./styles";

const HEADERS = [
  "Processo",
  "Área",
  "Arquivo",
  "URL",
  "Tem texto extraído?",
  "Tamanho do texto (chars)",
  "Enviado em",
] as const;

export function buildDocumentsSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("10. Documentos", {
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

  for (const d of payload.documents) {
    const p = processIndex.get(d.process_id);
    if (!p) continue;
    const len = d.extracted_text?.length ?? 0;
    const row = ws.addRow([
      p.process_name || "",
      p.area_name || "",
      d.file_name || "",
      d.file_url || "",
      len > 0 ? "Sim" : "Não",
      len,
      toDate(d.uploaded_at),
    ]);
    row.getCell(6).numFmt = FMT_INTEGER;
    row.getCell(7).numFmt = FMT_DATE;
    if (d.file_url) {
      row.getCell(4).value = {
        text: d.file_url,
        hyperlink: d.file_url,
      };
      row.getCell(4).font = {
        name: "Calibri",
        size: 11,
        color: { argb: COLORS.navyDark },
        underline: true,
      };
    }
    count++;
  }

  const lastRow = count + 1;
  if (count > 0) {
    styleDataRows(ws, 2, lastRow, HEADERS.length);
    applyZebra(ws, 2, lastRow, HEADERS.length);
    enableAutoFilter(ws, 1, lastRow, HEADERS.length);
  } else {
    ws.addRow(["Nenhum documento anexado aos processos selecionados."]);
  }

  autoWidth(ws, { min: 14, max: 60 });
  return ws;
}
