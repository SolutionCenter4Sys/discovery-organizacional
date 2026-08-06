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

vi.mock("@/lib/db/queries", () => ({
  getProcess: vi.fn(),
  upsertResponse: vi.fn(),
}));
vi.mock("@/lib/db/flowchart-queries", () => ({ getCurrentFlowchart: vi.fn() }));
vi.mock("@/lib/agents/automation-prefill", () => ({ runAutomationPrefill: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getProcess } from "@/lib/db/queries";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import { runAutomationPrefill } from "@/lib/agents/automation-prefill";
import { POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("POST /api/processes/[id]/automation-prefill", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(getProcess).mockResolvedValue({ id: "p1", process_name: "Conciliação" } as never);
    vi.mocked(getCurrentFlowchart).mockResolvedValue({
      mermaid_definition: "flowchart LR\nA-->B",
      systems: [],
      consolidated_input: { actors: [] },
    } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await POST({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("404 processo inexistente", async () => {
    vi.mocked(getProcess).mockResolvedValue(null);
    const res = (await POST({} as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("422 sem fluxograma", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue(null);
    const res = (await POST({} as never, ctx)) as { status: number };
    expect(res.status).toBe(422);
  });

  it("executa prefill e retorna resultado", async () => {
    vi.mocked(runAutomationPrefill).mockResolvedValue({
      answers: [{ questionNumber: 1, questionKey: "q1", answer: "sim", score: 3, confidence: "high", rationale: "ok" }],
    } as never);
    const res = (await POST({} as never, ctx)) as { status: number; data: { savedCount: number } };
    expect(res.status).toBe(200);
    expect(res.data.savedCount).toBe(1);
  });
});
