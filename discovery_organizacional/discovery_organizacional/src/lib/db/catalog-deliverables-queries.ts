/**
 * CRUD entregáveis de serviço (Phase 61 — DEL-01..04).
 */
import { pool } from "./pool";
import { getOrganizationId } from "@/lib/org/context";
import { isTokensModuleEnabled } from "@/lib/tokens/feature";
import { isValidUuid } from "@/lib/catalog/catalog-validators";
import { normalizeSlaPair } from "@/lib/db/catalog-services-queries";
import type {
  CatalogServiceDeliverable,
  CatalogSlaUnidade,
} from "@/types/catalog";

export interface CreateDeliverableInput {
  nome: string;
  descricao?: string;
  metrica?: string | null;
  unidade?: string | null;
  custo_tokens?: number | null;
  sla_text?: string | null;
  sla_valor?: number | null;
  sla_unidade?: CatalogSlaUnidade | null;
  sort_order?: number;
}

export type UpdateDeliverableInput = Partial<CreateDeliverableInput>;

async function assertServiceInOrg(
  serviceId: string,
  org: string
): Promise<boolean> {
  if (!isValidUuid(serviceId)) return false;
  const { rowCount } = await pool.query(
    `SELECT 1 FROM catalog_services WHERE id = $1 AND organization_id = $2`,
    [serviceId, org]
  );
  return Boolean(rowCount);
}

export async function listCatalogDeliverables(
  serviceId: string,
  orgId?: string
): Promise<CatalogServiceDeliverable[]> {
  const org = orgId ?? getOrganizationId();
  if (!isValidUuid(serviceId)) return [];
  const { rows } = await pool.query<CatalogServiceDeliverable>(
    `SELECT d.*
     FROM catalog_service_deliverables d
     WHERE d.service_id = $1 AND d.organization_id = $2
     ORDER BY d.sort_order ASC, d.created_at ASC`,
    [serviceId, org]
  );
  if (!isTokensModuleEnabled()) {
    return rows.map((r) => ({ ...r, custo_tokens: null }));
  }
  return rows;
}

export async function createCatalogDeliverable(
  serviceId: string,
  input: CreateDeliverableInput,
  orgId?: string
): Promise<CatalogServiceDeliverable> {
  const org = orgId ?? getOrganizationId();
  const nome = input.nome?.trim();
  if (!nome) throw new Error("Nome do entregável é obrigatório");
  if (!(await assertServiceInOrg(serviceId, org))) {
    throw new Error("Serviço inválido");
  }

  const sla = normalizeSlaPair({
    sla_valor: input.sla_valor,
    sla_unidade: input.sla_unidade,
  });
  const custo = isTokensModuleEnabled() ? input.custo_tokens ?? null : null;
  if (custo != null && (!Number.isFinite(custo) || custo < 0)) {
    throw new Error("custo_tokens inválido");
  }

  let sortOrder = input.sort_order;
  if (sortOrder === undefined) {
    const { rows: maxRows } = await pool.query<{ m: number | null }>(
      `SELECT MAX(sort_order) AS m FROM catalog_service_deliverables
       WHERE service_id = $1`,
      [serviceId]
    );
    sortOrder = (maxRows[0]?.m ?? -1) + 1;
  }

  const { rows } = await pool.query<CatalogServiceDeliverable>(
    `INSERT INTO catalog_service_deliverables (
       service_id, organization_id, nome, descricao, metrica, unidade,
       custo_tokens, sla_text, sla_valor, sla_unidade, sort_order
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING *`,
    [
      serviceId,
      org,
      nome,
      input.descricao?.trim() ?? "",
      input.metrica?.trim() || null,
      input.unidade?.trim() || null,
      custo,
      input.sla_text?.trim() || null,
      sla.sla_valor,
      sla.sla_unidade,
      sortOrder,
    ]
  );
  return rows[0];
}

export async function updateCatalogDeliverable(
  serviceId: string,
  deliverableId: string,
  updates: UpdateDeliverableInput,
  orgId?: string
): Promise<CatalogServiceDeliverable | null> {
  const org = orgId ?? getOrganizationId();
  if (!isValidUuid(deliverableId) || !isValidUuid(serviceId)) return null;

  const existing = await pool.query<CatalogServiceDeliverable>(
    `SELECT * FROM catalog_service_deliverables
     WHERE id = $1 AND service_id = $2 AND organization_id = $3`,
    [deliverableId, serviceId, org]
  );
  if (!existing.rows[0]) return null;
  const before = existing.rows[0];

  const patch: Record<string, unknown> = { ...updates };
  if (patch.nome !== undefined) {
    const nome = String(patch.nome).trim();
    if (!nome) throw new Error("Nome do entregável é obrigatório");
    patch.nome = nome;
  }
  if (!isTokensModuleEnabled()) {
    delete patch.custo_tokens;
  } else if (patch.custo_tokens !== undefined && patch.custo_tokens != null) {
    const c = Number(patch.custo_tokens);
    if (!Number.isFinite(c) || c < 0) throw new Error("custo_tokens inválido");
    patch.custo_tokens = c;
  }

  const slaTouched =
    patch.sla_valor !== undefined || patch.sla_unidade !== undefined;
  if (slaTouched) {
    const sla = normalizeSlaPair({
      sla_valor:
        patch.sla_valor !== undefined
          ? (patch.sla_valor as number | null)
          : before.sla_valor,
      sla_unidade:
        patch.sla_unidade !== undefined
          ? (patch.sla_unidade as string | null)
          : before.sla_unidade,
    });
    patch.sla_valor = sla.sla_valor;
    patch.sla_unidade = sla.sla_unidade;
  }

  const allowed = new Set([
    "nome",
    "descricao",
    "metrica",
    "unidade",
    "custo_tokens",
    "sla_text",
    "sla_valor",
    "sla_unidade",
    "sort_order",
  ]);
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [key, val] of Object.entries(patch)) {
    if (!allowed.has(key) || val === undefined) continue;
    if (key === "metrica" || key === "unidade" || key === "sla_text") {
      fields.push(`${key} = $${i++}`);
      values.push(
        val === null || val === "" ? null : String(val).trim() || null
      );
    } else if (key === "descricao") {
      fields.push(`${key} = $${i++}`);
      values.push(String(val ?? "").trim());
    } else {
      fields.push(`${key} = $${i++}`);
      values.push(val);
    }
  }
  if (fields.length === 0) return before;

  fields.push(`updated_at = now()`);
  values.push(deliverableId, serviceId, org);
  const { rows } = await pool.query<CatalogServiceDeliverable>(
    `UPDATE catalog_service_deliverables SET ${fields.join(", ")}
     WHERE id = $${i++} AND service_id = $${i++} AND organization_id = $${i}
     RETURNING *`,
    values
  );
  return rows[0] ?? null;
}

export async function deleteCatalogDeliverable(
  serviceId: string,
  deliverableId: string,
  orgId?: string
): Promise<boolean> {
  const org = orgId ?? getOrganizationId();
  if (!isValidUuid(deliverableId) || !isValidUuid(serviceId)) return false;
  const { rowCount } = await pool.query(
    `DELETE FROM catalog_service_deliverables
     WHERE id = $1 AND service_id = $2 AND organization_id = $3`,
    [deliverableId, serviceId, org]
  );
  return Boolean(rowCount);
}

export async function reorderCatalogDeliverables(
  serviceId: string,
  orderedIds: string[],
  orgId?: string
): Promise<CatalogServiceDeliverable[]> {
  const org = orgId ?? getOrganizationId();
  if (!(await assertServiceInOrg(serviceId, org))) {
    throw new Error("Serviço inválido");
  }
  const ids = orderedIds.filter((id) => isValidUuid(id));
  for (let idx = 0; idx < ids.length; idx++) {
    await pool.query(
      `UPDATE catalog_service_deliverables SET sort_order = $1, updated_at = now()
       WHERE id = $2 AND service_id = $3 AND organization_id = $4`,
      [idx, ids[idx], serviceId, org]
    );
  }
  return listCatalogDeliverables(serviceId, org);
}
