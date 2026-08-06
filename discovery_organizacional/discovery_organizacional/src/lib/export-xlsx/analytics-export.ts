/**
 * Export XLSX de agregados de analytics (cobertura sempre; tokens se presentes).
 * `buildAnalyticsWorkbook` é puro/testável; `generateAnalyticsReport` dispara download no browser.
 */
import type { AnalyticsSnapshot } from "@/lib/analytics/analytics-service";
import type ExcelJS from "exceljs";

type WorkbookLike = {
  creator: string;
  created: Date;
  addWorksheet: (name: string) => {
    addRow: (values: unknown[]) => unknown;
  };
  xlsx: { writeBuffer: () => Promise<ExcelJS.Buffer> };
};

export function fillAnalyticsWorkbook(
  wb: WorkbookLike,
  snapshot: AnalyticsSnapshot
): void {
  wb.creator = "Orchestra";
  wb.created = new Date();

  const cover = wb.addWorksheet("Cobertura");
  cover.addRow(["Métrica", "Valor"]);
  const c = snapshot.catalog.coverage;
  cover.addRow(["Serviços totais", c.total_services]);
  cover.addRow(["Serviços ativos", c.active_services]);
  cover.addRow(["Cobertura processo %", c.coverage_process_pct]);
  cover.addRow(["Cobertura sistema %", c.coverage_system_pct]);

  const funil = wb.addWorksheet("Funil Classify");
  funil.addRow(["Status", "Count"]);
  const f = snapshot.catalog.classify_funnel;
  funil.addRow(["matched", f.matched]);
  funil.addRow(["needs_clarification", f.needs_clarification]);
  funil.addRow(["no_match", f.no_match]);
  funil.addRow(["out_of_scope", f.out_of_scope]);

  if (!snapshot.tokens) return;

  const t = snapshot.tokens;
  const areaSheet = wb.addWorksheet("Tokens por Área");
  areaSheet.addRow([
    "Área",
    "Competência",
    "Capacidade",
    "Reservado",
    "Consumido",
    "Disponível",
    "Overdraft",
  ]);
  for (const b of t.by_area) {
    areaSheet.addRow([
      b.area_name ?? b.area_id,
      b.competencia,
      b.capacity_tokens,
      b.reserved_tokens,
      b.consumed_tokens,
      b.available_tokens,
      b.overdraft ? "sim" : "não",
    ]);
  }

  const respSheet = wb.addWorksheet("Tokens por Responsável");
  respSheet.addRow(["Responsável", "Reservado", "Consumido", "Demandas"]);
  for (const r of t.by_responsible) {
    respSheet.addRow([r.label, r.reserved, r.consumed, r.demand_count]);
  }

  const trendSheet = wb.addWorksheet("Trends");
  trendSheet.addRow(["Competência", "Reservado", "Consumido", "Estorno"]);
  for (const p of t.trends) {
    trendSheet.addRow([p.competencia, p.reserved, p.consumed, p.estorno]);
  }
}

export async function generateAnalyticsReport(
  snapshot: AnalyticsSnapshot,
  filename = "orchestra-analytics.xlsx"
): Promise<void> {
  const ExcelJSImport = await import("exceljs");
  const ExcelJS = ExcelJSImport.default ?? ExcelJSImport;
  const wb = new ExcelJS.Workbook() as unknown as WorkbookLike;
  fillAnalyticsWorkbook(wb, snapshot);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
