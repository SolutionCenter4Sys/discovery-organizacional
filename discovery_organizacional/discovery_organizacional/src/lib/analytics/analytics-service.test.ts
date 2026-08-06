import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tokens/feature", () => ({
  isTokensModuleEnabled: vi.fn(() => false),
}));

vi.mock("@/lib/db/catalog-analytics-queries", () => ({
  getCatalogCoverage: vi.fn(async () => ({
    total_services: 2,
    active_services: 2,
    linked_to_process: 1,
    linked_to_system: 1,
    coverage_process_pct: 50,
    coverage_system_pct: 50,
  })),
  getClassifyFunnel: vi.fn(async () => ({
    matched: 1,
    needs_clarification: 0,
    no_match: 1,
    out_of_scope: 0,
    total: 2,
  })),
}));

vi.mock("@/lib/db/tokens-analytics-queries", () => ({
  getTokensAreaBalances: vi.fn(async () => []),
  getResponsibleShowback: vi.fn(async () => []),
  getTokensDemandFunnel: vi.fn(async () => ({
    criada: 1,
    priorizada: 0,
    executada: 0,
    concluida: 0,
    cancelada: 0,
  })),
  getTokensConsumptionTrends: vi.fn(async () => []),
  getAreaSystemHeatmap: vi.fn(async () => []),
}));

import { isTokensModuleEnabled } from "@/lib/tokens/feature";
import { getAnalyticsSnapshot } from "./analytics-service";

describe("getAnalyticsSnapshot", () => {
  beforeEach(() => {
    vi.mocked(isTokensModuleEnabled).mockReturnValue(false);
  });

  it("tokens null quando módulo OFF", async () => {
    const snap = await getAnalyticsSnapshot();
    expect(snap.tokens).toBeNull();
    expect(snap.catalog.coverage.active_services).toBe(2);
  });

  it("preenche namespace tokens quando ON", async () => {
    vi.mocked(isTokensModuleEnabled).mockReturnValue(true);
    const snap = await getAnalyticsSnapshot();
    expect(snap.tokens?.enabled).toBe(true);
    expect(snap.tokens?.namespace).toBe("tokens");
    expect(snap.tokens?.demand_funnel.criada).toBe(1);
  });
});
