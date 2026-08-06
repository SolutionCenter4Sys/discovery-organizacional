import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-test-uuid"),
}));

import { pool } from "./pool";
import {
  createCatalogResponsible,
  listCatalogResponsibles,
} from "./catalog-queries";

const mockedQuery = vi.mocked(pool.query);

describe("catalog responsibles queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createCatalogResponsible requires name trim non-empty", async () => {
    await expect(
      createCatalogResponsible({ name: "   " }, "org-test-uuid")
    ).rejects.toThrow("Nome é obrigatório");
  });

  it("listCatalogResponsibles passes area_id filter when provided", async () => {
    mockedQuery.mockResolvedValue({ rows: [], rowCount: 0 } as never);

    await listCatalogResponsibles("org-test-uuid", {
      area_id: "550e8400-e29b-41d4-a716-446655440000",
    });

    const sql = String(mockedQuery.mock.calls[0]?.[0] ?? "");
    expect(sql).toContain("cr.area_id = $2");
    expect(mockedQuery.mock.calls[0]?.[1]).toEqual([
      "org-test-uuid",
      "550e8400-e29b-41d4-a716-446655440000",
    ]);
  });

  it("listCatalogResponsibles rejects invalid area_id UUID", async () => {
    await expect(
      listCatalogResponsibles("org-test-uuid", { area_id: "not-a-uuid" })
    ).rejects.toThrow("area_id inválido");
  });
});
