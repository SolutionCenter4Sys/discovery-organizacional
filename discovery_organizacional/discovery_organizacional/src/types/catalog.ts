export interface Organization {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  updated_at: string;
}

export interface CatalogArea {
  id: string;
  organization_id: string;
  name: string;
  code: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
  /** Processos via campaigns.catalog_area_id (preenchido no list). */
  process_count?: number;
}

export interface CatalogSystem {
  id: string;
  organization_id: string;
  name: string;
  icon_key: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface CatalogResponsible {
  id: string;
  organization_id: string;
  name: string;
  email: string | null;
  area_id: string | null;
  created_at: string;
  updated_at: string;
}

export type CatalogServiceComplexity = "P" | "M" | "G";

export type CatalogServiceAuditAction = "create" | "update" | "soft_delete";

/** Unidades de SLA tipado (R-01). Sem horas_uteis nesta fase. */
export type CatalogSlaUnidade =
  | "horas_corridas"
  | "dias_corridos"
  | "dias_uteis";

/** Phase 62 — tipos de campo do formulário de qualificação. */
export type QualificationFieldType = "text" | "select" | "boolean" | "number";

export interface QualificationField {
  id: string;
  type: QualificationFieldType;
  label: string;
  required: boolean;
  options?: string[];
}

export interface CatalogService {
  id: string;
  organization_id: string;
  area_id: string;
  tipo_servico: string;
  nome: string;
  descricao: string;
  entregavel_valor: string | null;
  /** Nullable; omitted/null when Tokens module OFF (server enforcement). */
  custo_tokens: number | null;
  /**
   * P/M/G em folhas/subserviços. NULL = agrupador (pai) — Phase 63.
   */
  complexidade: CatalogServiceComplexity | null;
  complexidade_label: string | null;
  frases_gatilho: string[];
  perguntas_qualificacao: string[];
  parametros: unknown;
  entregaveis_totais: unknown;
  /** Notas livres de SLA (legado); tipado em sla_valor + sla_unidade. */
  sla_text: string | null;
  /** Valor tipado; null = não cadastrado (par com sla_unidade). */
  sla_valor: number | null;
  /** Unidade tipada; null = não cadastrado (par com sla_valor). */
  sla_unidade: CatalogSlaUnidade | null;
  ativo: boolean;
  search_text: string;
  content_hash: string | null;
  created_at: string;
  updated_at: string;
  system_ids?: string[];
  process_ids?: string[];
  area_name?: string | null;
  /** Phase 61 — pacote de entregáveis (quando hidratado). */
  deliverables?: CatalogServiceDeliverable[];
  /**
   * Phase 62 — schema tipado do formulário de qualificação.
   * `perguntas_qualificacao` permanece legado/espelho de labels.
   */
  qualification_schema?: QualificationField[];
  /** Phase 63 — pai (1 nível). NULL = raiz. */
  parent_service_id?: string | null;
  /** Phase 63 — filhos hidratados (list/get). */
  children?: CatalogService[];
  parent_nome?: string | null;
}

/** Entregável de valor (Phase 61) — SoT em catalog_service_deliverables. */
export interface CatalogServiceDeliverable {
  id: string;
  service_id: string;
  organization_id: string;
  nome: string;
  descricao: string;
  metrica: string | null;
  unidade: string | null;
  custo_tokens: number | null;
  sla_text: string | null;
  sla_valor: number | null;
  sla_unidade: CatalogSlaUnidade | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
