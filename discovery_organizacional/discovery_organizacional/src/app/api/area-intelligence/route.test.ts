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
          choices: [{
            message: {
              content: JSON.stringify({
                dependencies: [],
                automation_packages: [],
                executive_summary: "Resumo",
                total_fte_saving: 1,
                total_roi_annual: 50000,
              }),
            },
          }],
        }),
      },
    };
  },
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { POST } from "./route";

describe("POST /api/area-intelligence", () => {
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
    const res = (await POST({ json: async () => ({ processes: [{ process_name: "A" }, { process_name: "B" }] }) } as never)) as {
      status: number;
    };
    expect(res.status).toBe(401);
  });

  it("400 com menos de 2 processos", async () => {
    const res = (await POST({ json: async () => ({ processes: [{ process_name: "A" }] }) } as never)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("500 sem OPENAI_API_KEY", async () => {
    delete process.env.OPENAI_API_KEY;
    const res = (await POST({ json: async () => ({ processes: [{ process_name: "A" }, { process_name: "B" }] }) } as never)) as {
      status: number;
    };
    expect(res.status).toBe(500);
  });

  it("200 retorna análise", async () => {
    const res = (await POST({
      json: async () => ({
        processes: [
          { process_name: "A", status: "mapped", responses: [], scores: null },
          { process_name: "B", status: "mapped", responses: [], scores: null },
        ],
      }),
    } as never)) as { status: number; data: { analysis: { executive_summary: string } } };
    expect(res.status).toBe(200);
    expect(res.data.analysis.executive_summary).toBe("Resumo");
  });
});
