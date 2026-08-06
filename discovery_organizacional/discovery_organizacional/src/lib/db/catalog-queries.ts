/**
 * CRUD catálogo organizacional (Fase 4).
 */
import { pool } from "./pool";
import { getOrganizationId } from "@/lib/org/context";
import type { CatalogArea, CatalogResponsible, CatalogSystem } from "@/types/catalog";
import { isValidUuid, normalizeCatalogName } from "@/lib/catalog/catalog-validators";

const ALLOWED_AREA_COLUMNS = new Set(["name", "code", "color"]);

export async function listCatalogAreas(orgId?: string): Promise<CatalogArea[]> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<CatalogArea>(
    `SELECT
       a.*,
       COALESCE(pc.process_count, 0)::int AS process_count
     FROM catalog_areas a
     LEFT JOIN (
       SELECT c.catalog_area_id AS area_id, COUNT(p.id)::int AS process_count
       FROM campaigns c
       INNER JOIN processes p ON p.campaign_id = c.id
       WHERE c.organization_id = $1
         AND c.catalog_area_id IS NOT NULL
       GROUP BY c.catalog_area_id
     ) pc ON pc.area_id = a.id
     WHERE a.organization_id = $1
     ORDER BY a.name ASC`,
    [org]
  );
  return rows;
}

export async function getCatalogArea(
  id: string,
  orgId?: string
): Promise<CatalogArea | null> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<CatalogArea>(
    `SELECT * FROM catalog_areas WHERE id = $1 AND organization_id = $2`,
    [id, org]
  );
  return rows[0] ?? null;
}

async function areaNameExists(
  org: string,
  name: string,
  excludeId?: string
): Promise<boolean> {
  const { rows } = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM catalog_areas
       WHERE organization_id = $1
         AND lower(trim(name)) = lower(trim($2))
         ${excludeId ? "AND id <> $3" : ""}
     ) AS exists`,
    excludeId ? [org, name, excludeId] : [org, name]
  );
  return rows[0]?.exists ?? false;
}

export interface CreateCatalogAreaInput {
  name: string;
  code?: string | null;
  color?: string | null;
}

export async function createCatalogArea(
  input: CreateCatalogAreaInput,
  orgId?: string
): Promise<CatalogArea> {
  const org = orgId ?? getOrganizationId();
  const name = input.name.trim();
  if (!name) throw new Error("Nome é obrigatório");

  if (await areaNameExists(org, name)) {
    throw new Error("Já existe uma área com este nome");
  }

  const { rows } = await pool.query<CatalogArea>(
    `INSERT INTO catalog_areas (organization_id, name, code, color)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [org, name, input.code?.trim() || null, input.color?.trim() || null]
  );
  return rows[0];
}

export interface UpdateCatalogAreaInput {
  name?: string;
  code?: string | null;
  color?: string | null;
}

export async function updateCatalogArea(
  id: string,
  updates: UpdateCatalogAreaInput,
  orgId?: string
): Promise<CatalogArea | null> {
  const org = orgId ?? getOrganizationId();
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  for (const [key, val] of Object.entries(updates)) {
    if (!ALLOWED_AREA_COLUMNS.has(key) || val === undefined) continue;
    if (key === "name") {
      const trimmed = String(val).trim();
      if (!trimmed) throw new Error("Nome é obrigatório");
      if (await areaNameExists(org, trimmed, id)) {
        throw new Error("Já existe uma área com este nome");
      }
      fields.push(`${key} = $${i++}`);
      values.push(trimmed);
    } else {
      const normalized =
        val === null ? null : String(val).trim() === "" ? null : String(val).trim();
      fields.push(`${key} = $${i++}`);
      values.push(normalized);
    }
  }

  if (fields.length === 0) {
    return getCatalogArea(id, org);
  }

  values.push(id, org);
  const { rows } = await pool.query<CatalogArea>(
    `UPDATE catalog_areas SET ${fields.join(", ")}, updated_at = now()
     WHERE id = $${i++} AND organization_id = $${i}
     RETURNING *`,
    values
  );
  return rows[0] ?? null;
}

export async function deleteCatalogArea(
  id: string,
  orgId?: string
): Promise<boolean> {
  const org = orgId ?? getOrganizationId();
  const { rowCount } = await pool.query(
    `DELETE FROM catalog_areas WHERE id = $1 AND organization_id = $2`,
    [id, org]
  );
  return (rowCount ?? 0) > 0;
}

/** Conta processos ligados à área via campaigns.catalog_area_id. */
export async function countProcessesUsingArea(
  areaId: string,
  orgId?: string
): Promise<number> {
  const org = orgId ?? getOrganizationId();
  if (!isValidUuid(areaId)) return 0;
  const { rows } = await pool.query<{ count: number }>(
    `SELECT COUNT(p.id)::int AS count
     FROM processes p
     INNER JOIN campaigns c ON c.id = p.campaign_id
     WHERE c.catalog_area_id = $1
       AND c.organization_id = $2`,
    [areaId, org]
  );
  return rows[0]?.count ?? 0;
}

/**
 * Garante uma catalog_area para o nome da campanha e retorna o id.
 * Usado na criação/edição de campanhas para manter sync.
 */
export async function ensureCatalogAreaForCampaignName(
  name: string,
  orgId?: string
): Promise<string> {
  const org = orgId ?? getOrganizationId();
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Nome da área é obrigatório");

  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM catalog_areas
     WHERE organization_id = $1 AND lower(trim(name)) = lower(trim($2))
     LIMIT 1`,
    [org, trimmed]
  );
  if (existing.rows[0]) return existing.rows[0].id;

  const created = await createCatalogArea({ name: trimmed }, org);
  return created.id;
}

// ─── catalog systems ─────────────────────────────────────────────────────────

const ALLOWED_SYSTEM_COLUMNS = new Set(["name", "icon_key", "description"]);

export async function listCatalogSystems(orgId?: string): Promise<CatalogSystem[]> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<CatalogSystem>(
    `SELECT * FROM catalog_systems WHERE organization_id = $1 ORDER BY name ASC`,
    [org]
  );
  return rows;
}

export async function getCatalogSystem(
  id: string,
  orgId?: string
): Promise<CatalogSystem | null> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<CatalogSystem>(
    `SELECT * FROM catalog_systems WHERE id = $1 AND organization_id = $2`,
    [id, org]
  );
  return rows[0] ?? null;
}

async function systemNameExists(
  org: string,
  name: string,
  excludeId?: string
): Promise<boolean> {
  const { rows } = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM catalog_systems
       WHERE organization_id = $1
         AND lower(trim(name)) = lower(trim($2))
         ${excludeId ? "AND id <> $3" : ""}
     ) AS exists`,
    excludeId ? [org, name, excludeId] : [org, name]
  );
  return rows[0]?.exists ?? false;
}

export interface CreateCatalogSystemInput {
  name: string;
  icon_key?: string;
  description?: string;
}

/** Retorna sistema existente ou cria um novo (match case-insensitive por nome). */
export async function ensureCatalogSystem(
  name: string,
  orgId?: string
): Promise<CatalogSystem> {
  const org = orgId ?? getOrganizationId();
  const normalized = normalizeCatalogName(name);
  if (!normalized) throw new Error("Nome é obrigatório");

  const existing = await getCatalogSystemByName(normalized, org);
  if (existing) return existing;

  return createCatalogSystem({ name: normalized }, org);
}

export async function getCatalogSystemByName(
  name: string,
  orgId?: string
): Promise<CatalogSystem | null> {
  const org = orgId ?? getOrganizationId();
  const normalized = normalizeCatalogName(name);
  if (!normalized) return null;

  const { rows } = await pool.query<CatalogSystem>(
    `SELECT * FROM catalog_systems
     WHERE organization_id = $1 AND lower(trim(name)) = lower(trim($2))
     LIMIT 1`,
    [org, normalized]
  );
  return rows[0] ?? null;
}

export async function createCatalogSystem(
  input: CreateCatalogSystemInput,
  orgId?: string
): Promise<CatalogSystem> {
  const org = orgId ?? getOrganizationId();
  const name = normalizeCatalogName(input.name);
  if (!name) throw new Error("Nome é obrigatório");

  if (await systemNameExists(org, name)) {
    throw new Error("Já existe um sistema com este nome");
  }

  const iconKey = input.icon_key?.trim() || "Database";
  const { rows } = await pool.query<CatalogSystem>(
    `INSERT INTO catalog_systems (organization_id, name, icon_key, description)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [org, name, iconKey, input.description?.trim() ?? ""]
  );
  return rows[0];
}

export interface UpdateCatalogSystemInput {
  name?: string;
  icon_key?: string;
  description?: string;
}

export async function updateCatalogSystem(
  id: string,
  updates: UpdateCatalogSystemInput,
  orgId?: string
): Promise<CatalogSystem | null> {
  const org = orgId ?? getOrganizationId();
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  for (const [key, val] of Object.entries(updates)) {
    if (!ALLOWED_SYSTEM_COLUMNS.has(key) || val === undefined) continue;
    if (key === "name") {
      const trimmed = normalizeCatalogName(String(val));
      if (!trimmed) throw new Error("Nome é obrigatório");
      if (await systemNameExists(org, trimmed, id)) {
        throw new Error("Já existe um sistema com este nome");
      }
      fields.push(`${key} = $${i++}`);
      values.push(trimmed);
    } else {
      fields.push(`${key} = $${i++}`);
      values.push(String(val).trim());
    }
  }

  if (fields.length === 0) {
    return getCatalogSystem(id, org);
  }

  values.push(id, org);
  const { rows } = await pool.query<CatalogSystem>(
    `UPDATE catalog_systems SET ${fields.join(", ")}, updated_at = now()
     WHERE id = $${i++} AND organization_id = $${i}
     RETURNING *`,
    values
  );
  return rows[0] ?? null;
}

export async function deleteCatalogSystem(
  id: string,
  orgId?: string
): Promise<boolean> {
  const org = orgId ?? getOrganizationId();
  const { rowCount } = await pool.query(
    `DELETE FROM catalog_systems WHERE id = $1 AND organization_id = $2`,
    [id, org]
  );
  return (rowCount ?? 0) > 0;
}

/** Contagem via legacy process_flowcharts.systems[] até join table (plan 05). */
export async function countProcessesUsingSystem(
  systemId: string,
  orgId?: string
): Promise<number> {
  const org = orgId ?? getOrganizationId();
  const system = await getCatalogSystem(systemId, org);
  if (!system) return 0;

  const { rows } = await pool.query<{ count: string }>(
    `SELECT COUNT(DISTINCT pf.process_id)::text AS count
     FROM process_flowcharts pf
     CROSS JOIN unnest(pf.systems) AS legacy_name
     WHERE pf.status <> 'superseded'
       AND lower(trim(legacy_name)) = lower(trim($1))`,
    [system.name]
  );
  return parseInt(rows[0]?.count ?? "0", 10);
}

export interface CatalogSystemProcessLink {
  id: string;
  name: string;
}

export interface CatalogSystemUsage {
  id: string;
  name: string;
  icon_key: string;
  description: string;
  process_count: number;
  processes: CatalogSystemProcessLink[];
}

export async function listCatalogSystemsWithUsage(
  orgId?: string
): Promise<CatalogSystemUsage[]> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<{
    id: string;
    name: string;
    icon_key: string;
    description: string;
    process_count: number;
    processes: CatalogSystemProcessLink[] | null;
  }>(
    `SELECT
       cs.id,
       cs.name,
       cs.icon_key,
       cs.description,
       COUNT(DISTINCT p.id)::int AS process_count,
       COALESCE(
         jsonb_agg(DISTINCT jsonb_build_object('id', p.id, 'name', p.process_name))
           FILTER (WHERE p.id IS NOT NULL),
         '[]'::jsonb
       ) AS processes
     FROM catalog_systems cs
     LEFT JOIN process_flowcharts pf
       ON pf.status <> 'superseded'
      AND EXISTS (
        SELECT 1 FROM unnest(pf.systems) AS s
        WHERE lower(trim(s)) = lower(trim(cs.name))
      )
     LEFT JOIN processes p ON p.id = pf.process_id
     WHERE cs.organization_id = $1
     GROUP BY cs.id, cs.name, cs.icon_key, cs.description
     ORDER BY cs.name ASC`,
    [org]
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    icon_key: r.icon_key,
    description: r.description,
    process_count: r.process_count,
    processes: Array.isArray(r.processes)
      ? r.processes.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      : [],
  }));
}

// ─── catalog responsibles ────────────────────────────────────────────────────

const ALLOWED_RESPONSIBLE_COLUMNS = new Set(["name", "email", "area_id"]);

export type CatalogResponsibleRow = CatalogResponsible & {
  area_name?: string | null;
  area_color?: string | null;
};

export async function listCatalogResponsibles(
  orgId?: string,
  filters?: { area_id?: string | null }
): Promise<CatalogResponsibleRow[]> {
  const org = orgId ?? getOrganizationId();
  const values: unknown[] = [org];
  let areaClause = "";

  if (filters?.area_id) {
    if (!isValidUuid(filters.area_id)) {
      throw new Error("area_id inválido");
    }
    areaClause = " AND cr.area_id = $2";
    values.push(filters.area_id);
  }

  const { rows } = await pool.query<CatalogResponsibleRow>(
    `SELECT cr.*, ca.name AS area_name, ca.color AS area_color
     FROM catalog_responsibles cr
     LEFT JOIN catalog_areas ca ON ca.id = cr.area_id
     WHERE cr.organization_id = $1${areaClause}
     ORDER BY cr.name ASC`,
    values
  );
  return rows;
}

export async function getCatalogResponsible(
  id: string,
  orgId?: string
): Promise<CatalogResponsible | null> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<CatalogResponsible>(
    `SELECT * FROM catalog_responsibles WHERE id = $1 AND organization_id = $2`,
    [id, org]
  );
  return rows[0] ?? null;
}

async function assertAreaInOrg(
  areaId: string,
  org: string
): Promise<void> {
  const area = await getCatalogArea(areaId, org);
  if (!area) throw new Error("Área não encontrada nesta organização");
}

export interface CreateCatalogResponsibleInput {
  name: string;
  email?: string | null;
  area_id?: string | null;
}

export async function createCatalogResponsible(
  input: CreateCatalogResponsibleInput,
  orgId?: string
): Promise<CatalogResponsible> {
  const org = orgId ?? getOrganizationId();
  const name = normalizeCatalogName(input.name);
  if (!name) throw new Error("Nome é obrigatório");

  if (input.area_id) {
    if (!isValidUuid(input.area_id)) throw new Error("area_id inválido");
    await assertAreaInOrg(input.area_id, org);
  }

  const { rows } = await pool.query<CatalogResponsible>(
    `INSERT INTO catalog_responsibles (organization_id, name, email, area_id)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      org,
      name,
      input.email?.trim() || null,
      input.area_id ?? null,
    ]
  );
  return rows[0];
}

export interface UpdateCatalogResponsibleInput {
  name?: string;
  email?: string | null;
  area_id?: string | null;
}

export async function updateCatalogResponsible(
  id: string,
  updates: UpdateCatalogResponsibleInput,
  orgId?: string
): Promise<CatalogResponsible | null> {
  const org = orgId ?? getOrganizationId();
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  for (const [key, val] of Object.entries(updates)) {
    if (!ALLOWED_RESPONSIBLE_COLUMNS.has(key) || val === undefined) continue;
    if (key === "name") {
      const trimmed = normalizeCatalogName(String(val));
      if (!trimmed) throw new Error("Nome é obrigatório");
      fields.push(`${key} = $${i++}`);
      values.push(trimmed);
    } else if (key === "area_id") {
      if (val !== null) {
        if (!isValidUuid(String(val))) throw new Error("area_id inválido");
        await assertAreaInOrg(String(val), org);
      }
      fields.push(`${key} = $${i++}`);
      values.push(val);
    } else {
      fields.push(`${key} = $${i++}`);
      values.push(val === null || String(val).trim() === "" ? null : String(val).trim());
    }
  }

  if (fields.length === 0) {
    return getCatalogResponsible(id, org);
  }

  values.push(id, org);
  const { rows } = await pool.query<CatalogResponsible>(
    `UPDATE catalog_responsibles SET ${fields.join(", ")}, updated_at = now()
     WHERE id = $${i++} AND organization_id = $${i}
     RETURNING *`,
    values
  );
  return rows[0] ?? null;
}

export async function deleteCatalogResponsible(
  id: string,
  orgId?: string
): Promise<boolean> {
  const org = orgId ?? getOrganizationId();
  const { rowCount } = await pool.query(
    `DELETE FROM catalog_responsibles WHERE id = $1 AND organization_id = $2`,
    [id, org]
  );
  return (rowCount ?? 0) > 0;
}
