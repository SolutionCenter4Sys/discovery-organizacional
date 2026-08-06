import type { CatalogSlaUnidade } from "./catalog";

export type TokensDemandStatus =
  | "criada"
  | "priorizada"
  | "executada"
  | "concluida"
  | "cancelada";

export type TokensLedgerEntryType = "reserva" | "debito" | "estorno";

export interface TokensCapacity {
  id: string;
  organization_id: string;
  area_id: string;
  competencia: string;
  capacity_tokens: number;
  headcount: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  area_name?: string | null;
}

export interface TokensDemand {
  id: string;
  organization_id: string;
  area_id: string;
  service_id: string | null;
  title: string;
  status: TokensDemandStatus;
  competencia: string;
  custo_tokens: number;
  /** Snapshot do SLA tipado no create (R-03); null se sem serviço/tipado. */
  sla_valor: number | null;
  sla_unidade: CatalogSlaUnidade | null;
  sla_text: string | null;
  /** Prazo pré-calculado a partir de created_at (R-02). */
  sla_due_at: string | null;
  /** Phase 62 — snapshot do schema no momento da abertura. */
  qualification_schema_snapshot?: unknown;
  qualification_answers?: Record<string, string | number | boolean | null> | null;
  qualification_incomplete?: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  area_name?: string | null;
  service_nome?: string | null;
}

export interface TokensLedgerEntry {
  id: string;
  organization_id: string;
  area_id: string;
  competencia: string;
  demand_id: string | null;
  entry_type: TokensLedgerEntryType;
  amount: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface TokensBalance {
  organization_id: string;
  area_id: string;
  competencia: string;
  capacity_tokens: number;
  headcount: number | null;
  reserved_tokens: number;
  consumed_tokens: number;
  estorno_tokens: number;
  available_tokens: number;
  area_name?: string | null;
  overdraft: boolean;
}
