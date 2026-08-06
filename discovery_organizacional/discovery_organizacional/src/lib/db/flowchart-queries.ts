import { pool } from "./pool";
import { migrateReactFlowJson } from "@/lib/flowchart/migrate-reactflow-json";
import type {
  ConsolidatedInput,
  CoherenceResult,
  FlowchartDraft,
  FlowchartStatus,
  FlowchartVersionSummary,
  LayoutMode,
  ProcessFlowchart,
  ReactFlowJson,
  ReviewAnswers,
  ReviewForm,
} from "@/types";

export type FlowchartSourceType = "ai" | "manual" | "miro" | "file" | "legacy";

/**
 * Linha bruta da tabela process_flowcharts; o pg já converte JSONB em objeto.
 */
type Row = {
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
  reactflow_json: ReactFlowJson | null;
  source_type: FlowchartSourceType | null;
  source_ref: Record<string, unknown> | null;
  imported_at: string | null;
  layout_mode: LayoutMode | null;
  edit_generation: number;
  version_change_note: string | null;
  published_by: string | null;
};

type RowWithAuthor = Row & {
  published_by_email?: string | null;
};

/** Lançado quando expected_generation não coincide com edit_generation atual. */
export class StaleGenerationError extends Error {
  readonly currentGeneration: number;
  readonly currentFlowchart: ProcessFlowchart;

  constructor(currentFlowchart: ProcessFlowchart) {
    super("Stale generation");
    this.name = "StaleGenerationError";
    this.currentGeneration = currentFlowchart.edit_generation;
    this.currentFlowchart = currentFlowchart;
  }
}

function toProcessFlowchart(row: RowWithAuthor): ProcessFlowchart {
  return {
    id: row.id,
    process_id: row.process_id,
    version: row.version,
    status: row.status,
    consolidated_input: row.consolidated_input ?? {
      description: "",
      systems: [],
      actors: [],
      sources: [],
    },
    coherence: row.coherence,
    review_form: row.review_form,
    review_answers: row.review_answers,
    mermaid_definition: row.mermaid_definition,
    systems: row.systems ?? [],
    approved_at: row.approved_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    reactflow_json: row.reactflow_json
      ? migrateReactFlowJson(row.reactflow_json)
      : row.reactflow_json,
    source_type: row.source_type ?? "ai",
    source_ref: row.source_ref,
    imported_at: row.imported_at,
    layout_mode: row.layout_mode ?? "flow",
    edit_generation: row.edit_generation ?? 0,
    version_change_note: row.version_change_note ?? null,
    published_by: row.published_by ?? null,
    published_by_email: row.published_by_email ?? null,
  };
}

/** Versão ativa (não-superseded) — usada como fonte de verdade na UI. */
export async function getCurrentFlowchart(
  processId: string
): Promise<ProcessFlowchart | null> {
  const { rows } = await pool.query<Row>(
    `SELECT * FROM process_flowcharts
     WHERE process_id = $1
       AND status <> 'superseded'
     ORDER BY version DESC
     LIMIT 1`,
    [processId]
  );
  return rows[0] ? toProcessFlowchart(rows[0]) : null;
}

export async function getFlowchartByVersion(
  processId: string,
  version: number
): Promise<ProcessFlowchart | null> {
  const { rows } = await pool.query<RowWithAuthor>(
    `SELECT pf.*, u.email AS published_by_email
       FROM process_flowcharts pf
       LEFT JOIN users u ON u.id = pf.published_by
      WHERE pf.process_id = $1 AND pf.version = $2`,
    [processId, version]
  );
  return rows[0] ? toProcessFlowchart(rows[0]) : null;
}

type VersionSummaryRow = {
  version: number;
  status: FlowchartStatus;
  source_type: FlowchartSourceType | null;
  approved_at: string | null;
  created_at: string;
  edit_generation: number;
  version_change_note: string | null;
  published_by: string | null;
  published_by_email: string | null;
};

/** Lista metadados de todas as versões do processo (sem reactflow_json). */
export async function listFlowchartVersions(
  processId: string
): Promise<FlowchartVersionSummary[]> {
  const { rows } = await pool.query<VersionSummaryRow>(
    `SELECT pf.version, pf.status, pf.source_type, pf.approved_at, pf.created_at,
            pf.edit_generation, pf.version_change_note, pf.published_by,
            u.email AS published_by_email
       FROM process_flowcharts pf
       LEFT JOIN users u ON u.id = pf.published_by
      WHERE pf.process_id = $1
      ORDER BY pf.version DESC`,
    [processId]
  );
  return rows.map((row) => ({
    version: row.version,
    status: row.status,
    source_type: row.source_type,
    approved_at: row.approved_at,
    created_at: row.created_at,
    edit_generation: row.edit_generation ?? 0,
    version_change_note: row.version_change_note,
    published_by: row.published_by,
    published_by_email: row.published_by_email,
  }));
}

async function nextVersion(processId: string): Promise<number> {
  const { rows } = await pool.query<{ next: number }>(
    `SELECT COALESCE(MAX(version), 0) + 1 AS next
       FROM process_flowcharts
      WHERE process_id = $1`,
    [processId]
  );
  return rows[0]?.next ?? 1;
}

export interface AppendVersionInput {
  process_id: string;
  status: FlowchartStatus;
  consolidated_input: ConsolidatedInput;
  coherence?: CoherenceResult | null;
  review_form?: ReviewForm | null;
  review_answers?: ReviewAnswers | null;
  mermaid_definition?: string | null;
  systems?: string[];
  approved?: boolean;
  reactflow_json?: ReactFlowJson | null;
  source_type?: FlowchartSourceType;
  source_ref?: Record<string, unknown> | null;
  imported_at?: string | null;
  layout_mode?: LayoutMode;
  version_change_note?: string | null;
  published_by?: string | null;
}

/**
 * Cria uma nova versão. Marca a versão ativa anterior como `superseded` na mesma
 * transação para satisfazer o índice único parcial.
 */
export async function appendFlowchartVersion(
  input: AppendVersionInput
): Promise<ProcessFlowchart> {
  // O wrapper não expõe transação multi-statement; a janela entre marcar como
  // superseded e inserir a nova versão é protegida pelo UNIQUE índice parcial,
  // que falha se houver corrida (caller pode retentar).
  const version = await nextVersion(input.process_id);

  await pool.query(
    `UPDATE process_flowcharts
        SET status = 'superseded',
            updated_at = now()
      WHERE process_id = $1
        AND status <> 'superseded'`,
    [input.process_id]
  );

  const { rows } = await pool.query<Row>(
    `INSERT INTO process_flowcharts (
       process_id,
       version,
       status,
       consolidated_input,
       coherence,
       review_form,
       review_answers,
       mermaid_definition,
       systems,
       approved_at,
       reactflow_json,
       source_type,
       source_ref,
       imported_at,
       layout_mode,
       version_change_note,
       published_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     RETURNING *`,
    [
      input.process_id,
      version,
      input.status,
      input.consolidated_input,
      input.coherence ?? null,
      input.review_form ?? null,
      input.review_answers ?? null,
      input.mermaid_definition ?? null,
      input.systems ?? [],
      input.approved ? new Date().toISOString() : null,
      input.reactflow_json ?? null,
      input.source_type ?? "ai",
      input.source_ref ?? null,
      input.imported_at ?? null,
      input.layout_mode ?? "flow",
      input.version_change_note ?? null,
      input.published_by ?? null,
    ]
  );

  return toProcessFlowchart(rows[0]);
}

/**
 * Atualiza in-place a versão ativa (sem versionar). Útil para evoluções
 * incrementais dentro do mesmo ciclo, ex.: salvar review_form antes de aprovar.
 */
export interface UpdateActiveInput {
  process_id: string;
  status?: FlowchartStatus;
  consolidated_input?: ConsolidatedInput;
  coherence?: CoherenceResult | null;
  review_form?: ReviewForm | null;
  review_answers?: ReviewAnswers | null;
  mermaid_definition?: string | null;
  systems?: string[];
  approved?: boolean;
  reactflow_json?: ReactFlowJson | null;
  source_type?: FlowchartSourceType;
  source_ref?: Record<string, unknown> | null;
  layout_mode?: LayoutMode;
  /** Quando informado, valida concorrência e incrementa edit_generation no UPDATE. */
  expected_generation?: number;
}

export async function updateActiveFlowchart(
  input: UpdateActiveInput
): Promise<ProcessFlowchart | null> {
  if (input.expected_generation !== undefined) {
    const current = await getCurrentFlowchart(input.process_id);
    if (!current) return null;
    if (input.expected_generation !== current.edit_generation) {
      throw new StaleGenerationError(current);
    }
  }

  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  const set = (k: string, v: unknown) => {
    fields.push(`${k} = $${i++}`);
    values.push(v);
  };

  if (input.expected_generation !== undefined) {
    fields.push("edit_generation = edit_generation + 1");
  }

  if (input.status !== undefined) set("status", input.status);
  if (input.consolidated_input !== undefined)
    set("consolidated_input", input.consolidated_input);
  if (input.coherence !== undefined) set("coherence", input.coherence);
  if (input.review_form !== undefined) set("review_form", input.review_form);
  if (input.review_answers !== undefined)
    set("review_answers", input.review_answers);
  if (input.mermaid_definition !== undefined)
    set("mermaid_definition", input.mermaid_definition);
  if (input.systems !== undefined) set("systems", input.systems);
  if (input.approved) set("approved_at", new Date().toISOString());
  if (input.reactflow_json !== undefined)
    set("reactflow_json", input.reactflow_json);
  if (input.source_type !== undefined) set("source_type", input.source_type);
  if (input.source_ref !== undefined) set("source_ref", input.source_ref);
  if (input.layout_mode !== undefined) set("layout_mode", input.layout_mode);

  if (fields.length === 0) {
    return getCurrentFlowchart(input.process_id);
  }

  values.push(input.process_id);

  const { rows } = await pool.query<Row>(
    `UPDATE process_flowcharts
        SET ${fields.join(", ")}
      WHERE process_id = $${i}
        AND status <> 'superseded'
      RETURNING *`,
    values
  );
  return rows[0] ? toProcessFlowchart(rows[0]) : null;
}

/**
 * Mensagens do chat interativo: reaproveita chat_messages com
 * metadata.scope = 'flowchart' e metadata.flowchart_version = N.
 */
export interface FlowchartChatRow {
  id: string;
  process_id: string;
  role: "user" | "assistant";
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export async function loadFlowchartChat(
  processId: string,
  version: number
): Promise<FlowchartChatRow[]> {
  const { rows } = await pool.query<FlowchartChatRow>(
    `SELECT id, process_id, role, content, metadata, created_at
       FROM chat_messages
      WHERE process_id = $1
        AND metadata ->> 'scope' = 'flowchart'
        AND (metadata ->> 'flowchart_version')::int = $2
      ORDER BY created_at ASC`,
    [processId, version]
  );
  return rows;
}

export async function saveFlowchartChatMessage(message: {
  process_id: string;
  role: "user" | "assistant";
  content: string;
  flowchart_version: number;
  extraMeta?: Record<string, unknown>;
}): Promise<void> {
  const metadata = {
    scope: "flowchart" as const,
    flowchart_version: message.flowchart_version,
    ...(message.extraMeta ?? {}),
  };
  await pool.query(
    `INSERT INTO chat_messages (process_id, role, content, metadata)
     VALUES ($1, $2, $3, $4)`,
    [message.process_id, message.role, message.content, metadata]
  );
}

// ─── Helpers usados pelo pipeline para coletar inputs ───────────────────────

export interface DocumentExtract {
  file_name: string;
  extracted_text: string;
}

export async function getProcessDocuments(
  processId: string
): Promise<DocumentExtract[]> {
  const { rows } = await pool.query<{
    file_name: string;
    extracted_text: string | null;
  }>(
    `SELECT file_name, extracted_text
       FROM documents
      WHERE process_id = $1
      ORDER BY uploaded_at ASC`,
    [processId]
  );
  return rows
    .filter((r) => r.extracted_text?.trim())
    .map((r) => ({
      file_name: r.file_name,
      extracted_text: r.extracted_text as string,
    }));
}

export async function getResponseAnswer(
  processId: string,
  questionNumber: number
): Promise<string | null> {
  const { rows } = await pool.query<{ answer: string }>(
    `SELECT answer FROM responses
      WHERE process_id = $1 AND question_number = $2
      LIMIT 1`,
    [processId, questionNumber]
  );
  const answer = rows[0]?.answer?.trim();
  return answer ? answer : null;
}

/**
 * Conta processos com conteúdo IA não revisado (Feature 02.07).
 * Usa o `reactflow_json` quando disponível; processos sem reactflow_json
 * são contados como "0 não revisados" (não atrapalha o filtro).
 *
 * Retorna mapa { process_id: { ai_unreviewed_count, total } } para a UI
 * decidir quem destacar.
 */
export async function getFlowchartReviewStats(): Promise<
  Record<string, { ai_unreviewed: number; total: number }>
> {
  const { rows } = await pool.query<{
    process_id: string;
    reactflow_json: import("@/types").ReactFlowJson | null;
  }>(
    `SELECT process_id, reactflow_json
       FROM process_flowcharts
      WHERE status = 'approved'`
  );

  const result: Record<string, { ai_unreviewed: number; total: number }> = {};
  for (const row of rows) {
    if (!row.reactflow_json) {
      result[row.process_id] = { ai_unreviewed: 0, total: 0 };
      continue;
    }
    let unreviewed = 0;
    let total = 0;
    for (const n of row.reactflow_json.nodes) {
      total += 1;
      if (n.data?.source === "ai-generated") unreviewed += 1;
    }
    for (const e of row.reactflow_json.edges) {
      total += 1;
      if (e.data?.source === "ai-generated") unreviewed += 1;
    }
    result[row.process_id] = { ai_unreviewed: unreviewed, total };
  }
  return result;
}

export async function insertDocument(input: {
  process_id: string;
  file_name: string;
  extracted_text: string;
  file_url?: string;
  file_key?: string;
  file_size?: number;
  mime_type?: string;
}): Promise<void> {
  await pool.query(
    `INSERT INTO documents (
       process_id, file_name, file_url, extracted_text,
       file_key, file_size, mime_type
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (process_id, file_name)
     DO UPDATE SET extracted_text = EXCLUDED.extracted_text,
                   file_key       = COALESCE(EXCLUDED.file_key, documents.file_key),
                   file_size      = COALESCE(EXCLUDED.file_size, documents.file_size),
                   mime_type      = COALESCE(EXCLUDED.mime_type, documents.mime_type),
                   uploaded_at    = now()`,
    [
      input.process_id,
      input.file_name,
      input.file_url ?? "",
      input.extracted_text,
      input.file_key ?? null,
      input.file_size ?? null,
      input.mime_type ?? null,
    ]
  );
}

type DraftRow = {
  process_id: string;
  reactflow_json: ReactFlowJson;
  systems: string[];
  shared: boolean;
  updated_by: string | null;
  updated_at: string;
};

function toFlowchartDraft(row: DraftRow): FlowchartDraft {
  return {
    process_id: row.process_id,
    reactflow_json: row.reactflow_json,
    systems: row.systems ?? [],
    shared: row.shared,
    updated_by: row.updated_by,
    updated_at: row.updated_at,
  };
}

export async function getFlowchartDraft(
  processId: string
): Promise<FlowchartDraft | null> {
  const { rows } = await pool.query<DraftRow>(
    `SELECT process_id, reactflow_json, systems, shared, updated_by, updated_at
       FROM flowchart_drafts
      WHERE process_id = $1`,
    [processId]
  );
  return rows[0] ? toFlowchartDraft(rows[0]) : null;
}

export async function upsertFlowchartDraft(input: {
  process_id: string;
  reactflow_json: ReactFlowJson;
  systems?: string[];
  shared?: boolean;
  updated_by?: string | null;
}): Promise<FlowchartDraft> {
  const { rows } = await pool.query<DraftRow>(
    `INSERT INTO flowchart_drafts (
       process_id, reactflow_json, systems, shared, updated_by, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (process_id)
     DO UPDATE SET
       reactflow_json = EXCLUDED.reactflow_json,
       systems = EXCLUDED.systems,
       shared = EXCLUDED.shared,
       updated_by = EXCLUDED.updated_by,
       updated_at = now()
     RETURNING process_id, reactflow_json, systems, shared, updated_by, updated_at`,
    [
      input.process_id,
      input.reactflow_json,
      input.systems ?? [],
      input.shared ?? false,
      input.updated_by ?? null,
    ]
  );
  return toFlowchartDraft(rows[0]);
}

export async function deleteFlowchartDraft(processId: string): Promise<void> {
  await pool.query(`DELETE FROM flowchart_drafts WHERE process_id = $1`, [
    processId,
  ]);
}
