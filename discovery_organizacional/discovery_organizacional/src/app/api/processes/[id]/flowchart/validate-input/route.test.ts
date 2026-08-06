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
  appendFlowchartVersion: vi.fn(),
  getCurrentFlowchart: vi.fn(),
  getProcessDocuments: vi.fn(),
  getResponseAnswer: vi.fn(),
  updateActiveFlowchart: vi.fn(),
}));

import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  getProcessDocuments,
  getResponseAnswer,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
vi.mock("@/lib/agents/input-validator", () => ({ runInputValidator: vi.fn() }));
vi.mock("@/lib/agents/coherence-validator", () => ({ runCoherenceValidator: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { runInputValidator } from "@/lib/agents/input-validator";
import { runCoherenceValidator } from "@/lib/agents/coherence-validator";
import { POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("POST /api/processes/[id]/flowchart/validate-input", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(getResponseAnswer).mockResolvedValue(null);
    vi.mocked(getProcessDocuments).mockResolvedValue([]);
    vi.mocked(getCurrentFlowchart).mockResolvedValue(null);
    vi.mocked(runInputValidator).mockResolvedValue({
      consolidatedInput: { description: "x", sources: [] },
      issues: [],
    } as never);
    vi.mocked(runCoherenceValidator).mockResolvedValue({ issues: [] } as never);
    vi.mocked(updateActiveFlowchart).mockResolvedValue({ id: "fc1" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({}) };
    const res = (await POST(req as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("retorna insufficient quando sem inputs", async () => {
    vi.mocked(appendFlowchartVersion).mockResolvedValue({ status: "insufficient" } as never);
    const req = { json: async () => ({ freeformInputs: [] }) };
    const res = (await POST(req as never, ctx)) as { status: number; data: { status: string } };
    expect(res.status).toBe(200);
    expect(res.data.status).toBe("insufficient");
  });

  it("valida e persiste consolidated input", async () => {
    vi.mocked(getResponseAnswer).mockImplementation(async (_id, q) =>
      q === 11 ? "Descrição do processo" : null
    );
    vi.mocked(runCoherenceValidator).mockResolvedValue({ coherent: true, issues: [] } as never);
    vi.mocked(appendFlowchartVersion).mockResolvedValue({ status: "coherent" } as never);
    const req = { json: async () => ({ freeformInputs: ["Nota extra"] }) };
    const res = (await POST(req as never, ctx)) as { status: number; data: { status: string } };
    expect(res.status).toBe(200);
    expect(runInputValidator).toHaveBeenCalled();
    expect(appendFlowchartVersion).toHaveBeenCalled();
  });
});
