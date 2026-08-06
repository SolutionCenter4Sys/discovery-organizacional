/**
 * Etapas e utilitários de progresso do pipeline de importação visual.
 * Compartilhado entre servidor (runImport) e UI (overlay).
 */

export type ImportStageId =
  | "upload"
  | "detect"
  | "extract"
  | "validate"
  | "normalize"
  | "persist"
  | "complete";

export interface ImportStageDefinition {
  id: ImportStageId;
  label: string;
  percent: number;
}

/** Ordem canônica das etapas exibidas na UI (persist é opcional — só em from-import). */
export const IMPORT_PIPELINE_STAGES: ImportStageDefinition[] = [
  { id: "upload", label: "Recebendo arquivo", percent: 5 },
  { id: "detect", label: "Detectando formato", percent: 12 },
  { id: "extract", label: "Extraindo diagrama com IA", percent: 55 },
  { id: "validate", label: "Validando topologia do fluxo", percent: 72 },
  { id: "normalize", label: "Convertendo para o editor", percent: 88 },
  { id: "persist", label: "Salvando no processo", percent: 96 },
  { id: "complete", label: "Importação concluída", percent: 100 },
];

export interface ImportProgressEvent {
  stage: ImportStageId;
  label: string;
  percent: number;
}

export function getImportStage(id: ImportStageId): ImportStageDefinition {
  const found = IMPORT_PIPELINE_STAGES.find((s) => s.id === id);
  if (!found) {
    return { id, label: id, percent: 0 };
  }
  return found;
}

export function toProgressEvent(stageId: ImportStageId): ImportProgressEvent {
  const stage = getImportStage(stageId);
  return { stage: stage.id, label: stage.label, percent: stage.percent };
}

/**
 * Cor da barra: vermelho no início → verde em 100%.
 * Em falha, permanece vermelho.
 */
export function importProgressBarColor(percent: number, failed = false): string {
  if (failed) return "rgb(var(--c-danger))";
  const clamped = Math.max(0, Math.min(100, percent));
  const hue = Math.round((clamped / 100) * 142);
  const saturation = 68 + Math.round((clamped / 100) * 12);
  return `hsl(${hue}, ${saturation}%, 48%)`;
}

export function importStagesForUi(includePersist: boolean): ImportStageDefinition[] {
  if (includePersist) return IMPORT_PIPELINE_STAGES;
  return IMPORT_PIPELINE_STAGES.filter((s) => s.id !== "persist");
}

/** Etapas visíveis na lista (sem "complete"). */
export function importStagesForProgress(includePersist: boolean): ImportStageDefinition[] {
  return importStagesForUi(includePersist).filter((s) => s.id !== "complete");
}

/** Etapa correspondente ao percentual exibido (para highlight na UI). */
export function stageFromPercent(
  percent: number,
  includePersist = true
): ImportStageDefinition {
  const stages = importStagesForProgress(includePersist);
  let matched = stages[0] ?? getImportStage("upload");
  for (const stage of stages) {
    if (percent >= stage.percent) matched = stage;
  }
  return matched;
}

/**
 * Teto de progresso estimado antes do próximo evento real do servidor.
 * Evita saltar para a etapa seguinte sem confirmação, mas permite avanço gradual.
 */
export function creepCeilingPercent(
  stageId: ImportStageId,
  includePersist = true
): number {
  const stages = importStagesForProgress(includePersist);
  const idx = stages.findIndex((s) => s.id === stageId);
  if (idx < 0) return 94;
  const next = stages[idx + 1];
  if (!next) {
    return Math.min(IMPORT_SIMULATED_MAX_PERCENT, stages[idx]!.percent + 6);
  }
  return next.percent;
}

/** Taxa de avanço estimado (%/s) por etapa — extract é a mais longa. */
export const IMPORT_STAGE_CREEP_RATES: Record<ImportStageId, number> = {
  upload: 4,
  detect: 3,
  extract: 0.9,
  validate: 2.5,
  normalize: 3,
  persist: 4,
  complete: 0,
};

/** Percentual máximo atingível só com estimativa (sem evento `complete`). */
export const IMPORT_SIMULATED_MAX_PERCENT = 94;

export const IMPORT_NDJSON_CONTENT_TYPE = "application/x-ndjson";

export type ImportStreamEvent =
  | { type: "progress"; stage: ImportStageId; label: string; percent: number }
  | { type: "complete"; payload: unknown }
  | {
      type: "error";
      error: string;
      code?: string;
      details?: Array<{ message: string; nodeId?: string; code?: string }>;
    };
