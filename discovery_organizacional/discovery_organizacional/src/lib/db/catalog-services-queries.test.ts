import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-test-uuid"),
}));

vi.mock("@/lib/tokens/feature", () => ({
  isTokensModuleEnabled: vi.fn(() => false),
}));

vi.mock("@/lib/catalog/sync-service-search-index", () => ({
  syncServiceSearchIndex: vi.fn(async () => undefined),
}));

import { pool } from "./pool";
import { isTokensModuleEnabled } from "@/lib/tokens/feature";
import {
  createCatalogService,
  normalizeSlaPair,
  softDeleteCatalogService,
  stripTokensFields,
  updateCatalogService,
} from "./catalog-services-queries";
import { syncServiceSearchIndex } from "@/lib/catalog/sync-service-search-index";

const mockedQuery = vi.mocked(pool.query);

describe("stripTokensFields", () => {
  it("nullifica custo_tokens quando Tokens OFF", () => {
    vi.mocked(isTokensModuleEnabled).mockReturnValue(false);
    const result = stripTokensFields({
      id: "1",
      custo_tokens: 40,
      nome: "X",
    });
    expect(result.custo_tokens).toBeNull();
    expect(result.nome).toBe("X");
  });

  it("preserva custo_tokens quando Tokens ON", () => {
    vi.mocked(isTokensModuleEnabled).mockReturnValue(true);
    const result = stripTokensFields({
      id: "1",
      custo_tokens: 40,
      nome: "X",
    });
    expect(result.custo_tokens).toBe(40);
  });
});

describe("createCatalogService", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
    vi.mocked(isTokensModuleEnabled).mockReturnValue(false);
  });

  it("rejeita nome vazio", async () => {
    await expect(
      createCatalogService({
        area_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        tipo_servico: "Demanda",
        nome: "  ",
      })
    ).rejects.toThrow(/Nome/);
  });

  it("insere com custo_tokens null quando Tokens OFF", async () => {
    const areaId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const serviceId = "11111111-2222-4333-8444-555555555555";

    mockedQuery
      // area check
      .mockResolvedValueOnce({ rows: [{}], rowCount: 1 } as never)
      // insert
      .mockResolvedValueOnce({
        rows: [
          {
            id: serviceId,
            organization_id: "org-test-uuid",
            area_id: areaId,
            tipo_servico: "Demanda",
            nome: "Serviço A",
            descricao: "",
            entregavel_valor: null,
            custo_tokens: null,
            complexidade: "M",
            complexidade_label: "Média",
            frases_gatilho: [],
            perguntas_qualificacao: [],
            parametros: [],
            entregaveis_totais: [],
            sla_text: null,
            sla_valor: null,
            sla_unidade: null,
            ativo: true,
            search_text: "",
            content_hash: null,
            created_at: "",
            updated_at: "",
          },
        ],
        rowCount: 1,
      } as never)
      // replace systems delete
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      // replace processes delete
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      // getCatalogService select
      .mockResolvedValueOnce({
        rows: [
          {
            id: serviceId,
            organization_id: "org-test-uuid",
            area_id: areaId,
            tipo_servico: "Demanda",
            nome: "Serviço A",
            descricao: "",
            entregavel_valor: null,
            custo_tokens: 99,
            complexidade: "M",
            complexidade_label: "Média",
            frases_gatilho: [],
            perguntas_qualificacao: [],
            parametros: [],
            entregaveis_totais: [],
            sla_text: null,
            sla_valor: null,
            sla_unidade: null,
            ativo: true,
            search_text: "",
            content_hash: null,
            created_at: "",
            updated_at: "",
            area_name: "TI",
          },
        ],
        rowCount: 1,
      } as never)
      // loadLinkIds systems
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      // loadLinkIds processes
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      // audit
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const result = await createCatalogService(
      {
        area_id: areaId,
        tipo_servico: "Demanda",
        nome: "Serviço A",
        custo_tokens: 99,
      },
      { actorUserId: "user-1" }
    );

    expect(result.custo_tokens).toBeNull();
    const insertArgs = mockedQuery.mock.calls[1]?.[1] as unknown[];
    // custo_tokens position in INSERT values
    expect(insertArgs[6]).toBeNull();
  });

  it("insere sla_valor e sla_unidade quando tipado fornecido", async () => {
    const areaId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const serviceId = "11111111-2222-4333-8444-555555555555";
    const row = {
      id: serviceId,
      organization_id: "org-test-uuid",
      area_id: areaId,
      tipo_servico: "Demanda",
      nome: "Serviço SLA",
      descricao: "",
      entregavel_valor: null,
      custo_tokens: null,
      complexidade: "M",
      complexidade_label: "Média",
      frases_gatilho: [],
      perguntas_qualificacao: [],
      parametros: [],
      entregaveis_totais: [],
      sla_text: "notas",
      sla_valor: 2,
      sla_unidade: "dias_uteis",
      ativo: true,
      search_text: "",
      content_hash: null,
      created_at: "",
      updated_at: "",
      area_name: "TI",
    };

    mockedQuery
      .mockResolvedValueOnce({ rows: [{}], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [row], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [row], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    await createCatalogService({
      area_id: areaId,
      tipo_servico: "Demanda",
      nome: "Serviço SLA",
      sla_valor: 2,
      sla_unidade: "dias_uteis",
      sla_text: "notas",
    });

    const insertArgs = mockedQuery.mock.calls[1]?.[1] as unknown[];
    expect(insertArgs[14]).toBe(2);
    expect(insertArgs[15]).toBe("dias_uteis");
  });

  it("rejeita par SLA incompleto", async () => {
    await expect(
      createCatalogService({
        area_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        tipo_servico: "Demanda",
        nome: "X",
        sla_valor: 2,
      })
    ).rejects.toThrow(/valor e unidade/);
  });
});

describe("normalizeSlaPair", () => {
  it("aceita ambos null", () => {
    expect(normalizeSlaPair({})).toEqual({
      sla_valor: null,
      sla_unidade: null,
    });
  });

  it("rejeita valor ≤ 0", () => {
    expect(() =>
      normalizeSlaPair({ sla_valor: 0, sla_unidade: "dias_corridos" })
    ).toThrow(/maior que zero/);
  });

  it("rejeita unidade inválida", () => {
    expect(() =>
      normalizeSlaPair({ sla_valor: 1, sla_unidade: "horas_uteis" })
    ).toThrow(/unidade de SLA válida/);
  });
});

describe("updateCatalogService SLA audit", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
    vi.mocked(isTokensModuleEnabled).mockReturnValue(false);
  });

  it("whitelist aceita sla_* e audit after inclui campos (action=update)", async () => {
    const serviceId = "11111111-2222-4333-8444-555555555555";
    const before = {
      id: serviceId,
      organization_id: "org-test-uuid",
      area_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      tipo_servico: "Demanda",
      nome: "Serviço A",
      descricao: "",
      entregavel_valor: null,
      custo_tokens: null,
      complexidade: "M" as const,
      complexidade_label: "Média",
      frases_gatilho: [] as string[],
      perguntas_qualificacao: [] as string[],
      parametros: [],
      entregaveis_totais: [],
      sla_text: null,
      sla_valor: null,
      sla_unidade: null,
      ativo: true,
      search_text: "",
      content_hash: null,
      created_at: "",
      updated_at: "",
      area_name: "TI",
      system_ids: [] as string[],
      process_ids: [] as string[],
    };
    const after = {
      ...before,
      sla_valor: 8,
      sla_unidade: "horas_corridas" as const,
      sla_text: "expediente",
    };

    mockedQuery
      // get existing
      .mockResolvedValueOnce({ rows: [before], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never) // links sys
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never) // links proc
      // UPDATE
      .mockResolvedValueOnce({ rows: [after], rowCount: 1 } as never)
      // get after
      .mockResolvedValueOnce({ rows: [after], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      // audit
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    await updateCatalogService(
      serviceId,
      {
        sla_valor: 8,
        sla_unidade: "horas_corridas",
        sla_text: "expediente",
      },
      { actorUserId: "user-1" }
    );

    const updateSql = String(mockedQuery.mock.calls[3]?.[0]);
    expect(updateSql).toMatch(/sla_valor/);
    expect(updateSql).toMatch(/sla_unidade/);
    const auditArgs = mockedQuery.mock.calls[7]?.[1] as unknown[];
    expect(auditArgs[3]).toBe("update");
    const afterJson = JSON.parse(String(auditArgs[5])) as {
      sla_valor: number;
      sla_unidade: string;
      sla_text: string;
    };
    expect(afterJson.sla_valor).toBe(8);
    expect(afterJson.sla_unidade).toBe("horas_corridas");
    expect(afterJson.sla_text).toBe("expediente");
  });
});

describe("softDeleteCatalogService", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
    vi.mocked(syncServiceSearchIndex).mockClear();
    vi.mocked(isTokensModuleEnabled).mockReturnValue(false);
  });

  it("marca ativo=false, audita e sincroniza índice", async () => {
    const serviceId = "11111111-2222-4333-8444-555555555555";
    const base = {
      id: serviceId,
      organization_id: "org-test-uuid",
      area_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      tipo_servico: "Demanda",
      nome: "Serviço A",
      descricao: "",
      entregavel_valor: null,
      custo_tokens: null,
      complexidade: "M",
      complexidade_label: "Média",
      frases_gatilho: [],
      perguntas_qualificacao: [],
      parametros: [],
      entregaveis_totais: [],
      sla_text: null,
      sla_valor: null,
      sla_unidade: null,
      search_text: "",
      content_hash: null,
      created_at: "",
      updated_at: "",
      area_name: "TI",
    };

    mockedQuery
      .mockResolvedValueOnce({
        rows: [{ ...base, ativo: true }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [{ ...base, ativo: false }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const result = await softDeleteCatalogService(serviceId, {
      actorUserId: "user-1",
    });

    expect(result?.ativo).toBe(false);
    const updateSql = String(mockedQuery.mock.calls[3]?.[0]);
    expect(updateSql).toContain("ativo = false");
    const auditArgs = mockedQuery.mock.calls[7]?.[1] as unknown[];
    expect(auditArgs[3]).toBe("soft_delete");
    expect(syncServiceSearchIndex).toHaveBeenCalledWith(
      expect.objectContaining({ id: serviceId, ativo: false })
    );
  });
});
