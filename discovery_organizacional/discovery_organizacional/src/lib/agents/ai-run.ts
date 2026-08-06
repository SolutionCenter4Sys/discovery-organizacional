/**
 * Utilitários de rastreabilidade IA (Feature 02.07).
 *
 * Cada execução de agente recebe um `ai_run_id` (uuid) que é propagado
 * para os campos gerados — `FlowNodeData.ai_run_id`, `FlowEdgeData` (via
 * source attribution geral) etc. Permite auditoria e diff por geração.
 */
import { randomUUID } from "node:crypto";

export interface AiRunMeta {
  /** UUID v4 desta execução de agente. */
  ai_run_id: string;
  /** Nome do modelo usado (ex.: 'gpt-4o'). */
  ai_model: string;
  /** Quando começou a execução. */
  started_at: string;
}

export const DEFAULT_AI_MODEL = "gpt-4o";

export function newAiRun(model: string = DEFAULT_AI_MODEL): AiRunMeta {
  return {
    ai_run_id: randomUUID(),
    ai_model: model,
    started_at: new Date().toISOString(),
  };
}
