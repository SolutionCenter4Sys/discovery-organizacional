/**
 * Queries do módulo Tokens (Phase 55+). Snapshot SLA usa getCatalogService (Phase 60).
 */
import { pool } from "@/lib/db/pool";
import { getOrganizationId } from "@/lib/org/context";
import { isValidUuid } from "@/lib/catalog/catalog-validators";
import { getCatalogService, listCatalogServiceChildren, isExecutableService } from "@/lib/db/catalog-services-queries";
import { computeSlaDueAt, resolveEffectiveSla } from "@/lib/catalog/sla";
import {
  isQualificationIncomplete,
  normalizeSchema,
  type QualificationAnswers,
} from "@/lib/catalog/qualification-form";
import type {
  TokensBalance,
  TokensCapacity,
  TokensDemand,
  TokensDemandStatus,
  TokensLedgerEntry,
} from "@/types/tokens";
import type { CatalogService } from "@/types/catalog";

const COMPETENCIA_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function assertCompetencia(value: string): string {
  if (!COMPETENCIA_RE.test(value)) {
    throw new Error("Competência inválida (use YYYY-MM)");
  }
  return value;
}

async function insertLedger(opts: {
  organizationId: string;
  areaId: string;
  competencia: string;
  demandId: string;
  entryType: "reserva" | "debito" | "estorno";
  amount: number;
  note?: string | null;
  createdBy?: string | null;
}): Promise<TokensLedgerEntry> {
  if (opts.amount <= 0) throw new Error("Valor do lançamento deve ser > 0");
  const { rows } = await pool.query<TokensLedgerEntry>(
    `INSERT INTO tokens_ledger
       (organization_id, area_id, competencia, demand_id, entry_type, amount, note, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING *`,
    [
      opts.organizationId,
      opts.areaId,
      opts.competencia,
      opts.demandId,
      opts.entryType,
      opts.amount,
      opts.note ?? null,
      opts.createdBy ?? null,
    ]
  );
  return rows[0];
}

// ─── Capacity ────────────────────────────────────────────────────────────────

export async function listTokensCapacity(
  filters: { competencia?: string; area_id?: string } = {},
  orgId?: string
): Promise<TokensCapacity[]> {
  const org = orgId ?? getOrganizationId();
  const clauses = ["c.organization_id = $1"];
  const values: unknown[] = [org];
  let i = 2;
  if (filters.competencia) {
    clauses.push(`c.competencia = $${i++}`);
    values.push(assertCompetencia(filters.competencia));
  }
  if (filters.area_id) {
    clauses.push(`c.area_id = $${i++}`);
    values.push(filters.area_id);
  }
  const { rows } = await pool.query<TokensCapacity>(
    `SELECT c.*, a.name AS area_name
     FROM tokens_capacity c
     LEFT JOIN catalog_areas a ON a.id = c.area_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY c.competencia DESC, a.name ASC`,
    values
  );
  return rows;
}

export async function upsertTokensCapacity(
  input: {
    area_id: string;
    competencia: string;
    capacity_tokens: number;
    headcount?: number | null;
    notes?: string | null;
  },
  orgId?: string
): Promise<TokensCapacity> {
  const org = orgId ?? getOrganizationId();
  if (!isValidUuid(input.area_id)) throw new Error("Área inválida");
  const competencia = assertCompetencia(input.competencia);
  if (input.capacity_tokens < 0) throw new Error("Capacidade inválida");

  const { rows } = await pool.query<TokensCapacity>(
    `INSERT INTO tokens_capacity
       (organization_id, area_id, competencia, capacity_tokens, headcount, notes)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (organization_id, area_id, competencia)
     DO UPDATE SET
       capacity_tokens = EXCLUDED.capacity_tokens,
       headcount = EXCLUDED.headcount,
       notes = EXCLUDED.notes,
       updated_at = now()
     RETURNING *`,
    [
      org,
      input.area_id,
      competencia,
      input.capacity_tokens,
      input.headcount ?? null,
      input.notes?.trim() || null,
    ]
  );
  return rows[0];
}

// ─── Balances (VIEW) ─────────────────────────────────────────────────────────

export async function listTokensBalances(
  filters: { competencia?: string; area_id?: string } = {},
  orgId?: string
): Promise<TokensBalance[]> {
  const org = orgId ?? getOrganizationId();
  const clauses = ["b.organization_id = $1"];
  const values: unknown[] = [org];
  let i = 2;
  if (filters.competencia) {
    clauses.push(`b.competencia = $${i++}`);
    values.push(assertCompetencia(filters.competencia));
  }
  if (filters.area_id) {
    clauses.push(`b.area_id = $${i++}`);
    values.push(filters.area_id);
  }
  const { rows } = await pool.query<Omit<TokensBalance, "overdraft"> & {
    available_tokens: number;
  }>(
    `SELECT b.*, a.name AS area_name
     FROM tokens_balances b
     LEFT JOIN catalog_areas a ON a.id = b.area_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY b.competencia DESC, a.name ASC`,
    values
  );
  return rows.map((r) => ({
    ...r,
    overdraft: r.available_tokens < 0,
  }));
}

// ─── Demands ─────────────────────────────────────────────────────────────────

export async function listTokensDemands(
  filters: { status?: TokensDemandStatus; area_id?: string; competencia?: string } = {},
  orgId?: string
): Promise<TokensDemand[]> {
  const org = orgId ?? getOrganizationId();
  const clauses = ["d.organization_id = $1"];
  const values: unknown[] = [org];
  let i = 2;
  if (filters.status) {
    clauses.push(`d.status = $${i++}`);
    values.push(filters.status);
  }
  if (filters.area_id) {
    clauses.push(`d.area_id = $${i++}`);
    values.push(filters.area_id);
  }
  if (filters.competencia) {
    clauses.push(`d.competencia = $${i++}`);
    values.push(assertCompetencia(filters.competencia));
  }
  const { rows } = await pool.query<TokensDemand>(
    `SELECT d.*, a.name AS area_name, s.nome AS service_nome
     FROM tokens_demands d
     LEFT JOIN catalog_areas a ON a.id = d.area_id
     LEFT JOIN catalog_services s ON s.id = d.service_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY d.created_at DESC`,
    values
  );
  return rows;
}

export async function createTokensDemand(
  input: {
    area_id: string;
    title: string;
    competencia: string;
    custo_tokens: number;
    service_id?: string | null;
    qualification_answers?: QualificationAnswers | null;
  },
  opts: { actorUserId?: string | null; orgId?: string } = {}
): Promise<TokensDemand> {
  const org = opts.orgId ?? getOrganizationId();
  const title = input.title?.trim();
  if (!title) throw new Error("Título é obrigatório");
  if (!isValidUuid(input.area_id)) throw new Error("Área inválida");
  const competencia = assertCompetencia(input.competencia);
  if (input.custo_tokens < 0) throw new Error("custo_tokens inválido");
  // criar NÃO gera ledger

  let service: CatalogService | null = null;
  let parent: CatalogService | null = null;
  const serviceId: string | null =
    input.service_id && isValidUuid(input.service_id) ? input.service_id : null;

  if (serviceId) {
    service = await getCatalogService(serviceId, org);
    if (!service) throw new Error("Serviço inválido");
    const kids = await listCatalogServiceChildren(service.id, org);
    if (kids.length > 0) {
      throw new Error(
        "Selecione um subserviço — o serviço pai não é debitável"
      );
    }
    if (!isExecutableService(service)) {
      throw new Error(
        "Serviço agrupador não é debitável — escolha um subserviço"
      );
    }
    if (service.parent_service_id) {
      parent = await getCatalogService(service.parent_service_id, org);
    }
  }

  const resolvedCusto =
    service?.custo_tokens ??
    parent?.custo_tokens ??
    input.custo_tokens;

  const { rows } = await pool.query<TokensDemand>(
    `INSERT INTO tokens_demands
       (organization_id, area_id, service_id, title, status, competencia, custo_tokens, created_by)
     VALUES ($1,$2,$3,$4,'criada',$5,$6,$7)
     RETURNING *`,
    [
      org,
      input.area_id,
      serviceId,
      title,
      competencia,
      resolvedCusto,
      opts.actorUserId ?? null,
    ]
  );

  let row = rows[0];
  if (service) {
    const effective = resolveEffectiveSla(service, parent);
    const schema = normalizeSchema(
      service.qualification_schema?.length
        ? service.qualification_schema
        : parent?.qualification_schema ?? []
    );
    const answers = (input.qualification_answers ?? {}) as QualificationAnswers;
    const incomplete = isQualificationIncomplete(schema, answers);

    const setParts: string[] = [];
    const values: unknown[] = [];
    let i = 1;

    if (effective) {
      const due = computeSlaDueAt(
        new Date(row.created_at),
        effective.valor,
        effective.unidade
      );
      setParts.push(
        `sla_valor = $${i++}`,
        `sla_unidade = $${i++}`,
        `sla_text = $${i++}`,
        `sla_due_at = $${i++}`
      );
      values.push(
        effective.valor,
        effective.unidade,
        effective.text,
        due.toISOString()
      );
    }

    setParts.push(
      `qualification_schema_snapshot = $${i++}::jsonb`,
      `qualification_answers = $${i++}::jsonb`,
      `qualification_incomplete = $${i++}`
    );
    values.push(JSON.stringify(schema), JSON.stringify(answers), incomplete);

    values.push(row.id, org);
    const updated = await pool.query<TokensDemand>(
      `UPDATE tokens_demands
       SET ${setParts.join(", ")}
       WHERE id = $${i++} AND organization_id = $${i}
       RETURNING *`,
      values
    );
    if (updated.rows[0]) row = updated.rows[0];
  }

  return row;
}

export async function getTokensDemand(
  id: string,
  orgId?: string
): Promise<TokensDemand | null> {
  const org = orgId ?? getOrganizationId();
  if (!isValidUuid(id)) return null;
  const { rows } = await pool.query<TokensDemand>(
    `SELECT d.*, a.name AS area_name, s.nome AS service_nome
     FROM tokens_demands d
     LEFT JOIN catalog_areas a ON a.id = d.area_id
     LEFT JOIN catalog_services s ON s.id = d.service_id
     WHERE d.id = $1 AND d.organization_id = $2`,
    [id, org]
  );
  return rows[0] ?? null;
}

/**
 * Transições FSM. Nunca bloqueia por saldo insuficiente (TOK-04).
 */
export async function transitionTokensDemand(
  id: string,
  nextStatus: TokensDemandStatus,
  opts: { actorUserId?: string | null; orgId?: string } = {}
): Promise<TokensDemand> {
  const org = opts.orgId ?? getOrganizationId();
  const demand = await getTokensDemand(id, org);
  if (!demand) throw new Error("Demanda não encontrada");

  const from = demand.status;
  const allowed: Record<TokensDemandStatus, TokensDemandStatus[]> = {
    criada: ["priorizada", "cancelada"],
    priorizada: ["executada", "cancelada"],
    executada: ["concluida", "cancelada"],
    concluida: [],
    cancelada: [],
  };
  if (!allowed[from].includes(nextStatus)) {
    throw new Error(`Transição inválida: ${from} → ${nextStatus}`);
  }

  // Ledger side-effects (append-only)
  if (from === "criada" && nextStatus === "priorizada") {
    if (demand.custo_tokens > 0) {
      await insertLedger({
        organizationId: org,
        areaId: demand.area_id,
        competencia: demand.competencia,
        demandId: demand.id,
        entryType: "reserva",
        amount: demand.custo_tokens,
        note: "Reserva na priorização",
        createdBy: opts.actorUserId,
      });
    }
  }

  if (nextStatus === "concluida") {
    if (demand.custo_tokens > 0) {
      await insertLedger({
        organizationId: org,
        areaId: demand.area_id,
        competencia: demand.competencia,
        demandId: demand.id,
        entryType: "estorno",
        amount: demand.custo_tokens,
        note: "Libera reserva na conclusão",
        createdBy: opts.actorUserId,
      });
      await insertLedger({
        organizationId: org,
        areaId: demand.area_id,
        competencia: demand.competencia,
        demandId: demand.id,
        entryType: "debito",
        amount: demand.custo_tokens,
        note: "Consumo na conclusão",
        createdBy: opts.actorUserId,
      });
    }
  }

  if (nextStatus === "cancelada" && (from === "priorizada" || from === "executada")) {
    if (demand.custo_tokens > 0) {
      await insertLedger({
        organizationId: org,
        areaId: demand.area_id,
        competencia: demand.competencia,
        demandId: demand.id,
        entryType: "estorno",
        amount: demand.custo_tokens,
        note: "Estorno por cancelamento",
        createdBy: opts.actorUserId,
      });
    }
  }

  const { rows } = await pool.query<TokensDemand>(
    `UPDATE tokens_demands SET status = $1
     WHERE id = $2 AND organization_id = $3
     RETURNING *`,
    [nextStatus, id, org]
  );
  return rows[0];
}
