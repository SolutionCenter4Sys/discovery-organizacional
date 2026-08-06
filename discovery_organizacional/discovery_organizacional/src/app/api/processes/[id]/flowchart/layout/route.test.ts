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
vi.mock("@/lib/flowchart/layout-dagre", () => ({ applyDagreLayout: vi.fn((json) => json) }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCurrentFlowchart, updateActiveFlowchart } from "@/lib/db/flowchart-queries";
import { POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("POST /api/processes/[id]/flowchart/layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await POST({ json: async () => ({}) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 sem reactflow_json", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue({ id: "fc1", reactflow_json: null } as never);
    const res = (await POST({ json: async () => ({}) } as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("200 aplica layout", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue({
      id: "fc1",
      reactflow_json: { nodes: [], edges: [] },
    } as never);
    vi.mocked(updateActiveFlowchart).mockResolvedValue({ id: "fc1" } as never);
    const res = (await POST({ json: async () => ({ direction: "LR" }) } as never, ctx)) as {
      status: number;
    };
    expect(res.status).toBe(200);
  });
});
