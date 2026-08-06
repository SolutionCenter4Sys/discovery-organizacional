/**
 * E2E unitário do fluxo CRUD → embed sync → classify (OpenAI mockado).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-e2e"),
}));

vi.mock("@/lib/tokens/feature", () => ({
  isTokensModuleEnabled: vi.fn(() => false),
}));

vi.mock("@/lib/catalog/sync-service-search-index", () => ({
  syncServiceSearchIndex: vi.fn(async () => undefined),
}));

vi.mock("@/lib/agents/openai-client", () => ({
  getOpenAI: vi.fn(() => ({
    embeddings: {
      create: vi.fn(async () => ({
        data: [{ embedding: Array(1536).fill(0.01) }],
      })),
    },
  })),
  callJsonAgent: vi.fn(),
  AGENT_MODEL: "gpt-4o",
}));

vi.mock("@/lib/db/catalog-retrieval-queries", () => ({
  hybridRetrieveCatalogServices: vi.fn(),
}));

import { pool } from "@/lib/db/pool";
import { createCatalogService } from "@/lib/db/catalog-services-queries";
import { syncServiceSearchIndex } from "@/lib/catalog/sync-service-search-index";
import { callJsonAgent } from "@/lib/agents/openai-client";
import { hybridRetrieveCatalogServices } from "@/lib/db/catalog-retrieval-queries";
import {
  classifyCatalogRequest,
  rejectHallucinatedId,
} from "@/lib/catalog/classify-request";

const mockedQuery = vi.mocked(pool.query);
const areaId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const serviceId = "11111111-2222-4333-8444-555555555555";

describe("catalog flow E2E (mocked)", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
    vi.clearAllMocks();
  });

  it("CRUD cria serviço e dispara sync de embed", async () => {
    mockedQuery
      .mockResolvedValueOnce({ rows: [{}], rowCount: 1 } as never) // area check
      .mockResolvedValueOnce({
        rows: [
          {
            id: serviceId,
            organization_id: "org-e2e",
            area_id: areaId,
            tipo_servico: "Demanda",
            nome: "Fechamento",
            descricao: "",
            entregavel_valor: null,
            custo_tokens: null,
            complexidade: "M",
            complexidade_label: "Média",
            frases_gatilho: ["fechamento"],
            perguntas_qualificacao: [],
            parametros: [],
            entregaveis_totais: [],
            sla_text: null,
            ativo: true,
            search_text: "",
            content_hash: null,
            created_at: "",
            updated_at: "",
          },
        ],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never) // systems del
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never) // processes del
      .mockResolvedValueOnce({
        rows: [
          {
            id: serviceId,
            organization_id: "org-e2e",
            area_id: areaId,
            tipo_servico: "Demanda",
            nome: "Fechamento",
            descricao: "",
            entregavel_valor: null,
            custo_tokens: 40,
            complexidade: "M",
            complexidade_label: "Média",
            frases_gatilho: ["fechamento"],
            perguntas_qualificacao: [],
            parametros: [],
            entregaveis_totais: [],
            sla_text: null,
            ativo: true,
            search_text: "",
            content_hash: null,
            created_at: "",
            updated_at: "",
            area_name: "Contábil",
          },
        ],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never); // audit

    const created = await createCatalogService({
      area_id: areaId,
      tipo_servico: "Demanda",
      nome: "Fechamento",
      frases_gatilho: ["fechamento"],
    });

    expect(created.id).toBe(serviceId);
    expect(created.custo_tokens).toBeNull();
    expect(syncServiceSearchIndex).toHaveBeenCalled();
  });

  it("classify rejeita ID fora da shortlist e persiste evento", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    vi.mocked(hybridRetrieveCatalogServices).mockResolvedValue([
      { id: serviceId, nome: "Fechamento", score: 1, lex_score: 1, sem_score: 0 },
    ]);
    vi.mocked(callJsonAgent).mockResolvedValue({
      service_id: "99999999-9999-4999-8999-999999999999",
      confidence: "high",
      needs_clarification: false,
      clarification_question: null,
      rationale: "hallucination",
    });

    mockedQuery.mockResolvedValue({ rows: [], rowCount: 1 } as never); // persistEvent

    const result = await classifyCatalogRequest({
      utterance: "preciso de fechamento fiscal",
    });

    expect(result.status).toBe("no_match");
    expect(result.service).toBeNull();
    expect(callJsonAgent).toHaveBeenCalled();
    expect(
      rejectHallucinatedId(
        "99999999-9999-4999-8999-999999999999",
        new Set([serviceId])
      )
    ).toBe(true);
  });
});
