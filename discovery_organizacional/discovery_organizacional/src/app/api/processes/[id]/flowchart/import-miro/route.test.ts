import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextRequest: class {},
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      data,
    }),
  },
}));

vi.mock("@/lib/db/require-auth", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  requireAuth: vi.fn(),
}));

vi.mock("@/lib/miro/feature", () => ({ isMiroFeatureEnabled: vi.fn() }));
vi.mock("@/lib/miro/feature-guard", () => ({
  miroFeatureDisabledResponse: () => ({ status: 503, data: { disabled: true } }),
}));
vi.mock("@/lib/miro/client", () => ({
  MiroClient: {
    forUser: vi.fn(),
  },
}));
vi.mock("@/lib/miro/normalizer", () => ({ normalizeMiroFrame: vi.fn() }));
vi.mock("@/lib/agents/ai-run", () => ({ newAiRun: vi.fn(() => ({ ai_run_id: "run1" })) }));
vi.mock("@/lib/flowchart/migrate-reactflow-json", () => ({ migrateReactFlowJson: vi.fn((x) => x) }));
vi.mock("@/lib/flowchart/reactflow-to-mermaid", () => ({
  reactFlowToMermaid: vi.fn(() => "flowchart LR\nA-->B"),
}));
vi.mock("@/lib/db/flowchart-queries", () => ({
  getCurrentFlowchart: vi.fn(),
  appendFlowchartVersion: vi.fn(),
}));
vi.mock("@/lib/db/queries", () => ({ promoteProcessToMapped: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/import/consolidate-imported-flow", () => ({
  resolveImportedConsolidated: vi.fn(() => Promise.resolve({ description: "imported", systems: [], actors: [], triggers: [], sources: [] })),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { MiroClient } from "@/lib/miro/client";
import { normalizeMiroFrame } from "@/lib/miro/normalizer";
import { appendFlowchartVersion, getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import { POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("POST /api/processes/[id]/flowchart/import-miro", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(true);
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(MiroClient.forUser).mockResolvedValue({
      listItemsInFrame: vi.fn().mockResolvedValue([]),
      listConnectors: vi.fn().mockResolvedValue([]),
      getBoard: vi.fn().mockResolvedValue({ name: "Board" }),
      listFrames: vi.fn().mockResolvedValue([{ id: "f1", title: "Frame" }]),
    } as never);
    vi.mocked(normalizeMiroFrame).mockReturnValue({
      json: { nodes: [], edges: [] },
      warnings: [],
      layoutSource: "miro",
      bboxCoverage: 1,
    } as never);
    vi.mocked(getCurrentFlowchart).mockResolvedValue(null);
    vi.mocked(appendFlowchartVersion).mockResolvedValue({ id: "fc-new", status: "approved" } as never);
  });

  it("503 feature desabilitada", async () => {
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(false);
    const res = (await POST({ json: async () => ({ boardId: "b1", frameId: "f1" }) } as never, ctx)) as {
      status: number;
    };
    expect(res.status).toBe(503);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await POST({ json: async () => ({ boardId: "b1", frameId: "f1" }) } as never, ctx)) as {
      status: number;
    };
    expect(res.status).toBe(401);
  });

  it("400 body inválido", async () => {
    const res = (await POST({ json: async () => ({ boardId: "b1" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("401 Miro não conectado", async () => {
    vi.mocked(MiroClient.forUser).mockResolvedValue(null);
    const res = (await POST({ json: async () => ({ boardId: "b1", frameId: "f1" }) } as never, ctx)) as {
      status: number;
    };
    expect(res.status).toBe(401);
  });

  it("200 importa frame", async () => {
    const res = (await POST({ json: async () => ({ boardId: "b1", frameId: "f1" }) } as never, ctx)) as {
      status: number;
      data: { flowchart: unknown };
    };
    expect(res.status).toBe(200);
    expect(res.data.flowchart).toBeDefined();
  });
});
