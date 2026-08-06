import type { Process, ProcessScore } from "@/types";

const PIPELINE_LABELS: Record<string, string> = {
  identified: "Identificado",
  assessed: "Avaliado",
  prioritized: "Priorizado",
  approved: "Aprovado",
  in_development: "Em Desenvolvimento",
  automated: "Automatizado",
};

const STATUS_LABELS: Record<string, string> = {
  completed: "Concluído",
  in_progress: "Em andamento",
  pending: "Pendente",
};

export type CSVSeparator = "," | ";";

function escapeCSV(value: string, separator: CSVSeparator): string {
  if (
    value.includes(separator) ||
    value.includes('"') ||
    value.includes("\n")
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportProcessesToCSV(
  processes: (Process & { scores: ProcessScore | null })[],
  separator: CSVSeparator = ","
): string {
  const headers = [
    "Processo",
    "Área",
    "Sub Área",
    "Entrevistado",
    "Gestor",
    "Status",
    "Pipeline",
    "Modo",
    "PA (Potencial de Automação)",
    "Cobertura",
    "Estabilidade",
    "Complexidade dos Dados",
    "Qualidade da Informação",
    "Gargalos",
    "Tecnologia",
    "Frequência",
    "FTE Semanal",
    "FTE Anual",
    "ROI Anual",
    "Data de Criação",
  ];

  const rows = processes.map((p) => {
    const s = p.scores;
    return [
      p.process_name || "",
      p.area_name || "",
      p.sub_area_name || "",
      p.interviewee_name || "",
      p.manager_name || "",
      STATUS_LABELS[p.status] || p.status,
      PIPELINE_LABELS[p.pipeline_stage] || p.pipeline_stage,
      p.discovery_mode || "",
      s ? Number(s.automation_potential).toFixed(3) : "",
      s ? s.automation_coverage : "",
      s ? Number(s.stability_score).toFixed(2) : "",
      s ? Number(s.data_complexity_score).toFixed(2) : "",
      s ? Number(s.info_quality_score).toFixed(2) : "",
      s ? Number(s.bottleneck_score).toFixed(2) : "",
      s ? Number(s.technology_score).toFixed(2) : "",
      s ? Number(s.frequency_score).toFixed(2) : "",
      s ? Number(s.fte_weekly).toFixed(6) : "",
      s ? Number(s.fte_annual).toFixed(4) : "",
      s?.roi_annual ? Number(s.roi_annual).toFixed(2) : "",
      new Date(p.created_at).toLocaleDateString("pt-BR"),
    ].map((v) => escapeCSV(String(v), separator));
  });

  const csvContent = [
    headers.join(separator),
    ...rows.map((r) => r.join(separator)),
  ].join("\n");

  return "\uFEFF" + csvContent;
}

export function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
