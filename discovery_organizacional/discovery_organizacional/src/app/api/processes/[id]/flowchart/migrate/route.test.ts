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

vi.mock("@/lib/db/flowchart-queries", () => ({
  getCurrentFlowchart: vi.fn(),
  updateActiveFlowchart: vi.fn(),
}));
vi.mock("@/lib/flowchart/mermaid-to-reactflow", () => ({
  mermaidToReactFlow: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCurrentFlowchart, updateActiveFlowchart } from "@/lib/db/flowchart-queries";
import { mermaidToReactFlow } from "@/lib/flowchart/mermaid-to-reactflow";
import { POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("POST /api/processes/[id]/flowchart/migrate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await POST({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 sem fluxograma", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue(null);
    const res = (await POST({} as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("400 sem mermaid", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue({ mermaid_definition: null } as never);
    const res = (await POST({} as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("200 idempotente se já tem reactflow", async () => {
    const current = { id: "fc1", mermaid_definition: "flowchart LR", reactflow_json: { nodes: [] } };
    vi.mocked(getCurrentFlowchart).mockResolvedValue(current as never);
    const res = (await POST({} as never, ctx)) as { status: number; data: { id: string } };
    expect(res.status).toBe(200);
    expect(res.data.id).toBe("fc1");
    expect(mermaidToReactFlow).not.toHaveBeenCalled();
  });

  it("200 migra mermaid", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue({
      id: "fc1",
      mermaid_definition: "flowchart LR\nA-->B",
      reactflow_json: null,
    } as never);
    vi.mocked(mermaidToReactFlow).mockReturnValue({ json: { nodes: [{ id: "A" }], edges: [] }, warnings: [] } as never);
    vi.mocked(updateActiveFlowchart).mockResolvedValue({ id: "fc1" } as never);
    const res = (await POST({} as never, ctx)) as { status: number; data: { flowchart: unknown } };
    expect(res.status).toBe(200);
    expect(res.data.flowchart).toBeDefined();
  });
});
