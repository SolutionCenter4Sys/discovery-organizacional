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

vi.mock("@/lib/db/flowchart-queries", () => ({ updateActiveFlowchart: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { updateActiveFlowchart } from "@/lib/db/flowchart-queries";
import { PATCH } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("PATCH /api/processes/[id]/flowchart/view-mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await PATCH({ json: async () => ({}) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 layout_mode inválido", async () => {
    const req = { json: async () => ({ layout_mode: "invalid" }) };
    const res = (await PATCH(req as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("atualiza modo swimlane", async () => {
    vi.mocked(updateActiveFlowchart).mockResolvedValue({ layout_mode: "swimlane" } as never);
    const req = { json: async () => ({ layout_mode: "swimlane" }) };
    const res = (await PATCH(req as never, ctx)) as { status: number; data: { layout_mode: string } };
    expect(res.status).toBe(200);
    expect(res.data.layout_mode).toBe("swimlane");
  });
});
