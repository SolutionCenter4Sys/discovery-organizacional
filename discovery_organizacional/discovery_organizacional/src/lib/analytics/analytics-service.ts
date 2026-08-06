/**
 * Facade de analytics — único módulo autorizado a ler catálogo e tokens.
 */
import { isTokensModuleEnabled } from "@/lib/tokens/feature";
import {
  getCatalogCoverage,
  getClassifyFunnel,
  type CatalogCoverageSnapshot,
  type ClassifyFunnelSnapshot,
} from "@/lib/db/catalog-analytics-queries";
import {
  getAreaSystemHeatmap,
  getResponsibleShowback,
  getTokensAreaBalances,
  getTokensConsumptionTrends,
  getTokensDemandFunnel,
  type AreaSystemHeatCell,
  type ResponsibleShowbackRow,
  type TokensDemandFunnel,
  type TokensTrendPoint,
} from "@/lib/db/tokens-analytics-queries";
import type { TokensBalance } from "@/types/tokens";

export interface TokensAnalyticsNamespace {
  enabled: true;
  /** Namespace distinto do painel de catálogo */
  namespace: "tokens";
  by_area: TokensBalance[];
  by_responsible: ResponsibleShowbackRow[];
  demand_funnel: TokensDemandFunnel;
  trends: TokensTrendPoint[];
  heatmap_area_system: AreaSystemHeatCell[];
}

export interface AnalyticsSnapshot {
  catalog: {
    coverage: CatalogCoverageSnapshot;
    classify_funnel: ClassifyFunnelSnapshot;
  };
  tokens: null | TokensAnalyticsNamespace;
}

export async function getAnalyticsSnapshot(): Promise<AnalyticsSnapshot> {
  const [coverage, classify_funnel] = await Promise.all([
    getCatalogCoverage(),
    getClassifyFunnel(),
  ]);

  if (!isTokensModuleEnabled()) {
    return {
      catalog: { coverage, classify_funnel },
      tokens: null,
    };
  }

  const [by_area, by_responsible, demand_funnel, trends, heatmap_area_system] =
    await Promise.all([
      getTokensAreaBalances(),
      getResponsibleShowback(),
      getTokensDemandFunnel(),
      getTokensConsumptionTrends(6),
      getAreaSystemHeatmap(),
    ]);

  return {
    catalog: { coverage, classify_funnel },
    tokens: {
      enabled: true,
      namespace: "tokens",
      by_area,
      by_responsible,
      demand_funnel,
      trends,
      heatmap_area_system,
    },
  };
}
