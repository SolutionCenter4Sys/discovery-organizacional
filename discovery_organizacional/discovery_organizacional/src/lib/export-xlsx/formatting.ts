import type { Worksheet } from "exceljs";

/**
 * Formatos numéricos do Excel.
 * Aplicados via cell.numFmt — preservam precisão real, arredondam só visualmente.
 */
export const FMT_BRL = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
export const FMT_BRL_NO_NEGATIVE_COLOR = '"R$" #,##0.00';
export const FMT_DECIMAL_2 = "#,##0.00";
export const FMT_DECIMAL_3 = "#,##0.000";
export const FMT_INTEGER = "#,##0";
export const FMT_PERCENT = "0.0%";
export const FMT_DATE = "dd/mm/yyyy";

export const PIPELINE_LABELS: Record<string, string> = {
  identified: "Identificado",
  assessed: "Avaliado",
  prioritized: "Priorizado",
  approved: "Aprovado",
  in_development: "Em Desenvolvimento",
  automated: "Automatizado",
};

export const STATUS_LABELS: Record<string, string> = {
  completed: "Concluído",
  in_progress: "Em andamento",
  pending: "Pendente",
};

export const REVIEW_LABELS: Record<string, string> = {
  pending_review: "Aguardando revisão",
  manager_reviewed: "Revisado pelo gestor",
  approved: "Aprovado",
  needs_revision: "Precisa de revisão",
};

export const COVERAGE_LABELS: Record<string, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

export const DISCOVERY_MODE_LABELS: Record<string, string> = {
  quick: "Quick Scan",
  deep: "Deep Discovery",
  import: "Importação",
};

export const FLOWCHART_STATUS_LABELS: Record<string, string> = {
  insufficient: "Insuficiente",
  coherent: "Coerente",
  reviewing: "Em revisão",
  approved: "Aprovado",
  superseded: "Substituído",
};

export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Larguras automáticas baseadas no conteúdo de cada coluna.
 * Não confiamos em strings vazias — usamos um piso por coluna.
 */
export function autoWidth(
  ws: Worksheet,
  options: { min?: number; max?: number; padding?: number } = {}
): void {
  const min = options.min ?? 14;
  const max = options.max ?? 60;
  const padding = options.padding ?? 2;

  ws.columns?.forEach((col) => {
    let longest = min;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      let s = "";
      if (v === null || v === undefined) s = "";
      else if (v instanceof Date) s = v.toLocaleDateString("pt-BR");
      else if (typeof v === "object" && "richText" in v) {
        s = (v as { richText: { text: string }[] }).richText
          .map((r) => r.text)
          .join("");
      } else if (typeof v === "object" && "text" in v) {
        s = String((v as { text: string }).text);
      } else {
        s = String(v);
      }
      const longestLine = s.split("\n").reduce(
        (acc, line) => Math.max(acc, line.length),
        0
      );
      if (longestLine > longest) longest = longestLine;
    });
    col.width = Math.min(longest + padding, max);
  });
}
