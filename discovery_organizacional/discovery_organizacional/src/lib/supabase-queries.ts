/**
 * Thin client — chama as API routes server-side.
 * Mantém exatamente as mesmas assinaturas públicas de antes.
 */
import type {
  ApproverResult,
  Campaign,
  CatalogArea,
  CatalogSystem,
  CatalogResponsible,
  CatalogService,
  CatalogServiceDeliverable,
  TokensBalance,
  TokensCapacity,
  TokensDemand,
  FlowchartVersionSummary,
  Process,
  ProcessFlowchart,
  ProcessScore,
  ProcessStageHistoryEntry,
  ProcessDocumentListItem,
  QuestionResponse,
  ReviewAnswer,
} from "@/types";
import type { AutomationPrefillOutput } from "@/lib/agents/automation-prefill";
import type { ImportGraph } from "@/lib/import/types";
import type { ImportProgressEvent } from "@/lib/import/import-progress";
import {
  consumeImportNdjsonStream,
  ImportStreamError,
} from "@/lib/import/import-stream-client";

export type AutomationPrefillResult = AutomationPrefillOutput & {
  savedCount: number;
  savedQuestions: number[];
};

export interface ImportErrorDetail {
  message: string;
  nodeId?: string;
  code?: string;
}

export class ImportApiError extends Error {
  status: number;
  code?: string;
  details: ImportErrorDetail[];

  constructor(
    status: number,
    body: { error?: string; code?: string; details?: ImportErrorDetail[] } | null
  ) {
    const baseMsg = body?.error?.trim() || "Falha ao importar arquivo.";
    super(baseMsg);
    this.name = "ImportApiError";
    this.status = status;
    this.code = body?.code;
    this.details = Array.isArray(body?.details) ? body!.details! : [];
  }
}

export interface VisualImportMeta {
  method?: string;
  fileName: string;
  mimeType: string;
  ai_run_id: string;
  layoutSource: import("@/lib/import").LayoutSource;
  bboxCoverage: number;
  visionUsage?: import("@/lib/import/extractors/vision-model").VisionTokenUsage;
}

export interface VisualImportPreview {
  ok: true;
  preview: true;
  flowchart: { reactflow_json: import("@/types").ReactFlowJson; mermaid_definition: string };
  warnings?: string[];
  importGraph: ImportGraph;
  importMeta: VisualImportMeta;
}

export interface VisualImportSuccess {
  ok: true;
  flowchart: ProcessFlowchart;
  warnings?: string[];
  importMeta?: VisualImportMeta;
}

async function api<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    credentials: "include",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${path} → ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

// ─── campaigns ───────────────────────────────────────────────────────────────

export async function getCampaigns(): Promise<Campaign[]> {
  return api<Campaign[]>("/api/campaigns");
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  try {
    return await api<Campaign>(`/api/campaigns/${id}`);
  } catch {
    return null;
  }
}

export async function getCampaignBySlug(
  slug: string
): Promise<Campaign | null> {
  try {
    return await api<Campaign>(`/api/campaigns/by-slug/${slug}`);
  } catch {
    return null;
  }
}

export async function createCampaign(
  campaign: Pick<Campaign, "name" | "area" | "description"> & {
    slug?: string;
    mode?: string;
  }
): Promise<Campaign> {
  return api<Campaign>("/api/campaigns", {
    method: "POST",
    body: JSON.stringify(campaign),
  });
}

export async function updateCampaign(
  id: string,
  updates: Partial<Pick<Campaign, "name" | "area" | "description" | "status">>
): Promise<Campaign> {
  return api<Campaign>(`/api/campaigns/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function deleteCampaign(id: string): Promise<void> {
  await api<{ ok: boolean }>(`/api/campaigns/${id}`, { method: "DELETE" });
}

// ─── catalog areas ───────────────────────────────────────────────────────────

export async function getCatalogAreas(): Promise<CatalogArea[]> {
  return api<CatalogArea[]>("/api/catalog/areas");
}

export async function createCatalogArea(
  input: Pick<CatalogArea, "name"> & {
    code?: string | null;
    color?: string | null;
  }
): Promise<CatalogArea> {
  return api<CatalogArea>("/api/catalog/areas", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateCatalogArea(
  id: string,
  updates: Partial<Pick<CatalogArea, "name" | "code" | "color">>
): Promise<CatalogArea> {
  return api<CatalogArea>(`/api/catalog/areas/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function deleteCatalogArea(id: string): Promise<void> {
  await api<{ ok: boolean }>(`/api/catalog/areas/${id}`, { method: "DELETE" });
}

// ─── catalog systems ───────────────────────────────────────────────────────────

export async function getCatalogSystems(): Promise<CatalogSystem[]> {
  return api<CatalogSystem[]>("/api/catalog/systems");
}

export async function createCatalogSystem(
  input: Pick<CatalogSystem, "name" | "icon_key" | "description">
): Promise<CatalogSystem> {
  return api<CatalogSystem>("/api/catalog/systems", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateCatalogSystem(
  id: string,
  updates: Partial<Pick<CatalogSystem, "name" | "icon_key" | "description">>
): Promise<CatalogSystem> {
  return api<CatalogSystem>(`/api/catalog/systems/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function deleteCatalogSystem(id: string): Promise<void> {
  await api<{ ok: boolean }>(`/api/catalog/systems/${id}`, { method: "DELETE" });
}

export interface CatalogSystemUsageRow {
  id: string;
  name: string;
  icon_key: string;
  description: string;
  process_count: number;
  processes: { id: string; name: string }[];
}

export async function getCatalogSystemsUsage(): Promise<CatalogSystemUsageRow[]> {
  return api<CatalogSystemUsageRow[]>("/api/catalog/systems/usage");
}

export type CatalogResponsibleRow = CatalogResponsible & {
  area_name?: string | null;
  area_color?: string | null;
};

export async function getCatalogResponsibles(
  areaId?: string
): Promise<CatalogResponsibleRow[]> {
  const qs = areaId ? `?area_id=${encodeURIComponent(areaId)}` : "";
  return api<CatalogResponsibleRow[]>(`/api/catalog/responsibles${qs}`);
}

// ─── catalog services ────────────────────────────────────────────────────────

export interface CatalogServiceListFilters {
  area_id?: string;
  tipo_servico?: string;
  complexidade?: "P" | "M" | "G";
  ativo?: boolean;
  q?: string;
  parent_id?: string;
  roots_only?: boolean;
}

export async function getCatalogServices(
  filters: CatalogServiceListFilters = {}
): Promise<CatalogService[]> {
  const sp = new URLSearchParams();
  if (filters.area_id) sp.set("area_id", filters.area_id);
  if (filters.tipo_servico) sp.set("tipo_servico", filters.tipo_servico);
  if (filters.complexidade) sp.set("complexidade", filters.complexidade);
  if (filters.ativo !== undefined) sp.set("ativo", String(filters.ativo));
  if (filters.q) sp.set("q", filters.q);
  if (filters.parent_id) sp.set("parent_id", filters.parent_id);
  if (filters.roots_only) sp.set("roots_only", "true");
  const qs = sp.toString();
  return api<CatalogService[]>(
    `/api/catalog/services${qs ? `?${qs}` : ""}`
  );
}

export async function createCatalogService(
  input: Partial<CatalogService> & {
    area_id: string;
    tipo_servico: string;
    nome: string;
    system_ids?: string[];
    process_ids?: string[];
    as_group?: boolean;
  }
): Promise<CatalogService> {
  return api<CatalogService>("/api/catalog/services", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateCatalogService(
  id: string,
  updates: Partial<CatalogService> & {
    system_ids?: string[];
    process_ids?: string[];
  }
): Promise<CatalogService> {
  return api<CatalogService>(`/api/catalog/services/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function deleteCatalogService(id: string): Promise<void> {
  await api<{ ok: boolean }>(`/api/catalog/services/${id}`, {
    method: "DELETE",
  });
}

export async function getCatalogDeliverables(
  serviceId: string
): Promise<CatalogServiceDeliverable[]> {
  return api(`/api/catalog/services/${serviceId}/deliverables`);
}

export async function createCatalogDeliverable(
  serviceId: string,
  input: Partial<CatalogServiceDeliverable> & { nome: string }
): Promise<CatalogServiceDeliverable> {
  return api(`/api/catalog/services/${serviceId}/deliverables`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateCatalogDeliverable(
  serviceId: string,
  deliverableId: string,
  updates: Partial<CatalogServiceDeliverable>
): Promise<CatalogServiceDeliverable> {
  return api(
    `/api/catalog/services/${serviceId}/deliverables/${deliverableId}`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    }
  );
}

export async function deleteCatalogDeliverable(
  serviceId: string,
  deliverableId: string
): Promise<void> {
  await api(
    `/api/catalog/services/${serviceId}/deliverables/${deliverableId}`,
    { method: "DELETE" }
  );
}

export async function reorderCatalogDeliverables(
  serviceId: string,
  orderedIds: string[]
): Promise<CatalogServiceDeliverable[]> {
  return api(`/api/catalog/services/${serviceId}/deliverables`, {
    method: "POST",
    body: JSON.stringify({ ordered_ids: orderedIds }),
  });
}

// ─── tokens module ───────────────────────────────────────────────────────────

export async function getTokensCapacity(filters?: {
  competencia?: string;
  area_id?: string;
}): Promise<TokensCapacity[]> {
  const sp = new URLSearchParams();
  if (filters?.competencia) sp.set("competencia", filters.competencia);
  if (filters?.area_id) sp.set("area_id", filters.area_id);
  const qs = sp.toString();
  return api(`/api/tokens/capacity${qs ? `?${qs}` : ""}`);
}

export async function upsertTokensCapacity(input: {
  area_id: string;
  competencia: string;
  capacity_tokens: number;
  headcount?: number | null;
  notes?: string | null;
}): Promise<TokensCapacity> {
  return api("/api/tokens/capacity", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getTokensBalances(filters?: {
  competencia?: string;
  area_id?: string;
}): Promise<TokensBalance[]> {
  const sp = new URLSearchParams();
  if (filters?.competencia) sp.set("competencia", filters.competencia);
  if (filters?.area_id) sp.set("area_id", filters.area_id);
  const qs = sp.toString();
  return api(`/api/tokens/balances${qs ? `?${qs}` : ""}`);
}

export async function getTokensDemands(filters?: {
  status?: string;
  area_id?: string;
  competencia?: string;
}): Promise<TokensDemand[]> {
  const sp = new URLSearchParams();
  if (filters?.status) sp.set("status", filters.status);
  if (filters?.area_id) sp.set("area_id", filters.area_id);
  if (filters?.competencia) sp.set("competencia", filters.competencia);
  const qs = sp.toString();
  return api(`/api/tokens/demands${qs ? `?${qs}` : ""}`);
}

export async function createTokensDemand(input: {
  title: string;
  area_id: string;
  competencia: string;
  custo_tokens: number;
  service_id?: string | null;
  qualification_answers?: Record<
    string,
    string | number | boolean | null
  > | null;
}): Promise<TokensDemand> {
  return api("/api/tokens/demands", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function transitionTokensDemand(
  id: string,
  status: string
): Promise<TokensDemand> {
  return api(`/api/tokens/demands/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function createCatalogResponsible(
  input: Pick<CatalogResponsible, "name"> & {
    email?: string | null;
    area_id?: string | null;
  }
): Promise<CatalogResponsible> {
  return api<CatalogResponsible>("/api/catalog/responsibles", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateCatalogResponsible(
  id: string,
  updates: Partial<Pick<CatalogResponsible, "name" | "email" | "area_id">>
): Promise<CatalogResponsible> {
  return api<CatalogResponsible>(`/api/catalog/responsibles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function deleteCatalogResponsible(id: string): Promise<void> {
  await api<{ ok: boolean }>(`/api/catalog/responsibles/${id}`, {
    method: "DELETE",
  });
}

// ─── processes ───────────────────────────────────────────────────────────────

export async function getProcesses(): Promise<
  (Process & { scores: ProcessScore | null })[]
> {
  return api<(Process & { scores: ProcessScore | null })[]>("/api/processes");
}

export async function getProcessesByCampaign(
  campaignId: string
): Promise<(Process & { scores: ProcessScore | null })[]> {
  return api<(Process & { scores: ProcessScore | null })[]>(
    `/api/processes/by-campaign/${campaignId}`
  );
}

export async function getProcess(
  id: string
): Promise<(Process & { scores: ProcessScore | null }) | null> {
  try {
    return await api<Process & { scores: ProcessScore | null }>(
      `/api/processes/${id}`
    );
  } catch {
    return null;
  }
}

export async function createProcess(
  process: Pick<Process, "campaign_id" | "process_name">
): Promise<Process> {
  return api<Process>("/api/processes", {
    method: "POST",
    body: JSON.stringify(process),
  });
}

export async function createProcessesBatch(
  campaignId: string,
  processNames: string[]
): Promise<Process[]> {
  return api<Process[]>("/api/processes/batch", {
    method: "POST",
    body: JSON.stringify({ campaignId, processNames }),
  });
}

export async function updateProcess(
  id: string,
  updates: Partial<Process>
): Promise<Process> {
  return api<Process>(`/api/processes/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export async function deleteProcess(id: string): Promise<void> {
  await api<{ ok: boolean }>(`/api/processes/${id}`, { method: "DELETE" });
}

// ─── responses ───────────────────────────────────────────────────────────────

export async function getResponses(
  processId: string
): Promise<QuestionResponse[]> {
  return api<QuestionResponse[]>(`/api/responses/${processId}`);
}

export async function upsertResponse(
  response: Pick<
    QuestionResponse,
    | "process_id"
    | "question_number"
    | "category"
    | "question_key"
    | "answer"
    | "score"
    | "observations"
    | "ai_suggested_score"
  >
): Promise<QuestionResponse> {
  return api<QuestionResponse>("/api/responses/upsert", {
    method: "POST",
    body: JSON.stringify(response),
  });
}

// ─── scores ──────────────────────────────────────────────────────────────────

export async function upsertScore(
  score: Omit<ProcessScore, "id" | "calculated_at">
): Promise<ProcessScore> {
  return api<ProcessScore>("/api/scores/upsert", {
    method: "POST",
    body: JSON.stringify(score),
  });
}

// ─── dashboard ───────────────────────────────────────────────────────────────

export async function getDashboardStats(): Promise<{
  totalProcesses: number;
  completedProcesses: number;
  totalFteAnnual: number;
  totalRoiAnnual: number;
  processes: (Process & { scores: ProcessScore | null })[];
}> {
  return api("/api/dashboard");
}

export async function getResponseCounts(): Promise<Record<string, number>> {
  return api<Record<string, number>>("/api/dashboard/response-counts");
}

// ─── chat messages ───────────────────────────────────────────────────────────

export async function getChatMessageCounts(): Promise<Record<string, number>> {
  return api<Record<string, number>>("/api/chat-messages/counts");
}

// ─── Lanes (Feature 02.06) ─────────────────────────────────────────────────
export async function listFlowLanes(
  processId: string
): Promise<import("@/types").FlowLane[]> {
  return api(`/api/processes/${processId}/flowchart/lanes`);
}

export async function createFlowLane(
  processId: string,
  body: {
    label: string;
    area_id?: string | null;
    order_index?: number;
    height_px?: number;
    lane_type?: import("@/types").LaneType;
  }
): Promise<import("@/types").FlowLane> {
  return api(`/api/processes/${processId}/flowchart/lanes`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateFlowLane(
  processId: string,
  laneId: string,
  body: {
    label?: string;
    order_index?: number;
    height_px?: number;
    lane_type?: import("@/types").LaneType;
    area_id?: string | null;
  }
): Promise<import("@/types").FlowLane> {
  return api(`/api/processes/${processId}/flowchart/lanes/${laneId}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function deleteFlowLane(
  processId: string,
  laneId: string
): Promise<{ ok: true }> {
  return api(`/api/processes/${processId}/flowchart/lanes/${laneId}`, {
    method: "DELETE",
  });
}

export async function patchFlowchartLayoutMode(
  processId: string,
  layout_mode: import("@/types").LayoutMode
): Promise<ProcessFlowchart> {
  return api(`/api/processes/${processId}/flowchart/view-mode`, {
    method: "PATCH",
    body: JSON.stringify({ layout_mode }),
  });
}

// ─── Miro (Feature 02.08) ──────────────────────────────────────────────────
export interface MiroStatusResponse {
  configured: boolean;
  authenticated: boolean;
  teamId?: string | null;
  disabled?: boolean;
  beta?: boolean;
  message?: string;
}

export async function getMiroStatus(): Promise<MiroStatusResponse> {
  return api<MiroStatusResponse>("/api/miro/status");
}

export async function importMiroFrame(
  processId: string,
  body: { boardId: string; frameId: string; applyAutoLayout?: boolean }
): Promise<{ flowchart: ProcessFlowchart; warnings: string[] }> {
  return api(`/api/processes/${processId}/flowchart/import-miro`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// ─── Comentários em nós (Feature 02.03) ────────────────────────────────────
export async function listFlowComments(
  processId: string
): Promise<import("@/types").FlowNodeComment[]> {
  return api(`/api/processes/${processId}/flowchart/comments`);
}

export async function createFlowComment(
  processId: string,
  input: {
    node_id: string | null;
    text: string;
    type?: import("@/types").CommentType | null;
    references_jsonb?: import("@/types").FlowReference[];
  }
): Promise<import("@/types").FlowNodeComment> {
  return api(`/api/processes/${processId}/flowchart/comments`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateFlowComment(
  processId: string,
  commentId: string,
  patch: {
    text?: string;
    type?: import("@/types").CommentType | null;
    references_jsonb?: import("@/types").FlowReference[];
  }
): Promise<import("@/types").FlowNodeComment> {
  return api(
    `/api/processes/${processId}/flowchart/comments/${commentId}`,
    {
      method: "PUT",
      body: JSON.stringify(patch),
    }
  );
}

export async function deleteFlowComment(
  processId: string,
  commentId: string
): Promise<{ ok: true }> {
  return api(
    `/api/processes/${processId}/flowchart/comments/${commentId}`,
    { method: "DELETE" }
  );
}

export interface FlowchartReviewStats {
  ai_unreviewed: number;
  total: number;
}

/**
 * Estatísticas de autoria por processo (Feature 02.07).
 * Usado para filtros "mostrar só não revisado" no dashboard.
 */
export async function getFlowchartReviewStats(): Promise<
  Record<string, FlowchartReviewStats>
> {
  return api<Record<string, FlowchartReviewStats>>(
    "/api/flowchart/review-stats"
  );
}

export interface ChatMessageRow {
  id: string;
  process_id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export async function getChatMessages(processId: string): Promise<ChatMessageRow[]> {
  return api<ChatMessageRow[]>(`/api/chat-messages/${processId}`);
}

export async function saveChatMessage(message: {
  process_id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await api("/api/chat-messages", {
    method: "POST",
    body: JSON.stringify(message),
  });
}

// ─── Fluxograma AS-IS (pipeline de agentes) ──────────────────────────────────

export async function getFlowchart(
  processId: string
): Promise<ProcessFlowchart | null> {
  return api<ProcessFlowchart | null>(
    `/api/processes/${processId}/flowchart`
  );
}

export async function listFlowchartVersions(
  processId: string
): Promise<FlowchartVersionSummary[]> {
  return api<FlowchartVersionSummary[]>(
    `/api/processes/${processId}/flowchart/versions`
  );
}

export async function getFlowchartVersion(
  processId: string,
  version: number
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/versions/${version}`
  );
}

export async function getFlowchartDraft(
  processId: string
): Promise<{ draft: import("@/types").FlowchartDraft | null }> {
  return api<{ draft: import("@/types").FlowchartDraft | null }>(
    `/api/processes/${processId}/flowchart/draft`
  );
}

export async function saveFlowchartDraft(
  processId: string,
  body: {
    reactflow_json: import("@/types").ReactFlowJson;
    systems?: string[];
    shared?: boolean;
  }
): Promise<import("@/types").FlowchartDraft> {
  return api<import("@/types").FlowchartDraft>(
    `/api/processes/${processId}/flowchart/draft`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    }
  );
}

export async function publishFlowchartVersion(
  processId: string,
  body: {
    reactflow_json: import("@/types").ReactFlowJson;
    systems?: string[];
    version_change_note: string;
    expected_generation?: number;
  }
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/publish`,
    {
      method: "POST",
      body: JSON.stringify(body),
    }
  );
}

export async function validateFlowchartInput(
  processId: string,
  freeformInputs: string[] = []
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/validate-input`,
    {
      method: "POST",
      body: JSON.stringify({ freeformInputs }),
    }
  );
}

export interface FlowchartFromDocsPreview {
  step: "preview";
  consolidated_input: import("@/types").ConsolidatedInput;
  documentCount: number;
}

export interface FlowchartFromDocsGenerateResult {
  step: "generate";
  flowchart: ProcessFlowchart;
}

export async function previewFlowchartFromDocs(
  processId: string
): Promise<FlowchartFromDocsPreview> {
  return api<FlowchartFromDocsPreview>(
    `/api/processes/${processId}/flowchart/generate-from-docs`,
    {
      method: "POST",
      body: JSON.stringify({ step: "preview" }),
    }
  );
}

export async function generateFlowchartFromDocs(
  processId: string,
  body: {
    consolidatedInput: import("@/types").ConsolidatedInput;
    confirmOverwrite?: boolean;
  }
): Promise<FlowchartFromDocsGenerateResult> {
  return api<FlowchartFromDocsGenerateResult>(
    `/api/processes/${processId}/flowchart/generate-from-docs`,
    {
      method: "POST",
      body: JSON.stringify({
        step: "generate",
        consolidatedInput: body.consolidatedInput,
        confirmOverwrite: body.confirmOverwrite,
      }),
    }
  );
}

/**
 * Bootstrap human-first: cria uma versão `approved` vazia ou migra a versão
 * ativa em estado pré-aprovação para `approved`. Idempotente.
 */
export async function startBlankFlowchart(
  processId: string
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/start-blank`,
    { method: "POST" }
  );
}

export async function generateFlowchartReview(
  processId: string
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/review`,
    { method: "POST" }
  );
}

export async function approveFlowchart(
  processId: string,
  payload: { answers: ReviewAnswer[]; additionalInfo: string }
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/approve`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export interface FlowchartChatTurn {
  decision: ApproverResult;
  flowchart: ProcessFlowchart;
}

export async function sendFlowchartChat(
  processId: string,
  message: string
): Promise<FlowchartChatTurn> {
  return api<FlowchartChatTurn>(
    `/api/processes/${processId}/flowchart/chat`,
    {
      method: "POST",
      body: JSON.stringify({ message }),
    }
  );
}

export interface FlowchartChatRow {
  id: string;
  process_id: string;
  role: "user" | "assistant";
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export async function getFlowchartChat(
  processId: string
): Promise<FlowchartChatRow[]> {
  return api<FlowchartChatRow[]>(
    `/api/processes/${processId}/flowchart/chat`
  );
}

/**
 * Atualiza campos auxiliares (description/actors/systems/triggers) da versão
 * ativa do fluxograma (Feature 02.02). Não cria nova versão.
 */
export async function patchFlowchartFields(
  processId: string,
  patch: {
    description?: string;
    actors?: string[];
    systems?: string[];
    triggers?: string[];
  }
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/fields`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
}

export async function saveReactflowJson(
  processId: string,
  json: import("@/types").ReactFlowJson,
  options?: { createVersion?: boolean; systems?: string[] }
): Promise<ProcessFlowchart> {
  const qs = options?.createVersion ? "?createVersion=true" : "";
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/reactflow${qs}`,
    {
      method: "PUT",
      body: JSON.stringify({
        reactflow_json: json,
        systems: options?.systems,
      }),
    }
  );
}

export async function migrateFlowchartToReactflow(
  processId: string
): Promise<
  | ProcessFlowchart
  | { flowchart: ProcessFlowchart; warnings: string[] }
> {
  return api(`/api/processes/${processId}/flowchart/migrate`, {
    method: "POST",
  });
}

export async function relayoutFlowchart(
  processId: string,
  direction: "TB" | "LR" | "BT" | "RL" = "LR"
): Promise<ProcessFlowchart> {
  return api<ProcessFlowchart>(
    `/api/processes/${processId}/flowchart/layout`,
    {
      method: "POST",
      body: JSON.stringify({ direction }),
    }
  );
}

export async function uploadFlowchartDocument(
  processId: string,
  file: File,
  options?: { onProgress?: (event: ImportProgressEvent) => void }
): Promise<
  | VisualImportPreview
  | { ok: true; file_name: string; length: number }
> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(
    `/api/processes/${processId}/flowchart/upload-document?stream=1`,
    { method: "POST", body: formData, credentials: "include" }
  );
  try {
    return await consumeImportNdjsonStream<
      VisualImportPreview | { ok: true; file_name: string; length: number }
    >(res, options?.onProgress);
  } catch (err) {
    if (err instanceof ImportStreamError) {
      throw new ImportApiError(422, {
        error: err.message,
        code: err.code,
        details: err.details,
      });
    }
    throw err;
  }
}

export async function applyVisualImport(
  processId: string,
  body: { importGraph: ImportGraph; fileName: string; importMeta: VisualImportMeta }
): Promise<VisualImportSuccess> {
  const res = await fetch(
    `/api/processes/${processId}/flowchart/upload-document/apply`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as
      | { error?: string; code?: string; details?: ImportErrorDetail[] }
      | null;
    throw new ImportApiError(res.status, errBody ?? { error: res.statusText });
  }

  return (await res.json()) as VisualImportSuccess;
}

export async function updateProcessStageHttp(
  processId: string,
  stage: string,
  note?: string,
  allowSkip?: boolean
): Promise<import("@/types").Process> {
  return api<import("@/types").Process>(
    `/api/processes/${processId}/stage`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage, note, allowSkip }),
    }
  );
}

export async function getProcessStageHistory(
  processId: string
): Promise<ProcessStageHistoryEntry[]> {
  return api<ProcessStageHistoryEntry[]>(
    `/api/processes/${processId}/stage`
  );
}

export async function triggerAutomationPrefill(
  processId: string
): Promise<AutomationPrefillResult> {
  return api<AutomationPrefillResult>(
    `/api/processes/${processId}/automation-prefill`,
    { method: "POST" }
  );
}

export type { ProcessDocumentListItem };

export async function getProcessDocumentsLibrary(
  processId: string
): Promise<ProcessDocumentListItem[]> {
  return api<ProcessDocumentListItem[]>(
    `/api/processes/${processId}/documents`
  );
}

export interface DocumentDownloadUrlResult {
  url: string;
  expiresAt: string;
}

export async function downloadProcessDocument(
  processId: string,
  docId: string,
  fileName: string
): Promise<void> {
  const res = await fetch(
    `/api/processes/${processId}/documents/${docId}/file`,
    { credentials: "include" }
  );

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error ?? `Download falhou (${res.status})`);
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const { url } = (await res.json()) as DocumentDownloadUrlResult;
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function getDocumentDownloadUrl(
  processId: string,
  docId: string
): Promise<DocumentDownloadUrlResult> {
  return api<DocumentDownloadUrlResult>(
    `/api/processes/${processId}/documents/${docId}/file`
  );
}

export interface ReanalyzeDocumentResult {
  file_name: string;
  prefill_count: number;
}

export async function reanalyzeProcessDocument(
  processId: string,
  docId: string
): Promise<ReanalyzeDocumentResult> {
  return api<ReanalyzeDocumentResult>(
    `/api/processes/${processId}/documents/${docId}/reanalyze`,
    { method: "POST" }
  );
}
