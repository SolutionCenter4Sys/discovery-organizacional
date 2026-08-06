import type { ExportFilterContext, FullExportPayload } from "./types";
import { buildCoverSheet } from "./sheet-cover";
import { buildRankingSheet } from "./sheet-ranking";
import { buildByAreaSheet } from "./sheet-by-area";
import { buildPipelineSheet } from "./sheet-pipeline";
import { buildProcessesSheet } from "./sheet-processes";
import { buildScoresSheet } from "./sheet-scores";
import { buildResponsesSheet } from "./sheet-responses";
import { buildFlowchartSheet } from "./sheet-flowchart";
import { buildToBeSheet } from "./sheet-tobe";
import { buildDocumentsSheet } from "./sheet-documents";
import { buildFinanceSheet } from "./sheet-finance";
import { buildNextStepsSheet } from "./sheet-next-steps";

export interface GenerateOptions {
  payload: FullExportPayload;
  filters: ExportFilterContext;
  filename: string;
}

const LOGO_URL = "/brand/foursys-full-dark.png";

export async function generateFullReport(opts: GenerateOptions): Promise<void> {
  const ExcelJSImport = await import("exceljs");
  const ExcelJS = ExcelJSImport.default ?? ExcelJSImport;

  const wb = new ExcelJS.Workbook();
  wb.creator = "Discovery Organizacional";
  wb.lastModifiedBy = "Discovery Organizacional";
  wb.created = new Date();
  wb.modified = new Date();
  wb.company = "Foursys";
  wb.title = "Relatório de Discovery Organizacional";
  wb.subject = "Mapeamento e priorização de processos para automação";

  // Carrega o logo (best-effort) — se falhar, segue sem imagem
  let logoBase64: string | undefined;
  try {
    const res = await fetch(LOGO_URL, { credentials: "include" });
    if (res.ok) {
      const blob = await res.blob();
      logoBase64 = await blobToBase64(blob);
    }
  } catch {
    // ignora — o relatório segue sem logo
  }

  await buildCoverSheet(wb, opts.payload, opts.filters, logoBase64);
  buildRankingSheet(wb, opts.payload);
  buildByAreaSheet(wb, opts.payload);
  buildPipelineSheet(wb, opts.payload);
  buildProcessesSheet(wb, opts.payload);
  buildScoresSheet(wb, opts.payload);
  buildResponsesSheet(wb, opts.payload);
  buildFlowchartSheet(wb, opts.payload);
  buildToBeSheet(wb, opts.payload);
  buildDocumentsSheet(wb, opts.payload);
  buildFinanceSheet(wb, opts.payload);
  buildNextStepsSheet(wb, opts.payload);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = opts.filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function fetchFullExportPayload(
  ids: string[]
): Promise<FullExportPayload> {
  const res = await fetch("/api/processes/full-export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Falha ao buscar dados do relatório: ${res.status} ${text}`);
  }
  return (await res.json()) as FullExportPayload;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
