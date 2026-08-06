import { describe, expect, it, vi } from "vitest";
import { persistFlowAutosave } from "./flow-autosave-persist";
import type { ReactFlowJson } from "@/types";

const sampleJson: ReactFlowJson = {
  version: 1,
  nodes: [
    {
      id: "n1",
      type: "action",
      position: { x: 0, y: 0 },
      data: { label: "Teste", source: "human" },
    },
  ],
  edges: [],
};

describe("useFlowAutosave / persistFlowAutosave", () => {
  it("envia expected_generation no body do PUT", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ edit_generation: 1 }),
    });

    await persistFlowAutosave({
      processId: "proc-1",
      payload: sampleJson,
      generation: 0,
      fetchFn: fetchMock,
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.expected_generation).toBe(0);
    expect(body.reactflow_json).toEqual(sampleJson);
  });

  it("retorna edit_generation incrementada após save bem-sucedido", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ edit_generation: 4 }),
    });

    const result = await persistFlowAutosave({
      processId: "proc-1",
      payload: sampleJson,
      generation: 3,
      fetchFn: fetchMock,
    });

    expect(result).toEqual({ ok: true, edit_generation: 4 });
  });

  it("retorna conflict em 409 com payload do servidor", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: "Conflito de versão",
        current_generation: 3,
        reactflow_json: sampleJson,
      }),
    });

    const result = await persistFlowAutosave({
      processId: "proc-1",
      payload: sampleJson,
      generation: 0,
      fetchFn: fetchMock,
    });

    expect(result).toEqual({
      ok: false,
      kind: "conflict",
      payload: expect.objectContaining({ current_generation: 3 }),
    });
  });
});
