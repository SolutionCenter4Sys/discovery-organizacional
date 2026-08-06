/**
 * Tipos internos do pipeline de agentes do Fluxograma AS-IS.
 * Os tipos de domínio (ProcessFlowchart, ReviewForm, etc) ficam em
 * `@/types`; aqui ficam apenas estruturas que circulam entre agentes.
 */
import type {
  ApproverResult,
  CoherenceResult,
  ConsolidatedInput,
  ReviewForm,
} from "@/types";

export interface RawInputBundle {
  /** Q11 — descrição livre principal do processo (obrigatória para começar). */
  q11Description?: string;
  /** Q12 — dores/pain points relatados. */
  q12PainPoints?: string;
  /** Q20 — exceções declaradas na entrevista. */
  q20Exceptions?: string;
  /** Textos extraídos dos documentos vinculados ao processo. */
  documentTexts: Array<{ fileName: string; extractedText: string }>;
  /** Descrições adicionais enviadas via chat na própria tela do fluxograma. */
  freeformInputs: string[];
}

export type InputValidatorOutput = ConsolidatedInput;
export type CoherenceValidatorOutput = CoherenceResult;
export type ExceptionReviewerOutput = ReviewForm;
export type ApproverOutput = ApproverResult;

export interface MermaidGeneratorOutput {
  mermaid_definition: string;
  systems: string[];
  /**
   * JSON do React Flow já populado com source = 'ai-generated' + ai_run_id.
   * Pode ser null se a conversão falhar (não bloqueia aprovação).
   */
  reactflow_json: import("@/types").ReactFlowJson | null;
  ai_run_id: string;
  ai_model: string;
}
