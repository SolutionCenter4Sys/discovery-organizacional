import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/org/context", () => ({
  getOrganizationId: vi.fn(() => "org-1"),
}));

vi.mock("@/lib/db/catalog-services-queries", () => ({
  getCatalogService: vi.fn(),
  listCatalogServiceChildren: vi.fn(async () => []),
  isExecutableService: (s: { complexidade?: string | null }) =>
    s.complexidade != null,
}));

import { pool } from "./pool";
import {
  getCatalogService,
  listCatalogServiceChildren,
} from "@/lib/db/catalog-services-queries";
import {
  createTokensDemand,
  transitionTokensDemand,
} from "./tokens-queries";
import { computeSlaDueAt } from "@/lib/catalog/sla";

const mockedQuery = vi.mocked(pool.query);
const mockedGetService = vi.mocked(getCatalogService);
const mockedListChildren = vi.mocked(listCatalogServiceChildren);

const demandRow = {
  id: "11111111-2222-4333-8444-555555555555",
  organization_id: "org-1",
  area_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  service_id: null as string | null,
  title: "Demanda X",
  status: "criada",
  competencia: "2026-07",
  custo_tokens: 10,
  sla_valor: null as number | null,
  sla_unidade: null as string | null,
  sla_text: null as string | null,
  sla_due_at: null as string | null,
  created_by: null,
  created_at: "2026-07-31T12:00:00.000Z",
  updated_at: "",
};

describe("tokens demands FSM", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
    mockedGetService.mockReset();
    mockedListChildren.mockReset();
    mockedListChildren.mockResolvedValue([]);
  });

  it("criar demanda não escreve no ledger", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [demandRow],
      rowCount: 1,
    } as never);

    await createTokensDemand({
      area_id: demandRow.area_id,
      title: "Demanda X",
      competencia: "2026-07",
      custo_tokens: 10,
    });

    expect(mockedQuery).toHaveBeenCalledTimes(1);
    const sql = String(mockedQuery.mock.calls[0]?.[0]);
    expect(sql).toContain("INSERT INTO tokens_demands");
    expect(sql).not.toContain("tokens_ledger");
    expect(mockedGetService).not.toHaveBeenCalled();
  });

  it("snapshot SLA tipado quando service_id + serviço tipado", async () => {
    const serviceId = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
    const inserted = {
      ...demandRow,
      service_id: serviceId,
      created_at: "2026-07-31T12:00:00.000Z",
    };
    const due = computeSlaDueAt(
      new Date(inserted.created_at),
      2,
      "dias_uteis"
    );
    const snapped = {
      ...inserted,
      sla_valor: 2,
      sla_unidade: "dias_uteis",
      sla_text: "notas",
      sla_due_at: due.toISOString(),
    };

    mockedQuery
      .mockResolvedValueOnce({ rows: [inserted], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [snapped], rowCount: 1 } as never);
    mockedGetService.mockResolvedValueOnce({
      id: serviceId,
      organization_id: "org-1",
      area_id: demandRow.area_id,
      tipo_servico: "Demanda",
      nome: "Svc",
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
    });

    const result = await createTokensDemand({
      area_id: demandRow.area_id,
      title: "Demanda X",
      competencia: "2026-07",
      custo_tokens: 10,
      service_id: serviceId,
    });

    expect(result.sla_valor).toBe(2);
    expect(result.sla_unidade).toBe("dias_uteis");
    expect(result.sla_due_at).toBe(due.toISOString());
    const updateSql = String(mockedQuery.mock.calls[1]?.[0]);
    expect(updateSql).toContain("sla_due_at");
  });

  it("service_id sem tipado → UPDATE qualification sem SLA", async () => {
    const serviceId = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
    const inserted = { ...demandRow, service_id: serviceId };
    const snapped = {
      ...inserted,
      qualification_schema_snapshot: [],
      qualification_answers: {},
      qualification_incomplete: false,
    };
    mockedQuery
      .mockResolvedValueOnce({ rows: [inserted], rowCount: 1 } as never)
      .mockResolvedValueOnce({ rows: [snapped], rowCount: 1 } as never);
    mockedGetService.mockResolvedValueOnce({
      id: serviceId,
      organization_id: "org-1",
      area_id: demandRow.area_id,
      tipo_servico: "Demanda",
      nome: "Svc",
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
      qualification_schema: [],
      ativo: true,
      search_text: "",
      content_hash: null,
      created_at: "",
      updated_at: "",
    });

    const result = await createTokensDemand({
      area_id: demandRow.area_id,
      title: "Demanda X",
      competencia: "2026-07",
      custo_tokens: 10,
      service_id: serviceId,
    });

    expect(mockedQuery).toHaveBeenCalledTimes(2);
    const updateSql = String(mockedQuery.mock.calls[1]?.[0]);
    expect(updateSql).toContain("qualification_schema_snapshot");
    expect(updateSql).not.toContain("sla_due_at");
    expect(result.qualification_incomplete).toBe(false);
  });

  it("priorizar gera reserva e não falha por saldo", async () => {
    mockedQuery
      // getTokensDemand
      .mockResolvedValueOnce({
        rows: [{ ...demandRow, area_name: "TI" }],
        rowCount: 1,
      } as never)
      // insertLedger reserva
      .mockResolvedValueOnce({
        rows: [{ id: "led-1", entry_type: "reserva", amount: 10 }],
        rowCount: 1,
      } as never)
      // update status
      .mockResolvedValueOnce({
        rows: [{ ...demandRow, status: "priorizada" }],
        rowCount: 1,
      } as never);

    const result = await transitionTokensDemand(
      demandRow.id,
      "priorizada"
    );
    expect(result.status).toBe("priorizada");
    const ledgerSql = String(mockedQuery.mock.calls[1]?.[0]);
    expect(ledgerSql).toContain("INSERT INTO tokens_ledger");
    expect(mockedQuery.mock.calls[1]?.[1]).toEqual(
      expect.arrayContaining(["reserva", 10])
    );
  });

  it("concluir gera estorno + debito", async () => {
    mockedQuery
      .mockResolvedValueOnce({
        rows: [{ ...demandRow, status: "executada" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [{ entry_type: "estorno" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [{ entry_type: "debito" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [{ ...demandRow, status: "concluida" }],
        rowCount: 1,
      } as never);

    const result = await transitionTokensDemand(demandRow.id, "concluida");
    expect(result.status).toBe("concluida");
    const types = mockedQuery.mock.calls
      .slice(1, 3)
      .map((c) => (c[1] as unknown[])[4]);
    expect(types).toEqual(["estorno", "debito"]);
  });

  it("cancelar priorizada gera estorno", async () => {
    mockedQuery
      .mockResolvedValueOnce({
        rows: [{ ...demandRow, status: "priorizada" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [{ entry_type: "estorno" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [{ ...demandRow, status: "cancelada" }],
        rowCount: 1,
      } as never);

    const result = await transitionTokensDemand(demandRow.id, "cancelada");
    expect(result.status).toBe("cancelada");
    expect((mockedQuery.mock.calls[1]?.[1] as unknown[])[4]).toBe("estorno");
  });

  it("rejeita transição inválida", async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ ...demandRow, status: "concluida" }],
      rowCount: 1,
    } as never);
    await expect(
      transitionTokensDemand(demandRow.id, "priorizada")
    ).rejects.toThrow(/Transição inválida/);
  });
});
