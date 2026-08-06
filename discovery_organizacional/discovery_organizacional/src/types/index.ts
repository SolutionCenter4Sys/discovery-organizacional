export type CampaignStatus = "draft" | "active" | "completed" | "archived";
export type ProcessStatus = "pending" | "in_progress" | "completed";

export type PipelineStage = "identified" | "assessed" | "prioritized" | "approved" | "in_development" | "automated";

export type ProcessStage =
  | "created"
  | "mapped"
  | "assessed"
  | "prioritized"
  | "approved"
  | "in_development"
  | "automated";

export const PROCESS_STAGE_ORDER: ProcessStage[] = [
  "created",
  "mapped",
  "assessed",
  "prioritized",
  "approved",
  "in_development",
  "automated",
];

export const PROCESS_STAGE_LABELS: Record<ProcessStage, string> = {
  created: "Criado",
  mapped: "Mapeado",
  assessed: "Avaliado",
  prioritized: "Priorizado",
  approved: "Aprovado",
  in_development: "Em Desenvolvimento",
  automated: "Automatizado",
};

export type CreationMethod = "imported" | "manual" | "ai_text" | "ai_transcript" | "ai_video";
export type DiscoveryMode = "quick" | "deep" | "import";
export type ReviewStatus = "pending_review" | "manager_reviewed" | "approved" | "needs_revision";

export interface Campaign {
  id: string;
  name: string;
  area: string;
  description: string;
  status: CampaignStatus;
  slug: string | null;
  mode: DiscoveryMode;
  organization_id?: string | null;
  /** FK para catalog_areas (Phase sync campanhas ↔ catálogo). */
  catalog_area_id?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Process {
  id: string;
  campaign_id: string | null;
  area_name: string;
  sub_area_name: string;
  process_name: string;
  interviewee_name: string;
  interviewee_contact: string;
  manager_name: string;
  manager_contact: string;
  status: ProcessStatus;
  pipeline_stage: PipelineStage;
  process_stage: ProcessStage;
  creation_method: CreationMethod | null;
  discovery_mode: DiscoveryMode;
  review_status: ReviewStatus;
  reviewer_notes: string | null;
  // Per-process ROI config — overrides global defaults when set
  roi_hourly_rate_area: number | null;
  roi_hourly_rate_dev: number | null;
  roi_hours_to_build: number | null;
  roi_working_hours_month: number | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionResponse {
  id: string;
  process_id: string;
  question_number: number;
  category: string | null;
  question_key: string;
  answer: string;
  score: number | null;
  observations: string | null;
  ai_suggested_score: number | null;
  created_at: string;
}

export interface ProcessScore {
  id: string;
  process_id: string;
  stability_score: number;
  data_complexity_score: number;
  info_quality_score: number;
  bottleneck_score: number;
  technology_score: number;
  frequency_score: number;
  automation_potential: number;
  automation_coverage: "low" | "medium" | "high";
  fte_weekly: number;
  fte_annual: number;
  roi_annual: number | null;
  calculated_at: string;
}

export interface Document {
  id: string;
  process_id: string;
  file_name: string;
  file_url: string;
  extracted_text: string | null;
  uploaded_at: string;
  file_key?: string | null;
  file_size?: number | null;
  mime_type?: string | null;
}

/** Item da biblioteca de documentos (API GET /processes/[id]/documents). */
export interface ProcessDocumentListItem {
  id: string;
  file_name: string;
  uploaded_at: string;
  mime_type: string | null;
  file_size: number | null;
  has_extracted_text: boolean;
  can_download: boolean;
  file_key: string | null;
}

export interface QuickReply {
  label: string;
  value: string;
}

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: Date;
  quickReplies?: QuickReply[];
  metadata?: {
    questionNumber?: number;
    category?: string;
    suggestedScore?: number;
    isFileUpload?: boolean;
    fileName?: string;
  };
}

export type ScoreCategory =
  | "stability"
  | "data_complexity"
  | "info_quality"
  | "bottleneck"
  | "technology"
  | "frequency"
  | "business_impact";

export interface CategoryWeight {
  category: ScoreCategory;
  label: string;
  questions: number[];
  categoryWeight: number;
}

export interface BusinessImpactScores {
  timeToMarket: number;
  errorReduction: number;
  complianceRisk: number;
  customerExperience: number;
  scalability: number;
  composite: number;
}

export interface ScoringResult {
  categoryScores: Record<ScoreCategory, number>;
  automationPotential: number;
  automationCoverage: "low" | "medium" | "high";
  fteWeekly: number;
  fteAnnual: number;
  roiAnnual: number | null;
  businessImpact?: BusinessImpactScores;
  priorityScore?: number;
}

// ─── Stage History ────────────────────────────────────────────────────────────

export interface ProcessStageHistoryEntry {
  id: string;
  process_id: string;
  from_stage: ProcessStage | null;
  to_stage: ProcessStage;
  changed_by: string | null;
  /** E-mail resolvido via JOIN em users (exibição). */
  changed_by_email?: string | null;
  changed_at: string;
  note: string | null;
}

// ─── Fluxograma AS-IS (pipeline de agentes) ──────────────────────────────────

export type FlowchartStatus =
  | "insufficient"
  | "coherent"
  | "reviewing"
  | "approved"
  | "superseded";

export interface FlowchartInputSource {
  kind: "question" | "document" | "freeform";
  label: string;
}

export interface ConsolidatedInput {
  description: string;
  systems: string[];
  actors: string[];
  triggers?: string[];
  sources: FlowchartInputSource[];
}

export interface MissingAspect {
  aspect: string;
  severity: "critical" | "recommended";
  questionToUser: string;
}

/** Divergência entre documentos na mesma dimensão do processo (multi-doc). */
export interface DocumentConflict {
  aspect: string;
  fileNames: string[];
  summary: string;
  questionToUser: string;
}

export interface CoherenceResult {
  coherent: boolean;
  missingAspects: MissingAspect[];
  confidence: number;
  rationale: string;
  /** Preenchido quando múltiplos documentos contradizem a mesma dimensão. */
  documentConflicts?: DocumentConflict[];
}

export interface ReviewOption {
  id: string;
  label: string;
  implications?: string;
}

export type ReviewQuestionCategory =
  | "exception"
  | "edge_case"
  | "business_rule"
  | "system_integration"
  | "sla"
  | "actor_handoff";

export interface ReviewQuestion {
  id: string;
  category: ReviewQuestionCategory;
  prompt: string;
  rationale: string;
  options: ReviewOption[];
  allowSkip: true;
  allowCustom: true;
}

export interface ReviewForm {
  questions: ReviewQuestion[];
  estimatedRobustness: number;
}

export interface ReviewAnswer {
  questionId: string;
  optionId?: string;
  customAnswer?: string;
  skipped: boolean;
}

export interface ReviewAnswers {
  answers: ReviewAnswer[];
  additionalInfo: string;
}

export type ApproverDecision = "accept" | "needs_review" | "reject";

export interface ApproverResult {
  decision: ApproverDecision;
  rationale: string;
  newMermaid?: string;
  newSystems?: string[];
  newQuestions?: ReviewQuestion[];
  appliedPatch?: string;
}

/** Resumo leve de uma versão de fluxograma (listagem sem reactflow_json). */
export interface FlowchartVersionSummary {
  version: number;
  status: FlowchartStatus;
  source_type: "ai" | "manual" | "miro" | "file" | "legacy" | null;
  approved_at: string | null;
  created_at: string;
  edit_generation: number;
  version_change_note: string | null;
  published_by: string | null;
  published_by_email: string | null;
}

export interface ProcessFlowchart {
  id: string;
  process_id: string;
  version: number;
  status: FlowchartStatus;
  consolidated_input: ConsolidatedInput;
  coherence: CoherenceResult | null;
  review_form: ReviewForm | null;
  review_answers: ReviewAnswers | null;
  mermaid_definition: string | null;
  systems: string[];
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  /** Épico 02 — JSON do React Flow (nodes/edges/viewport). */
  reactflow_json: import("./flowchart").ReactFlowJson | null;
  /** Épico 02 — origem do fluxograma. */
  source_type: "ai" | "manual" | "miro" | "file" | "legacy";
  /** Épico 02 — metadados específicos da origem (ex.: { boardId, frameId } para Miro). */
  source_ref: Record<string, unknown> | null;
  imported_at: string | null;
  /** Épico 02 — modo de visualização ativo. */
  layout_mode: import("./flowchart").LayoutMode;
  /** Phase 3 — contador de edição in-place (autosave); incrementa a cada PUT bem-sucedido. */
  edit_generation: number;
  /** Descrição obrigatória ao publicar nova versão (gap closure 03-07). */
  version_change_note: string | null;
  /** Usuário que publicou esta versão (gap closure 03-09). */
  published_by: string | null;
  published_by_email?: string | null;
}

/** Rascunho de edição (local ou compartilhado no servidor). */
export interface FlowchartDraft {
  process_id: string;
  reactflow_json: import("./flowchart").ReactFlowJson;
  systems: string[];
  shared: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface FlowchartChatMessageMeta {
  scope: "flowchart";
  flowchart_version: number;
  agent_decision?: ApproverDecision;
}

// ─── Editor React Flow (Épico 02) ────────────────────────────────────────────
export * from "./flowchart";
export * from "./catalog";
export * from "./tokens";
