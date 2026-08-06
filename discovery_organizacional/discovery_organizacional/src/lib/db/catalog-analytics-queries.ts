/**
 * Analytics só de catálogo — sem JOIN em tokens_*.
 */
import { pool } from "@/lib/db/pool";
import { getOrganizationId } from "@/lib/org/context";

export interface CatalogCoverageSnapshot {
  total_services: number;
  active_services: number;
  linked_to_process: number;
  linked_to_system: number;
  coverage_process_pct: number;
  coverage_system_pct: number;
}

export interface ClassifyFunnelSnapshot {
  matched: number;
  needs_clarification: number;
  no_match: number;
  out_of_scope: number;
  total: number;
}

export async function getCatalogCoverage(
  orgId?: string
): Promise<CatalogCoverageSnapshot> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<{
    total_services: string;
    active_services: string;
    linked_to_process: string;
    linked_to_system: string;
  }>(
    `SELECT
       COUNT(*)::text AS total_services,
       COUNT(*) FILTER (WHERE ativo)::text AS active_services,
       COUNT(DISTINCT s.id) FILTER (
         WHERE EXISTS (
           SELECT 1 FROM catalog_service_processes sp WHERE sp.service_id = s.id
         )
       )::text AS linked_to_process,
       COUNT(DISTINCT s.id) FILTER (
         WHERE EXISTS (
           SELECT 1 FROM catalog_service_systems ss WHERE ss.service_id = s.id
         )
       )::text AS linked_to_system
     FROM catalog_services s
     WHERE s.organization_id = $1`,
    [org]
  );
  const r = rows[0];
  const active = Number(r?.active_services ?? 0);
  const linkedP = Number(r?.linked_to_process ?? 0);
  const linkedS = Number(r?.linked_to_system ?? 0);
  return {
    total_services: Number(r?.total_services ?? 0),
    active_services: active,
    linked_to_process: linkedP,
    linked_to_system: linkedS,
    coverage_process_pct: active ? Math.round((linkedP / active) * 100) : 0,
    coverage_system_pct: active ? Math.round((linkedS / active) * 100) : 0,
  };
}

export async function getClassifyFunnel(
  orgId?: string
): Promise<ClassifyFunnelSnapshot> {
  const org = orgId ?? getOrganizationId();
  const { rows } = await pool.query<{ status: string; n: string }>(
    `SELECT status, COUNT(*)::text AS n
     FROM catalog_classify_events
     WHERE organization_id = $1
     GROUP BY status`,
    [org]
  );
  const map: Record<string, number> = {};
  for (const row of rows) map[row.status] = Number(row.n);
  const matched = map.matched ?? 0;
  const needs_clarification = map.needs_clarification ?? 0;
  const no_match = map.no_match ?? 0;
  const out_of_scope = map.out_of_scope ?? 0;
  return {
    matched,
    needs_clarification,
    no_match,
    out_of_scope,
    total: matched + needs_clarification + no_match + out_of_scope,
  };
}
