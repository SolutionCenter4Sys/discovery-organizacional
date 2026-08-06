/**
 * CRUD catálogo de serviços (Phase 52 — CAT-01..06).
 */
import { pool } from "./pool";
import { getOrganizationId } from "@/lib/org/context";
import { isTokensModuleEnabled } from "@/lib/tokens/feature";
import { SLA_UNIDADES } from "@/lib/catalog/sla";
import {
  normalizeSchema,
  schemaToPerguntasLabels,
} from "@/lib/catalog/qualification-form";
import { syncServiceSearchIndex } from "@/lib/catalog/sync-service-search-index";
import type {
  CatalogService,
  CatalogServiceAuditAction,
  CatalogServiceComplexity,
  CatalogSlaUnidade,
  QualificationField,
} from "@/types/catalog";
import { isValidUuid } from "@/lib/catalog/catalog-validators";

const COMPLEXIDADES = new Set<CatalogServiceComplexity>(["P", "M", "G"]);
const SLA_UNIDADE_SET = new Set<string>(SLA_UNIDADES);

const COMPLEXIDADE_LABELS: Record<CatalogServiceComplexity, string> = {
  P: "Pequena",
  M: "Média",
  G: "Grande",
};

const ALLOWED_UPDATE_COLUMNS = new Set([
  "area_id",
  "tipo_servico",
  "nome",
  "descricao",
  "entregavel_valor",
  "custo_tokens",
  "complexidade",
  "complexidade_label",
  "frases_gatilho",
  "perguntas_qualificacao",
  "parametros",
  "entregaveis_totais",
  "sla_text",
  "sla_valor",
  "sla_unidade",
  "qualification_schema",
  "parent_service_id",
  "ativo",
]);

export interface CatalogServiceListFilters {
  area_id?: string;
  tipo_servico?: string;
  complexidade?: CatalogServiceComplexity;
  ativo?: boolean;
  q?: string;
  /** Phase 63 — filhos de um pai. */
  parent_id?: string;
  /** Phase 63 — só raízes (sem pai). */
  roots_only?: boolean;
}

export interface CreateCatalogServiceInput {
  area_id: string;
  tipo_servico: string;
  nome: string;
  descricao?: string;
  entregavel_valor?: string | null;
  custo_tokens?: number | null;
  /** null = agrupador (só raiz). Omitido em folha → default M. */
  complexidade?: CatalogServiceComplexity | null;
  complexidade_label?: string | null;
  frases_gatilho?: string[];
  perguntas_qualificacao?: string[];
  parametros?: unknown;
  entregaveis_totais?: unknown;
  sla_text?: string | null;
  sla_valor?: number | null;
  sla_unidade?: CatalogSlaUnidade | null;
  qualification_schema?: QualificationField[] | unknown;
  parent_service_id?: string | null;
  /** true = raiz agrupadora (complexidade null). */
  as_group?: boolean;
  ativo?: boolean;
  system_ids?: string[];
  process_ids?: string[];
}

export type UpdateCatalogServiceInput = Partial<CreateCatalogServiceInput>;

export interface CatalogServiceMutationOptions {
  actorUserId?: string | null;
  orgId?: string;
}

/** Omite/nulifica custo_tokens quando módulo Tokens está OFF. */
export function stripTokensFields<T extends { custo_tokens?: number | null }>(
  service: T
): T {
  if (isTokensModuleEnabled()) return service;
  const { custo_tokens: _omit, ...rest } = service as T & {
    custo_tokens?: number | null;
  };
  return { ...rest, custo_tokens: null } as T;
}

function normalizeComplexity(
  value: string | undefined | null
): CatalogServiceComplexity {
  const c = (value ?? "M").toUpperCase() as CatalogServiceComplexity;
  if (!COMPLEXIDADES.has(c)) {
    throw new Error("Complexidade inválida (use P, M ou G)");
  }
  return c;
}

/** Resolve complexidade create: group → null; child → P/M/G; leaf → default M. */
function resolveCreateComplexity(
  input: CreateCatalogServiceInput,
  parentId: string | null
): { complexidade: CatalogServiceComplexity | null; label: string | null } {
  if (parentId) {
    const complexidade = normalizeComplexity(input.complexidade);
    return {
      complexidade,
      label:
        input.complexidade_label?.trim() || COMPLEXIDADE_LABELS[complexidade],
    };
  }
  if (input.as_group === true || input.complexidade === null) {
    return { complexidade: null, label: null };
  }
  const complexidade = normalizeComplexity(input.complexidade);
  return {
    complexidade,
    label:
      input.complexidade_label?.trim() || COMPLEXIDADE_LABELS[complexidade],
  };
}

export async function listCatalogServiceChildren(
  parentId: string,
  orgId?: string
): Promise<CatalogService[]> {
  if (!isValidUuid(parentId)) return [];
  return listCatalogServices({ parent_id: parentId, ativo: true }, orgId);
}

/** Serviço executável: tem P/M/G (folha ou raiz standalone). */
export function isExecutableService(service: CatalogService): boolean {
  return service.complexidade != null;
}

/** Par tipado: ambos null OK; senão valor>0 + unidade R-01. */
export function normalizeSlaPair(input: {
  sla_valor?: number | null;
  sla_unidade?: string | null;
}): { sla_valor: number | null; sla_unidade: CatalogSlaUnidade | null } {
  const rawValor = input.sla_valor;
  const rawUnidade = input.sla_unidade;
  const valorEmpty =
    rawValor === null || rawValor === undefined || (rawValor as unknown) === "";
  const unidadeEmpty =
    rawUnidade === null ||
    rawUnidade === undefined ||
    String(rawUnidade).trim() === "";

  if (valorEmpty && unidadeEmpty) {
    return { sla_valor: null, sla_unidade: null };
  }
  if (valorEmpty || unidadeEmpty) {
    throw new Error(
      "Informe valor e unidade do SLA juntos, ou deixe ambos em branco."
    );
  }
  const valor = Number(rawValor);
  if (!Number.isInteger(valor) || valor <= 0) {
    throw new Error(
      "O valor do SLA deve ser um número inteiro maior que zero."
    );
  }
  const unidade = String(rawUnidade).trim();
  if (!SLA_UNIDADE_SET.has(unidade)) {
    throw new Error("Selecione uma unidade de SLA válida.");
  }
  return { sla_valor: valor, sla_unidade: unidade as CatalogSlaUnidade };
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => String(v).trim())
    .filter((v) => v.length > 0);
}

async function insertAudit(params: {
  organizationId: string;
  serviceId: string;
  actorUserId?: string | null;
  action: CatalogServiceAuditAction;
  before: unknown;
  after: unknown;
}): Promise<void> {
  await pool.query(
    `INSERT INTO catalog_service_audit
       (organization_id, service_id, actor_user_id, action, before_json, after_json)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
    [
      params.organizationId,
      params.serviceId,
      params.actorUserId ?? null,
      params.action,
      params.before === null || params.before === undefined
        ? null
        : JSON.stringify(params.before),
      params.after === null || params.after === undefined
        ? null
        : JSON.stringify(params.after),
    ]
  );
}

async function loadLinkIds(
  serviceId: string
): Promise<{ system_ids: string[]; process_ids: string[] }> {
  const [systems, processes] = await Promise.all([
    pool.query<{ system_id: string }>(
      `SELECT system_id FROM catalog_service_systems WHERE service_id = $1`,
      [serviceId]
    ),
    pool.query<{ process_id: string }>(
      `SELECT process_id FROM catalog_service_processes WHERE service_id = $1`,
      [serviceId]
    ),
  ]);
  return {
    system_ids: systems.rows.map((r) => r.system_id),
    process_ids: processes.rows.map((r) => r.process_id),
  };
}

async function replaceSystemLinks(
  serviceId: string,
  systemIds: string[] | undefined,
  orgId: string
): Promise<void> {
  if (systemIds === undefined) return;
  const ids = [...new Set(systemIds.filter((id) => isValidUuid(id)))];
  await pool.query(
    `DELETE FROM catalog_service_systems WHERE service_id = $1`,
    [serviceId]
  );
  for (const systemId of ids) {
    const { rowCount } = await pool.query(
      `INSERT INTO catalog_service_systems (service_id, system_id)
       SELECT $1, s.id FROM catalog_systems s
       WHERE s.id = $2 AND s.organization_id = $3
       ON CONFLICT DO NOTHING`,
      [serviceId, systemId, orgId]
    );
    if (!rowCount) {
      throw new Error(`Sistema inválido ou de outra organização: ${systemId}`);
    }
  }
}

async function replaceProcessLinks(
  serviceId: string,
  processIds: string[] | undefined
): Promise<void> {
  if (processIds === undefined) return;
  const ids = [...new Set(processIds.filter((id) => isValidUuid(id)))];
  await pool.query(
    `DELETE FROM catalog_service_processes WHERE service_id = $1`,
    [serviceId]
  );
  for (const processId of ids) {
    const { rowCount } = await pool.query(
      `INSERT INTO catalog_service_processes (service_id, process_id)
       SELECT $1, p.id FROM processes p WHERE p.id = $2
       ON CONFLICT DO NOTHING`,
      [serviceId, processId]
    );
    if (!rowCount) {
      throw new Error(`Processo inválido: ${processId}`);
    }
  }
}

async function hydrateService(
  row: CatalogService
): Promise<CatalogService> {
  const links = await loadLinkIds(row.id);
  return stripTokensFields({ ...row, ...links });
}

export async function listCatalogServices(
  filters: CatalogServiceListFilters = {},
  orgId?: string
): Promise<CatalogService[]> {
  const org = orgId ?? getOrganizationId();
  const clauses = ["s.organization_id = $1"];
  const values: unknown[] = [org];
  let i = 2;

  if (filters.area_id) {
    clauses.push(`s.area_id = $${i++}`);
    values.push(filters.area_id);
  }
  if (filters.tipo_servico) {
    clauses.push(`s.tipo_servico = $${i++}`);
    values.push(filters.tipo_servico);
  }
  if (filters.complexidade) {
    clauses.push(`s.complexidade = $${i++}`);
    values.push(normalizeComplexity(filters.complexidade));
  }
  if (filters.parent_id) {
    clauses.push(`s.parent_service_id = $${i++}`);
    values.push(filters.parent_id);
  }
  if (filters.roots_only) {
    clauses.push(`s.parent_service_id IS NULL`);
  }
  if (filters.ativo !== undefined) {
    clauses.push(`s.ativo = $${i++}`);
    values.push(filters.ativo);
  }
  if (filters.q?.trim()) {
    clauses.push(
      `(s.nome ILIKE $${i} OR s.descricao ILIKE $${i} OR s.tipo_servico ILIKE $${i})`
    );
    values.push(`%${filters.q.trim()}%`);
    i++;
  }

  const { rows } = await pool.query<CatalogService>(
    `SELECT s.*, a.name AS area_name
     FROM catalog_services s
     LEFT JOIN catalog_areas a ON a.id = s.area_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY s.nome ASC`,
    values
  );

  const hydrated: CatalogService[] = [];
  for (const row of rows) {
    hydrated.push(await hydrateService(row));
  }
  return hydrated;
}

export async function getCatalogService(
  id: string,
  orgId?: string
): Promise<CatalogService | null> {
  const org = orgId ?? getOrganizationId();
  if (!isValidUuid(id)) return null;
  const { rows } = await pool.query<CatalogService>(
    `SELECT s.*, a.name AS area_name
     FROM catalog_services s
     LEFT JOIN catalog_areas a ON a.id = s.area_id
     WHERE s.id = $1 AND s.organization_id = $2`,
    [id, org]
  );
  if (!rows[0]) return null;
  return hydrateService(rows[0]);
}

export async function createCatalogService(
  input: CreateCatalogServiceInput,
  opts: CatalogServiceMutationOptions = {}
): Promise<CatalogService> {
  const org = opts.orgId ?? getOrganizationId();
  const nome = input.nome?.trim();
  if (!nome) throw new Error("Nome é obrigatório");
  const tipo = input.tipo_servico?.trim();
  if (!tipo) throw new Error("Tipo de serviço é obrigatório");
  if (!input.area_id || !isValidUuid(input.area_id)) {
    throw new Error("Área é obrigatória");
  }

  const sla = normalizeSlaPair({
    sla_valor: input.sla_valor,
    sla_unidade: input.sla_unidade,
  });

  const areaCheck = await pool.query(
    `SELECT 1 FROM catalog_areas WHERE id = $1 AND organization_id = $2`,
    [input.area_id, org]
  );
  if (!areaCheck.rowCount) throw new Error("Área inválida");

  let parentId: string | null = null;
  if (input.parent_service_id) {
    if (!isValidUuid(input.parent_service_id)) {
      throw new Error("Serviço pai inválido");
    }
    const parent = await getCatalogService(input.parent_service_id, org);
    if (!parent) throw new Error("Serviço pai inválido");
    if (parent.parent_service_id) {
      throw new Error("Hierarquia limitada a 1 nível");
    }
    if (parent.area_id !== input.area_id) {
      throw new Error("Subserviço deve pertencer à mesma área do pai");
    }
    parentId = parent.id;
  }

  const { complexidade, label: complexidadeLabel } = resolveCreateComplexity(
    input,
    parentId
  );

  const custoTokens = isTokensModuleEnabled()
    ? input.custo_tokens ?? null
    : null;

  const qualSchema = normalizeSchema(input.qualification_schema ?? []);
  const perguntas = qualSchema.length
    ? schemaToPerguntasLabels(qualSchema)
    : normalizeStringArray(input.perguntas_qualificacao);

  const { rows } = await pool.query<CatalogService>(
    `INSERT INTO catalog_services (
       organization_id, area_id, tipo_servico, nome, descricao,
       entregavel_valor, custo_tokens, complexidade, complexidade_label,
       frases_gatilho, perguntas_qualificacao, parametros, entregaveis_totais,
       sla_text, sla_valor, sla_unidade, qualification_schema,
       parent_service_id, ativo
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,$17::jsonb,$18,$19
     )
     RETURNING *`,
    [
      org,
      input.area_id,
      tipo,
      nome,
      input.descricao?.trim() ?? "",
      input.entregavel_valor?.trim() || null,
      custoTokens,
      complexidade,
      complexidadeLabel,
      normalizeStringArray(input.frases_gatilho),
      perguntas,
      JSON.stringify(input.parametros ?? []),
      JSON.stringify(input.entregaveis_totais ?? []),
      input.sla_text?.trim() || null,
      sla.sla_valor,
      sla.sla_unidade,
      JSON.stringify(qualSchema),
      parentId,
      input.ativo !== false,
    ]
  );

  const created = rows[0];
  await replaceSystemLinks(created.id, input.system_ids ?? [], org);
  await replaceProcessLinks(created.id, input.process_ids ?? []);

  if (parentId) {
    await pool.query(
      `UPDATE catalog_services
       SET complexidade = NULL, complexidade_label = NULL
       WHERE id = $1 AND organization_id = $2 AND parent_service_id IS NULL`,
      [parentId, org]
    );
    const parent = await getCatalogService(parentId, org);
    if (parent) await syncServiceSearchIndex(parent);
  }

  const full = await getCatalogService(created.id, org);
  if (!full) throw new Error("Falha ao carregar serviço criado");

  await insertAudit({
    organizationId: org,
    serviceId: full.id,
    actorUserId: opts.actorUserId,
    action: "create",
    before: null,
    after: full,
  });

  await syncServiceSearchIndex(full);

  return full;
}

export async function updateCatalogService(
  id: string,
  updates: UpdateCatalogServiceInput,
  opts: CatalogServiceMutationOptions = {}
): Promise<CatalogService | null> {
  const org = opts.orgId ?? getOrganizationId();
  const existing = await getCatalogService(id, org);
  if (!existing) return null;

  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  const patch: Record<string, unknown> = { ...updates };
  delete patch.system_ids;
  delete patch.process_ids;

  if (patch.nome !== undefined) {
    const nome = String(patch.nome).trim();
    if (!nome) throw new Error("Nome é obrigatório");
    patch.nome = nome;
  }
  if (patch.tipo_servico !== undefined) {
    const tipo = String(patch.tipo_servico).trim();
    if (!tipo) throw new Error("Tipo de serviço é obrigatório");
    patch.tipo_servico = tipo;
  }
  if (patch.complexidade !== undefined) {
    if (patch.complexidade === null || patch.as_group === true) {
      if (existing.parent_service_id) {
        throw new Error("Subserviço exige complexidade P, M ou G");
      }
      patch.complexidade = null;
      patch.complexidade_label = null;
    } else {
      const complexidade = normalizeComplexity(String(patch.complexidade));
      patch.complexidade = complexidade;
      if (patch.complexidade_label === undefined) {
        patch.complexidade_label = COMPLEXIDADE_LABELS[complexidade];
      }
    }
  }
  delete patch.as_group;
  if (patch.parent_service_id !== undefined) {
    const pid = patch.parent_service_id;
    if (pid === null || pid === "") {
      patch.parent_service_id = null;
    } else {
      if (!isValidUuid(String(pid))) throw new Error("Serviço pai inválido");
      if (String(pid) === id) {
        throw new Error("Serviço não pode ser pai de si mesmo");
      }
      const parent = await getCatalogService(String(pid), org);
      if (!parent) throw new Error("Serviço pai inválido");
      if (parent.parent_service_id) {
        throw new Error("Hierarquia limitada a 1 nível");
      }
      patch.parent_service_id = parent.id;
    }
  }
  if (patch.frases_gatilho !== undefined) {
    patch.frases_gatilho = normalizeStringArray(patch.frases_gatilho);
  }
  if (patch.perguntas_qualificacao !== undefined) {
    patch.perguntas_qualificacao = normalizeStringArray(
      patch.perguntas_qualificacao
    );
  }
  if (!isTokensModuleEnabled()) {
    delete patch.custo_tokens;
  }
  if (patch.area_id !== undefined) {
    if (!isValidUuid(String(patch.area_id))) throw new Error("Área inválida");
    const areaCheck = await pool.query(
      `SELECT 1 FROM catalog_areas WHERE id = $1 AND organization_id = $2`,
      [patch.area_id, org]
    );
    if (!areaCheck.rowCount) throw new Error("Área inválida");
  }

  const slaTouched =
    patch.sla_valor !== undefined || patch.sla_unidade !== undefined;
  if (slaTouched) {
    const sla = normalizeSlaPair({
      sla_valor:
        patch.sla_valor !== undefined
          ? (patch.sla_valor as number | null)
          : existing.sla_valor,
      sla_unidade:
        patch.sla_unidade !== undefined
          ? (patch.sla_unidade as string | null)
          : existing.sla_unidade,
    });
    patch.sla_valor = sla.sla_valor;
    patch.sla_unidade = sla.sla_unidade;
  }
  if (patch.sla_text !== undefined) {
    const t = patch.sla_text;
    patch.sla_text =
      t === null || t === undefined ? null : String(t).trim() || null;
  }
  if (patch.qualification_schema !== undefined) {
    const schema = normalizeSchema(patch.qualification_schema);
    patch.qualification_schema = schema;
    if (patch.perguntas_qualificacao === undefined) {
      patch.perguntas_qualificacao = schemaToPerguntasLabels(schema);
    }
  }

  for (const [key, val] of Object.entries(patch)) {
    if (!ALLOWED_UPDATE_COLUMNS.has(key) || val === undefined) continue;
    if (
      key === "parametros" ||
      key === "entregaveis_totais" ||
      key === "qualification_schema"
    ) {
      fields.push(`${key} = $${i++}::jsonb`);
      values.push(JSON.stringify(val ?? []));
    } else {
      fields.push(`${key} = $${i++}`);
      values.push(val);
    }
  }

  if (fields.length > 0) {
    values.push(id, org);
    await pool.query(
      `UPDATE catalog_services SET ${fields.join(", ")}
       WHERE id = $${i++} AND organization_id = $${i}
       RETURNING *`,
      values
    );
  }

  await replaceSystemLinks(id, updates.system_ids, org);
  await replaceProcessLinks(id, updates.process_ids);

  const after = await getCatalogService(id, org);
  if (!after) return null;

  await insertAudit({
    organizationId: org,
    serviceId: id,
    actorUserId: opts.actorUserId,
    action: "update",
    before: existing,
    after,
  });

  await syncServiceSearchIndex(after);

  return after;
}

export async function softDeleteCatalogService(
  id: string,
  opts: CatalogServiceMutationOptions = {}
): Promise<CatalogService | null> {
  const org = opts.orgId ?? getOrganizationId();
  const existing = await getCatalogService(id, org);
  if (!existing) return null;

  await pool.query(
    `UPDATE catalog_services SET ativo = false
     WHERE id = $1 AND organization_id = $2`,
    [id, org]
  );

  const after = await getCatalogService(id, org);
  await insertAudit({
    organizationId: org,
    serviceId: id,
    actorUserId: opts.actorUserId,
    action: "soft_delete",
    before: existing,
    after,
  });

  if (after) {
    await syncServiceSearchIndex(after);
  }

  return after;
}
