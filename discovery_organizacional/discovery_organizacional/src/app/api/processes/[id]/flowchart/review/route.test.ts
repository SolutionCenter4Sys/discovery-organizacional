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
vi.mock("@/lib/agents/exception-reviewer", () => ({ runExceptionReviewer: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCurrentFlowchart, updateActiveFlowchart } from "@/lib/db/flowchart-queries";
import { runExceptionReviewer } from "@/lib/agents/exception-reviewer";
import { POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("POST /api/processes/[id]/flowchart/review", () => {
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

  it("400 status inválido", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue({ status: "approved", consolidated_input: {} } as never);
    const res = (await POST({} as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("200 gera review_form", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue({
      status: "coherent",
      consolidated_input: { description: "x" },
    } as never);
    vi.mocked(runExceptionReviewer).mockResolvedValue({ questions: [] } as never);
    vi.mocked(updateActiveFlowchart).mockResolvedValue({ status: "reviewing" } as never);
    const res = (await POST({} as never, ctx)) as { status: number; data: { status: string } };
    expect(res.status).toBe(200);
    expect(res.data.status).toBe("reviewing");
  });
});
