import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/catalog/embed-service", () => ({
  deleteServiceEmbeddings: vi.fn(async () => undefined),
  upsertServiceEmbedding: vi.fn(async () => ({ ok: true })),
}));

import { pool } from "@/lib/db/pool";
import {
  deleteServiceEmbeddings,
  upsertServiceEmbedding,
} from "@/lib/catalog/embed-service";
import { syncServiceSearchIndex } from "./sync-service-search-index";
import type { CatalogService } from "@/types/catalog";

const mockedQuery = vi.mocked(pool.query);

const baseService: CatalogService = {
  id: "11111111-2222-4333-8444-555555555555",
  organization_id: "org-1",
  area_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  tipo_servico: "Demanda",
  nome: "Fechamento",
  descricao: "desc",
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
  system_ids: [],
  process_ids: [],
  deliverables: [],
};

describe("syncServiceSearchIndex", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
    vi.mocked(deleteServiceEmbeddings).mockClear();
    vi.mocked(upsertServiceEmbedding).mockClear();
  });

  it("soft-delete limpa search e remove embeddings", async () => {
    mockedQuery.mockResolvedValue({ rows: [], rowCount: 1 } as never);
    await syncServiceSearchIndex({ ...baseService, ativo: false });
    expect(mockedQuery.mock.calls[0]?.[0]).toContain("search_text = ''");
    expect(deleteServiceEmbeddings).toHaveBeenCalledWith(baseService.id);
    expect(upsertServiceEmbedding).not.toHaveBeenCalled();
  });

  it("skip quando hash já igual", async () => {
    const { composeFromCatalogService } = await import(
      "./compose-service-document"
    );
    const doc = composeFromCatalogService(baseService, {
      system_names: [],
      process_names: [],
    });
    await syncServiceSearchIndex({
      ...baseService,
      search_text: doc.text,
      content_hash: doc.hash,
    });
    expect(upsertServiceEmbedding).not.toHaveBeenCalled();
  });

  it("ativo atualiza texto e chama upsert", async () => {
    mockedQuery.mockResolvedValue({ rows: [], rowCount: 1 } as never);
    await syncServiceSearchIndex(baseService);
    expect(mockedQuery.mock.calls[0]?.[0]).toContain("search_text = $2");
    expect(upsertServiceEmbedding).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceId: baseService.id,
        organizationId: "org-1",
        swallowErrors: true,
      })
    );
  });
});
