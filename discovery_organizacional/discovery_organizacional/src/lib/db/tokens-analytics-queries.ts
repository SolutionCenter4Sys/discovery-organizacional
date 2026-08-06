/**
 * Analytics do módulo Tokens — só chamado via analytics-service quando flag ON.
 */
import { pool } from "@/lib/db/pool";
import { getOrganizationId } from "@/lib/org/context";
import { listTokensBalances } from "@/lib/db/tokens-queries";
import type { TokensBalance } from "@/types/tokens";

export interface TokensDemandFunnel {
  criada: number;
  priorizada: number;
  executada: number;
  concluida: number;
  cancelada: number;
}

export interface TokensTrendPoint {
  competencia: string;
  reserved: number;
  consumed: number;
  estorno: number;
}

export interface AreaSystemHeatCell {
  area_id: string;
  area_name: string;
  system_id: string;
  system_name: string;
  demand_count: number;
  consumed_tokens: number;
}

export interface ResponsibleShowbackRow {
  user_id: string;
  label: string;
  reserved: number;
  consumed: number;
  demand_count: number;
}

export async function getTokensDemandFunnel(
  orgId?: string
): Promise<TokensDemandFunnel> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<{ status: string; n: string }>(
    `SELECT status, COUNT(*)::text AS n
     FROM tokens_demands
     WHERE organization_id = $1
     GROUP BY status`,
    [org]
  );
  const map: Record<string, number> = {};
  for (const r of rows) map[r.status] = Number(r.n);
  return {
    criada: map.criada ?? 0,
    priorizada: map.priorizada ?? 0,
    executada: map.executada ?? 0,
    concluida: map.concluida ?? 0,
    cancelada: map.cancelada ?? 0,
  };
}

export async function getTokensConsumptionTrends(
  months = 6,
  orgId?: string
): Promise<TokensTrendPoint[]> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<{
    competencia: string;
    reserved: string;
    consumed: string;
    estorno: string;
  }>(
    `SELECT competencia,
            COALESCE(SUM(CASE WHEN entry_type = 'reserva' THEN amount ELSE 0 END), 0)::text AS reserved,
            COALESCE(SUM(CASE WHEN entry_type = 'debito' THEN amount ELSE 0 END), 0)::text AS consumed,
            COALESCE(SUM(CASE WHEN entry_type = 'estorno' THEN amount ELSE 0 END), 0)::text AS estorno
     FROM tokens_ledger
     WHERE organization_id = $1
     GROUP BY competencia
     ORDER BY competencia DESC
     LIMIT $2`,
    [org, months]
  );
  return rows
    .map((r) => ({
      competencia: r.competencia,
      reserved: Number(r.reserved),
      consumed: Number(r.consumed),
      estorno: Number(r.estorno),
    }))
    .reverse();
}

/** Heatmap área × sistema via demandas com service_id. */
export async function getAreaSystemHeatmap(
  orgId?: string
): Promise<AreaSystemHeatCell[]> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<{
    area_id: string;
    area_name: string;
    system_id: string;
    system_name: string;
    demand_count: string;
    consumed_tokens: string;
  }>(
    `SELECT
       d.area_id,
       coalesce(a.name, d.area_id::text) AS area_name,
       sys.id AS system_id,
       sys.name AS system_name,
       COUNT(DISTINCT d.id)::text AS demand_count,
       COALESCE(SUM(CASE WHEN l.entry_type = 'debito' THEN l.amount ELSE 0 END), 0)::text AS consumed_tokens
     FROM tokens_demands d
     JOIN catalog_service_systems css ON css.service_id = d.service_id
     JOIN catalog_systems sys ON sys.id = css.system_id
     LEFT JOIN catalog_areas a ON a.id = d.area_id
     LEFT JOIN tokens_ledger l ON l.demand_id = d.id
     WHERE d.organization_id = $1
       AND d.service_id IS NOT NULL
     GROUP BY d.area_id, a.name, sys.id, sys.name
     ORDER BY area_name, system_name`,
    [org]
  );
  return rows.map((r) => ({
    area_id: r.area_id,
    area_name: r.area_name,
    system_id: r.system_id,
    system_name: r.system_name,
    demand_count: Number(r.demand_count),
    consumed_tokens: Number(r.consumed_tokens),
  }));
}

/** Showback por responsável = criador da demanda (users). */
export async function getResponsibleShowback(
  orgId?: string
): Promise<ResponsibleShowbackRow[]> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<{
    user_id: string;
    label: string;
    reserved: string;
    consumed: string;
    demand_count: string;
  }>(
    `SELECT
       coalesce(d.created_by::text, 'unassigned') AS user_id,
       coalesce(u.email, 'Sem responsável') AS label,
       COALESCE(SUM(CASE WHEN l.entry_type = 'reserva' THEN l.amount ELSE 0 END), 0)::text AS reserved,
       COALESCE(SUM(CASE WHEN l.entry_type = 'debito' THEN l.amount ELSE 0 END), 0)::text AS consumed,
       COUNT(DISTINCT d.id)::text AS demand_count
     FROM tokens_demands d
     LEFT JOIN users u ON u.id = d.created_by
     LEFT JOIN tokens_ledger l ON l.demand_id = d.id
     WHERE d.organization_id = $1
     GROUP BY d.created_by, u.email
     ORDER BY consumed DESC`,
    [org]
  );
  return rows.map((r) => ({
    user_id: r.user_id,
    label: r.label,
    reserved: Number(r.reserved),
    consumed: Number(r.consumed),
    demand_count: Number(r.demand_count),
  }));
}

export async function getTokensAreaBalances(
  orgId?: string
): Promise<TokensBalance[]> {
  return listTokensBalances({}, orgId);
}
