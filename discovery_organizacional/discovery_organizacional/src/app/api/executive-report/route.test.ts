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
          choices: [{ message: { content: "# Relatório Executivo\n\nResumo." } }],
        }),
      },
    };
  },
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { POST } from "./route";

describe("POST /api/executive-report", () => {
  const origKey = process.env.OPENAI_API_KEY;
  const payload = {
    processes: [{ process_name: "Conciliação", area_name: "Financeiro", scores: null, pipeline_stage: "mapped" }],
    stats: { totalProcesses: 1, completedProcesses: 0, totalFteAnnual: 2, totalRoiAnnual: 100000 },
  };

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
    const res = (await POST({ json: async () => payload } as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("500 sem OPENAI_API_KEY", async () => {
    delete process.env.OPENAI_API_KEY;
    const res = (await POST({ json: async () => payload } as never)) as { status: number };
    expect(res.status).toBe(500);
  });

  it("200 retorna relatório Markdown", async () => {
    const res = (await POST({ json: async () => payload } as never)) as {
      status: number;
      data: { report: string };
    };
    expect(res.status).toBe(200);
    expect(res.data.report).toContain("Relatório");
  });
});
