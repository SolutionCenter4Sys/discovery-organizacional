import { beforeEach, describe, expect, it, vi } from "vitest";

const validateTopologyMock = vi.fn();
const graphToReactFlowMock = vi.fn();
const persistVisualImportMock = vi.fn();
const appendFlowchartVersionMock = vi.fn();

vi.mock("next/server", () => {
  class MockNextRequest {
    private bodyText: string;

    constructor(_url: string, init?: { body?: string }) {
      this.bodyText = init?.body ?? "{}";
    }

    async json() {
      return JSON.parse(this.bodyText);
    }
  }

  class MockNextResponse {
    status: number;
    private data: unknown;

    constructor(data: unknown, init?: { status?: number }) {
      this.data = data;
      this.status = init?.status ?? 200;
    }

    static json(data: unknown, init?: { status?: number }) {
      return new MockNextResponse(data, init);
    }

    async json() {
      return this.data;
    }
  }

  return { NextRequest: MockNextRequest, NextResponse: MockNextResponse };
});

vi.mock("@/lib/db/require-auth", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  requireAuth: vi.fn().mockResolvedValue({
    userId: "user-1",
    email: "analista@foursys.com",
    role: "analista",
  }),
}));

vi.mock("@/lib/db/flowchart-queries", () => ({
  appendFlowchartVersion: (...args: unknown[]) =>
    appendFlowchartVersionMock(...args),
}));

vi.mock("@/lib/import/fidelity/validate-topology", () => ({
  validateTopology: (...args: unknown[]) => validateTopologyMock(...args),
}));

vi.mock("@/lib/import/normalize/graph-to-reactflow", () => ({
  graphToReactFlow: (...args: unknown[]) => graphToReactFlowMock(...args),
}));

vi.mock("@/lib/flowchart/reactflow-to-mermaid", () => ({
  reactFlowToMermaid: vi.fn(() => "flowchart LR\nA-->B"),
}));

vi.mock("@/lib/import/persist-visual-import", () => ({
  persistVisualImport: (...args: unknown[]) => persistVisualImportMock(...args),
}));

import { NextRequest } from "next/server";
import { POST } from "./route";

const sampleJson = {
  version: 1,
  nodes: [],
  edges: [],
};

const sampleImportGraph = {
  nodes: [{ id: "n1", label: "Início", shape: "rectangle" as const }],
  edges: [],
  method: "vision" as const,
};

const approvedFlowchart = {
  id: "fc-1",
  version: 2,
  status: "approved",
  reactflow_json: sampleJson,
  mermaid_definition: "flowchart LR\nA-->B",
  source_type: "file",
};

function makeApplyRequest(body: unknown) {
  return new NextRequest(
    "http://localhost/api/processes/proc-1/flowchart/upload-document/apply",
    { body: JSON.stringify(body) }
  );
}

describe("POST /flowchart/upload-document/apply", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    validateTopologyMock.mockReturnValue({ ok: true, errors: [], warnings: [] });
    graphToReactFlowMock.mockReturnValue({
      json: sampleJson,
      warnings: [],
      layoutSource: "preserved",
      bboxCoverage: 1,
    });
    persistVisualImportMock.mockResolvedValue({
      flowchart: approvedFlowchart,
      warnings: [],
    });
  });

  it("retorna 400 quando importGraph ausente", async () => {
    const req = makeApplyRequest({ fileName: "doc.png", importMeta: {} });
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(400);
    expect(persistVisualImportMock).not.toHaveBeenCalled();
  });

  it("avisos BPM no confirm não bloqueiam persistVisualImport", async () => {
    validateTopologyMock.mockReturnValue({
      ok: true,
      errors: [],
      warnings: [
        {
          code: "DECISION_WRONG_OUT_DEGREE",
          severity: "warning",
          message: "Decisão com grau de saída inválido",
          nodeId: "d1",
        },
      ],
    });

    const req = makeApplyRequest({
      importGraph: sampleImportGraph,
      fileName: "doc.png",
      importMeta: {
        method: "vision",
        mimeType: "image/png",
        ai_run_id: "run-1",
        layoutSource: "preserved",
        bboxCoverage: 1,
      },
    });
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(201);
    expect(persistVisualImportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        warnings: expect.arrayContaining(["Decisão com grau de saída inválido"]),
      })
    );
    expect(persistVisualImportMock).toHaveBeenCalledOnce();
  });

  it("grafo válido → persistVisualImport uma vez → 201 com flowchart (D-10)", async () => {
    const req = makeApplyRequest({
      importGraph: sampleImportGraph,
      fileName: "diagrama.png",
      importMeta: {
        method: "vision",
        mimeType: "image/png",
        ai_run_id: "run-1",
        layoutSource: "preserved",
        bboxCoverage: 1,
      },
    });
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.flowchart.status).toBe("approved");
    expect(validateTopologyMock).toHaveBeenCalledWith(sampleImportGraph);
    expect(graphToReactFlowMock).toHaveBeenCalledWith(
      sampleImportGraph,
      expect.objectContaining({ aiRunId: "run-1" })
    );
    expect(persistVisualImportMock).toHaveBeenCalledTimes(1);
    expect(persistVisualImportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        processId: "proc-1",
        userId: "user-1",
        fileName: "diagrama.png",
        mimeType: "image/png",
        method: "vision",
      })
    );
  });

  it("warnings no grafo não bloqueiam persist — 201 com warnings (D-19)", async () => {
    const graphWarnings = ["PDF multi-página"];
    const graphWithWarnings = { ...sampleImportGraph, warnings: graphWarnings };
    persistVisualImportMock.mockResolvedValue({
      flowchart: approvedFlowchart,
      warnings: graphWarnings,
    });

    const req = makeApplyRequest({
      importGraph: graphWithWarnings,
      fileName: "doc.pdf",
      importMeta: {
        method: "vision",
        mimeType: "application/pdf",
        ai_run_id: "run-2",
      },
    });
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.warnings).toEqual(graphWarnings);
    expect(persistVisualImportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        warnings: expect.arrayContaining(graphWarnings),
      })
    );
  });
});
