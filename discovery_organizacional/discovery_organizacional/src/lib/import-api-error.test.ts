import { describe, expect, it, vi } from "vitest";

import { ImportApiError, applyVisualImport } from "./supabase-queries";

describe("ImportApiError", () => {
  it("expõe status, code e details em erro 422", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      statusText: "Unprocessable Entity",
      json: async () => ({
        error: "Topologia inválida: nó de decisão sem saída 'não'.",
        code: "TOPOLOGY_INVALID",
        details: [{ message: "Nó d1 inválido", nodeId: "d1" }],
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      applyVisualImport("proc_1", {
        importGraph: { nodes: [], edges: [] },
        fileName: "fluxo.png",
        importMeta: {
          fileName: "fluxo.png",
          mimeType: "image/png",
          ai_run_id: "run-1",
          layoutSource: "vision",
          bboxCoverage: 1,
        },
      })
    ).rejects.toMatchObject({
      name: "ImportApiError",
      status: 422,
      code: "TOPOLOGY_INVALID",
      details: [{ message: "Nó d1 inválido", nodeId: "d1" }],
    });

    try {
      await applyVisualImport("proc_1", {
        importGraph: { nodes: [], edges: [] },
        fileName: "fluxo.png",
        importMeta: {
          fileName: "fluxo.png",
          mimeType: "image/png",
          ai_run_id: "run-1",
          layoutSource: "vision",
          bboxCoverage: 1,
        },
      });
      throw new Error("expected to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(ImportApiError);
      expect((err as ImportApiError).message).toContain("Topologia inválida");
      expect((err as ImportApiError).details).toHaveLength(1);
    }
  });
});
