import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => {
  class MockNextResponse {
    status: number;
    body: unknown;
    headers: Record<string, string>;
    constructor(body: unknown, init?: { status?: number; headers?: Record<string, string> }) {
      this.body = body;
      this.status = init?.status ?? 200;
      this.headers = init?.headers ?? {};
    }
  }
  return {
    NextRequest: class {},
    NextResponse: Object.assign(MockNextResponse, {
      json: (data: unknown, init?: { status?: number }) => ({
        status: init?.status ?? 200,
        data,
      }),
    }),
  };
});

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

vi.mock("@/lib/db/flowchart-queries", () => ({ getCurrentFlowchart: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import { GET } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };
const flowchart = {
  version: 1,
  mermaid_definition: "flowchart LR\nA-->B",
  systems: ["SAP"],
  consolidated_input: { description: "Desc", actors: ["Analista"], triggers: [] },
  approved_at: null,
};

describe("GET /api/processes/[id]/flowchart/export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(getCurrentFlowchart).mockResolvedValue(flowchart as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { url: "http://localhost/api/processes/p1/flowchart/export" };
    const res = (await GET(req as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("404 sem mermaid", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue(null);
    const req = { url: "http://localhost/api/processes/p1/flowchart/export" };
    const res = (await GET(req as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("200 export mmd", async () => {
    const req = { url: "http://localhost/api/processes/p1/flowchart/export?format=mmd" };
    const res = (await GET(req as never, ctx)) as { status: number; body: string };
    expect(res.status).toBe(200);
    expect(res.body).toContain("flowchart LR");
  });

  it("400 formato inválido", async () => {
    const req = { url: "http://localhost/api/processes/p1/flowchart/export?format=png" };
    const res = (await GET(req as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });
});
