import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-1"),
}));

vi.mock("@/lib/tokens/feature", () => ({
  isTokensModuleEnabled: vi.fn(() => true),
}));

import { pool } from "./pool";
import {
  createCatalogDeliverable,
  listCatalogDeliverables,
  reorderCatalogDeliverables,
} from "./catalog-deliverables-queries";

const mockedQuery = vi.mocked(pool.query);

describe("catalog-deliverables-queries", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
  });

  it("lista por serviço ordenado", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [
        { id: "d1", nome: "A", sort_order: 0 },
        { id: "d2", nome: "B", sort_order: 1 },
      ],
      rowCount: 2,
    } as never);
    const rows = await listCatalogDeliverables(
      "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
    );
    expect(rows).toHaveLength(2);
    expect(String(mockedQuery.mock.calls[0]?.[0])).toContain("sort_order");
  });

  it("create rejeita par SLA incompleto", async () => {
    mockedQuery.mockResolvedValueOnce({ rows: [{}], rowCount: 1 } as never);
    await expect(
      createCatalogDeliverable("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", {
        nome: "X",
        sla_valor: 2,
      })
    ).rejects.toThrow(/valor e unidade/);
  });

  it("create insere com sort_order auto", async () => {
    const serviceId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    mockedQuery
      .mockResolvedValueOnce({ rows: [{}], rowCount: 1 } as never) // assert service
      .mockResolvedValueOnce({ rows: [{ m: 0 }], rowCount: 1 } as never) // max
      .mockResolvedValueOnce({
        rows: [
          {
            id: "dddddddd-eeee-4fff-8000-111111111111",
            service_id: serviceId,
            organization_id: "org-1",
            nome: "Relatório",
            descricao: "",
            metrica: null,
            unidade: null,
            custo_tokens: 8,
            sla_text: null,
            sla_valor: null,
            sla_unidade: null,
            sort_order: 1,
            created_at: "",
            updated_at: "",
          },
        ],
        rowCount: 1,
      } as never);

    const row = await createCatalogDeliverable(serviceId, {
      nome: "Relatório",
      custo_tokens: 8,
    });
    expect(row.nome).toBe("Relatório");
    expect(row.sort_order).toBe(1);
  });

  it("reorder atualiza sort_order", async () => {
    const serviceId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const id1 = "11111111-2222-4333-8444-555555555555";
    const id2 = "22222222-3333-4444-8555-666666666666";
    mockedQuery
      .mockResolvedValueOnce({ rows: [{}], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          { id: id2, sort_order: 0 },
          { id: id1, sort_order: 1 },
        ],
        rowCount: 2,
      } as never);

    const rows = await reorderCatalogDeliverables(serviceId, [id2, id1]);
    expect(rows[0]?.id).toBe(id2);
  });
});
