import { describe, expect, it } from "vitest";
import { fillAnalyticsWorkbook } from "./analytics-export";
import type { AnalyticsSnapshot } from "@/lib/analytics/analytics-service";

function fakeWorkbook() {
  const sheets: { name: string; rows: unknown[][] }[] = [];
  return {
    creator: "",
    created: new Date(0),
    sheets,
    addWorksheet(name: string) {
      const sheet = { name, rows: [] as unknown[][] };
      sheets.push(sheet);
      return {
        addRow(values: unknown[]) {
          sheet.rows.push(values);
        },
      };
    },
    xlsx: { writeBuffer: async () => new ArrayBuffer(0) },
  };
}

const snapshotBase: AnalyticsSnapshot = {
  catalog: {
    coverage: {
      total_services: 5,
      active_services: 4,
      linked_to_process: 2,
      linked_to_system: 1,
      coverage_process_pct: 50,
      coverage_system_pct: 25,
    },
    classify_funnel: {
      matched: 2,
      needs_clarification: 1,
      no_match: 0,
      out_of_scope: 0,
      total: 3,
    },
  },
  tokens: null,
};

describe("fillAnalyticsWorkbook", () => {
  it("sempre cria abas de cobertura e funil", () => {
    const wb = fakeWorkbook();
    fillAnalyticsWorkbook(wb, snapshotBase);
    expect(wb.sheets.map((s) => s.name)).toEqual([
      "Cobertura",
      "Funil Classify",
    ]);
    expect(wb.sheets[0].rows).toContainEqual(["Serviços ativos", 4]);
  });

  it("com tokens ON adiciona abas de showback", () => {
    const wb = fakeWorkbook();
    fillAnalyticsWorkbook(wb, {
      ...snapshotBase,
      tokens: {
        enabled: true,
        namespace: "tokens",
        by_area: [
          {
            organization_id: "o",
            area_id: "a",
            area_name: "TI",
            competencia: "2026-07",
            capacity_tokens: 100,
            headcount: null,
            reserved_tokens: 10,
            consumed_tokens: 5,
            estorno_tokens: 0,
            available_tokens: 85,
            overdraft: false,
          },
        ],
        by_responsible: [
          {
            user_id: "u1",
            label: "a@b.com",
            reserved: 10,
            consumed: 5,
            demand_count: 1,
          },
        ],
        demand_funnel: {
          criada: 1,
          priorizada: 0,
          executada: 0,
          concluida: 0,
          cancelada: 0,
        },
        trends: [
          { competencia: "2026-07", reserved: 10, consumed: 5, estorno: 0 },
        ],
        heatmap_area_system: [],
      },
    });
    expect(wb.sheets.map((s) => s.name)).toEqual([
      "Cobertura",
      "Funil Classify",
      "Tokens por Área",
      "Tokens por Responsável",
      "Trends",
    ]);
  });
});
