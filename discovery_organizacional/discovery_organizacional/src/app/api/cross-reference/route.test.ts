import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("openai", () => ({
  default: class OpenAI {
    chat = {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{ message: { content: JSON.stringify({ duplicates: [], handoffs: [], inconsistencies: [], technology_map: { systems: [], integration_opportunities: [] }, area_summary: [] }) } }],
        }),
      },
    };
  },
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { POST } from "./route";

describe("POST /api/cross-reference", () => {
  const origKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "test-key";
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = origKey;
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ processes: [{ id: "p1" }, { id: "p2" }] }) };
    const res = (await POST(req as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 com menos de 2 processos", async () => {
    const req = { json: async () => ({ processes: [{ id: "p1" }] }) };
    const res = (await POST(req as never)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("500 sem OPENAI_API_KEY", async () => {
    delete process.env.OPENAI_API_KEY;
    const req = { json: async () => ({ processes: [{ id: "p1" }, { id: "p2" }] }) };
    const res = (await POST(req as never)) as { status: number };
    expect(res.status).toBe(500);
  });

  it("retorna análise cruzada", async () => {
    const req = {
      json: async () => ({
        processes: [
          { id: "p1", name: "A" },
          { id: "p2", name: "B" },
        ],
      }),
    };
    const res = (await POST(req as never)) as { status: number; data: { analysis: { duplicates: unknown[] } } };
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data.analysis.duplicates)).toBe(true);
  });
});
