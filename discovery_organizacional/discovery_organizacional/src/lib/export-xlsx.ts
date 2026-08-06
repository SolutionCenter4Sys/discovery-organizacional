import type { Process, ProcessScore } from "@/types";
import { fetchFullExportPayload, generateFullReport } from "./export-xlsx/index";
import type { ExportFilterContext } from "./export-xlsx/types";

/**
 * Mantém a assinatura antiga, agora gerando o relatório multi-aba completo.
 * - Faz POST /api/processes/full-export com os IDs filtrados
 * - Monta workbook XLSX com as 13 abas
 * - Dispara o download via Blob
 */
export async function exportProcessesToXLSX(
  processes: (Process & { scores: ProcessScore | null })[],
  filename: string,
  filters?: ExportFilterContext
): Promise<void> {
  const ids = processes.map((p) => p.id);
  if (!ids.length) {
    throw new Error("Nenhum processo para exportar.");
  }
  const payload = await fetchFullExportPayload(ids);
  await generateFullReport({
    payload,
    filters: filters ?? {
      search: "",
      status: "all",
      totalInDatabase: processes.length,
    },
    filename,
  });
}
