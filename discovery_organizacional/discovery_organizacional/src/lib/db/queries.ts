import { pool } from "./pool";
import { getOrganizationId } from "@/lib/org/context";
import { ensureCatalogAreaForCampaignName } from "@/lib/db/catalog-queries";
import type {
  Campaign,
  Process,
  ProcessScore,
  ProcessStageHistoryEntry,
  QuestionResponse,
} from "@/types";

// ─── helpers ─────────────────────────────────────────────────────────────────

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") +
    "-" +
    Math.random().toString(36).substring(2, 8)
  );
}

function attachScore(
  row: Record<string, unknown>
): Process & { scores: ProcessScore | null } {
  const typed = row as unknown as Process & { scores: ProcessScore | null };
  const { scores, ...process } = typed;
  return { ...(process as Process), scores: scores ?? null };
}

// ─── column whitelists (PLAT-07 / D-21) ─────────────────────────────────────

export const ALLOWED_CAMPAIGN_COLUMNS = new Set([
  "name",
  "area",
  "description",
  "status",
  "catalog_area_id",
] as const);

export const ALLOWED_PROCESS_COLUMNS = new Set([
  "campaign_id",
  "area_name",
  "sub_area_name",
  "process_name",
  "interviewee_name",
  "interviewee_contact",
  "manager_name",
  "manager_contact",
  "status",
  "pipeline_stage",
  "process_stage",
  "creation_method",
  "discovery_mode",
  "review_status",
  "reviewer_notes",
  "roi_hourly_rate_area",
  "roi_hourly_rate_dev",
  "roi_hours_to_build",
  "roi_working_hours_month",
] as const);

export function pickAllowedUpdates<T extends string>(
  body: Record<string, unknown> | null | undefined,
  allowed: Set<T>
): Partial<Record<T, unknown>> {
  if (!body || typeof body !== "object") return {};
  const sanitized: Partial<Record<T, unknown>> = {};
  for (const [key, val] of Object.entries(body)) {
    if (allowed.has(key as T) && val !== undefined) {
      sanitized[key as T] = val;
    }
  }
  return sanitized;
}

// ─── campaigns ───────────────────────────────────────────────────────────────

export async function getCampaigns(): Promise<Campaign[]> {
  const orgId = getOrganizationId();
  const { rows } = await pool.query<Campaign>(
    `SELECT * FROM campaigns
     WHERE organization_id = $1 OR organization_id IS NULL
     ORDER BY created_at DESC`,
    [orgId]
  );
  return rows;
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  const orgId = getOrganizationId();
  const { rows } = await pool.query<Campaign>(
    `SELECT * FROM campaigns
     WHERE id = $1 AND (organization_id = $2 OR organization_id IS NULL)`,
    [id, orgId]
  );
  return rows[0] ?? null;
}

export async function getCampaignBySlug(
  slug: string
): Promise<Campaign | null> {
  const { rows } = await pool.query<Campaign>(
    `SELECT * FROM campaigns WHERE slug = $1`,
    [slug]
  );
  return rows[0] ?? null;
}

export async function createCampaign(
  campaign: Pick<Campaign, "name" | "area" | "description"> & {
    slug?: string;
    mode?: string;
  }
): Promise<Campaign> {
  const slug = campaign.slug || slugify(campaign.name);
  const org = getOrganizationId();
  const catalogAreaId = await ensureCatalogAreaForCampaignName(
    campaign.name || campaign.area,
    org
  );
  const { rows } = await pool.query<Campaign>(
    `INSERT INTO campaigns (name, area, description, slug, mode, organization_id, catalog_area_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      campaign.name,
      campaign.area,
      campaign.description,
      slug,
      campaign.mode ?? "deep",
      org,
      catalogAreaId,
    ]
  );
  return rows[0];
}

export async function updateCampaign(
  id: string,
  updates: Partial<
    Pick<Campaign, "name" | "area" | "description" | "status" | "catalog_area_id">
  >
): Promise<Campaign> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  const nextName = updates.name?.trim();
  const nextArea = updates.area?.trim();
  if (nextName || nextArea) {
    const org = getOrganizationId();
    const catalogAreaId = await ensureCatalogAreaForCampaignName(
      nextName || nextArea || "",
      org
    );
    updates = { ...updates, catalog_area_id: catalogAreaId };
  }

  for (const [key, val] of Object.entries(updates)) {
    if (!(ALLOWED_CAMPAIGN_COLUMNS as Set<string>).has(key) || val === undefined) {
      continue;
    }
    fields.push(`${key} = $${i++}`);
    values.push(val);
  }
  if (fields.length === 0) {
    const { rows } = await pool.query<Campaign>(
      `SELECT * FROM campaigns WHERE id = $1`,
      [id]
    );
    return rows[0];
  }
  values.push(id);
  const { rows } = await pool.query<Campaign>(
    `UPDATE campaigns SET ${fields.join(", ")}, updated_at = now() WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0];
}

export async function deleteCampaign(id: string): Promise<void> {
  await pool.query(`DELETE FROM campaigns WHERE id = $1`, [id]);
}

// ─── processes ───────────────────────────────────────────────────────────────

const PROCESS_WITH_SCORES_SQL = `
  SELECT p.*,
    COALESCE(NULLIF(p.area_name, ''), c.name) AS area_name,
    row_to_json(s.*) AS scores
  FROM processes p
  LEFT JOIN scores s ON s.process_id = p.id
  LEFT JOIN campaigns c ON c.id = p.campaign_id
`;

export async function getProcesses(): Promise<
  (Process & { scores: ProcessScore | null })[]
> {
  const { rows } = await pool.query(
    `${PROCESS_WITH_SCORES_SQL} ORDER BY p.created_at DESC`
  );
  return rows.map(attachScore);
}

export async function getProcessesByCampaign(
  campaignId: string
): Promise<(Process & { scores: ProcessScore | null })[]> {
  const { rows } = await pool.query(
    `${PROCESS_WITH_SCORES_SQL} WHERE p.campaign_id = $1 ORDER BY p.created_at DESC`,
    [campaignId]
  );
  return rows.map(attachScore);
}

export async function getProcess(
  id: string
): Promise<(Process & { scores: ProcessScore | null }) | null> {
  const { rows } = await pool.query(
    `${PROCESS_WITH_SCORES_SQL} WHERE p.id = $1`,
    [id]
  );
  return rows[0] ? attachScore(rows[0]) : null;
}

export async function createProcess(
  process: Partial<Pick<Process, "campaign_id">> & Pick<Process, "process_name"> & {
    creation_method?: string;
    process_stage?: string;
    createdByUserId?: string | null;
  }
): Promise<Process> {
  const { rows } = await pool.query<Process>(
    `INSERT INTO processes (campaign_id, process_name, creation_method, process_stage)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      process.campaign_id || null,
      process.process_name,
      process.creation_method ?? null,
      process.process_stage ?? "created",
    ]
  );
  const created = rows[0];
  if (process.createdByUserId) {
    await recordProcessCreated(created.id, process.createdByUserId);
  }
  return created;
}

/** Registra criação do processo no histórico de stage (autoria do analista logado). */
export async function recordProcessCreated(
  processId: string,
  userId: string
): Promise<void> {
  await pool.query(
    `INSERT INTO process_stage_history (process_id, from_stage, to_stage, changed_by, note)
     VALUES ($1, NULL, 'created', $2, 'Processo criado')`,
    [processId, userId]
  );
}

export async function createProcessesBatch(
  campaignId: string,
  processNames: string[]
): Promise<Process[]> {
  if (!processNames.length) return [];
  const placeholders = processNames
    .map((_, i) => `($1, $${i + 2})`)
    .join(", ");
  const { rows } = await pool.query<Process>(
    `INSERT INTO processes (campaign_id, process_name)
     VALUES ${placeholders}
     RETURNING *`,
    [campaignId, ...processNames]
  );
  return rows;
}

export async function updateProcess(
  id: string,
  updates: Partial<Process>
): Promise<Process> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [key, val] of Object.entries(updates)) {
    if (!(ALLOWED_PROCESS_COLUMNS as Set<string>).has(key) || val === undefined) {
      continue;
    }
    fields.push(`${key} = $${i++}`);
    values.push(val);
  }
  if (fields.length === 0) {
    const { rows } = await pool.query<Process>(
      `SELECT * FROM processes WHERE id = $1`,
      [id]
    );
    return rows[0];
  }
  values.push(id);
  const { rows } = await pool.query<Process>(
    `UPDATE processes SET ${fields.join(", ")}, updated_at = now() WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0];
}

export async function deleteProcess(id: string): Promise<void> {
  await pool.query(`DELETE FROM processes WHERE id = $1`, [id]);
}

// ─── responses ───────────────────────────────────────────────────────────────

export async function getResponses(
  processId: string
): Promise<QuestionResponse[]> {
  const { rows } = await pool.query<QuestionResponse>(
    `SELECT * FROM responses WHERE process_id = $1 ORDER BY question_number`,
    [processId]
  );
  return rows;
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
  const { rows } = await pool.query<QuestionResponse>(
    `INSERT INTO responses
       (process_id, question_number, category, question_key, answer, score, observations, ai_suggested_score)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (process_id, question_number)
     DO UPDATE SET
       category          = EXCLUDED.category,
       question_key      = EXCLUDED.question_key,
       answer            = EXCLUDED.answer,
       score             = EXCLUDED.score,
       observations      = EXCLUDED.observations,
       ai_suggested_score = EXCLUDED.ai_suggested_score
     RETURNING *`,
    [
      response.process_id,
      response.question_number,
      response.category,
      response.question_key,
      response.answer,
      response.score,
      response.observations,
      response.ai_suggested_score,
    ]
  );
  return rows[0];
}

// ─── scores ──────────────────────────────────────────────────────────────────

export async function upsertScore(
  score: Omit<ProcessScore, "id" | "calculated_at">
): Promise<ProcessScore> {
  const { rows } = await pool.query<ProcessScore>(
    `INSERT INTO scores
       (process_id, stability_score, data_complexity_score, info_quality_score,
        bottleneck_score, technology_score, frequency_score, automation_potential,
        automation_coverage, fte_weekly, fte_annual, roi_annual,
        business_impact_score, time_to_market_score, error_reduction_score,
        compliance_risk_score, customer_experience_score, scalability_score, priority_score)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
     ON CONFLICT (process_id)
     DO UPDATE SET
       stability_score          = EXCLUDED.stability_score,
       data_complexity_score    = EXCLUDED.data_complexity_score,
       info_quality_score       = EXCLUDED.info_quality_score,
       bottleneck_score         = EXCLUDED.bottleneck_score,
       technology_score         = EXCLUDED.technology_score,
       frequency_score          = EXCLUDED.frequency_score,
       automation_potential     = EXCLUDED.automation_potential,
       automation_coverage      = EXCLUDED.automation_coverage,
       fte_weekly               = EXCLUDED.fte_weekly,
       fte_annual               = EXCLUDED.fte_annual,
       roi_annual               = EXCLUDED.roi_annual,
       business_impact_score    = EXCLUDED.business_impact_score,
       time_to_market_score     = EXCLUDED.time_to_market_score,
       error_reduction_score    = EXCLUDED.error_reduction_score,
       compliance_risk_score    = EXCLUDED.compliance_risk_score,
       customer_experience_score = EXCLUDED.customer_experience_score,
       scalability_score        = EXCLUDED.scalability_score,
       priority_score           = EXCLUDED.priority_score,
       calculated_at            = now()
     RETURNING *`,
    [
      score.process_id,
      score.stability_score,
      score.data_complexity_score,
      score.info_quality_score,
      score.bottleneck_score,
      score.technology_score,
      score.frequency_score,
      score.automation_potential,
      score.automation_coverage,
      score.fte_weekly,
      score.fte_annual,
      score.roi_annual ?? null,
      (score as Record<string, unknown>).business_impact_score ?? null,
      (score as Record<string, unknown>).time_to_market_score ?? null,
      (score as Record<string, unknown>).error_reduction_score ?? null,
      (score as Record<string, unknown>).compliance_risk_score ?? null,
      (score as Record<string, unknown>).customer_experience_score ?? null,
      (score as Record<string, unknown>).scalability_score ?? null,
      (score as Record<string, unknown>).priority_score ?? null,
    ]
  );
  return rows[0];
}

// ─── dashboard ───────────────────────────────────────────────────────────────

export async function getDashboardStats(): Promise<{
  totalProcesses: number;
  completedProcesses: number;
  totalFteAnnual: number;
  totalRoiAnnual: number;
  processes: (Process & { scores: ProcessScore | null })[];
}> {
  const processes = await getProcesses();
  const completed = processes.filter((p) => p.status === "completed");
  let totalFte = 0;
  let totalRoi = 0;
  for (const p of processes) {
    if (p.scores) {
      totalFte += Number(p.scores.fte_annual) || 0;
      totalRoi += Number(p.scores.roi_annual) || 0;
    }
  }
  return {
    totalProcesses: processes.length,
    completedProcesses: completed.length,
    totalFteAnnual: totalFte,
    totalRoiAnnual: totalRoi,
    processes,
  };
}

export async function getResponseCounts(): Promise<Record<string, number>> {
  const { rows } = await pool.query<{ process_id: string; cnt: string }>(
    `SELECT process_id, COUNT(*)::text AS cnt FROM responses GROUP BY process_id`
  );
  const counts: Record<string, number> = {};
  for (const row of rows) {
    counts[row.process_id] = Number(row.cnt);
  }
  return counts;
}

// ─── chat messages ───────────────────────────────────────────────────────────

export async function getChatMessages(processId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM chat_messages WHERE process_id = $1 ORDER BY created_at ASC`,
    [processId]
  );
  return rows;
}

export async function getChatMessageCounts(): Promise<Record<string, number>> {
  const { rows } = await pool.query<{ process_id: string; cnt: string }>(
    `SELECT process_id, COUNT(*)::text AS cnt FROM chat_messages GROUP BY process_id`
  );
  const counts: Record<string, number> = {};
  for (const row of rows) {
    counts[row.process_id] = Number(row.cnt);
  }
  return counts;
}

export async function saveChatMessage(message: {
  process_id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await pool.query(
    `INSERT INTO chat_messages (process_id, role, content, metadata)
     VALUES ($1, $2, $3, $4)`,
    [message.process_id, message.role, message.content, message.metadata ?? null]
  );
}

// ─── process stage ────────────────────────────────────────────────────────────

const VALID_STAGES = [
  "created",
  "mapped",
  "assessed",
  "prioritized",
  "approved",
  "in_development",
  "automated",
] as const;

type ValidStage = (typeof VALID_STAGES)[number];

const STAGE_INDEX: Record<ValidStage, number> = Object.fromEntries(
  VALID_STAGES.map((s, i) => [s, i])
) as Record<ValidStage, number>;

function isValidStage(s: string): s is ValidStage {
  return (VALID_STAGES as readonly string[]).includes(s);
}

export class StageTransitionError extends Error {
  constructor(
    public readonly from: string,
    public readonly to: string
  ) {
    super(`Transição inválida: ${from} → ${to}`);
  }
}

export async function updateProcessStage(
  processId: string,
  newStage: string,
  userId?: string | null,
  note?: string | null,
  allowSkip = false
): Promise<Process> {
  if (!isValidStage(newStage)) {
    throw new Error(`Estágio inválido: ${newStage}`);
  }

  const current = await getProcess(processId);
  if (!current) throw new Error(`Processo não encontrado: ${processId}`);

  const currentStage = (current.process_stage ?? "created") as string;

  if (isValidStage(currentStage) && !allowSkip) {
    const fromIdx = STAGE_INDEX[currentStage];
    const toIdx = STAGE_INDEX[newStage];
    if (toIdx > fromIdx + 1 && toIdx !== fromIdx) {
      throw new StageTransitionError(currentStage, newStage);
    }
  }

  // Record history entry
  await pool.query(
    `INSERT INTO process_stage_history (process_id, from_stage, to_stage, changed_by, note)
     VALUES ($1, $2, $3, $4, $5)`,
    [processId, isValidStage(currentStage) ? currentStage : null, newStage, userId ?? null, note ?? null]
  );

  const { rows } = await pool.query<Process>(
    `UPDATE processes SET process_stage = $1, updated_at = now() WHERE id = $2 RETURNING *`,
    [newStage, processId]
  );
  return rows[0];
}

export async function getStageHistory(
  processId: string
): Promise<ProcessStageHistoryEntry[]> {
  const { rows } = await pool.query<ProcessStageHistoryEntry>(
    `SELECT h.id, h.process_id, h.from_stage, h.to_stage, h.changed_by,
            h.changed_at, h.note, u.email AS changed_by_email
     FROM process_stage_history h
     LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.process_id = $1
     ORDER BY h.changed_at ASC`,
    [processId]
  );
  return rows;
}

export async function promoteProcessToMapped(
  processId: string,
  userId: string | null,
  note: string
): Promise<Process | null> {
  const process = await getProcess(processId);
  if (!process) return null;

  const currentStage = (process.process_stage ?? "created") as string;
  if (
    isValidStage(currentStage) &&
    STAGE_INDEX[currentStage] >= STAGE_INDEX.mapped
  ) {
    return process;
  }

  return updateProcessStage(processId, "mapped", userId, note, true);
}

export async function appendStageAuditEntry(
  processId: string,
  userId: string | null,
  note: string
): Promise<void> {
  const process = await getProcess(processId);
  if (!process) return;

  const stage = process.process_stage ?? "created";
  await pool.query(
    `INSERT INTO process_stage_history (process_id, from_stage, to_stage, changed_by, note)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      processId,
      isValidStage(stage) ? stage : null,
      isValidStage(stage) ? stage : null,
      userId ?? null,
      note,
    ]
  );
}
