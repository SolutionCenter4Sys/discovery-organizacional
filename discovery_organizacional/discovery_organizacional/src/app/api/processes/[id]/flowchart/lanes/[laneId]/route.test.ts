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

vi.mock("@/lib/db/flow-lanes-queries", () => ({
  updateFlowLane: vi.fn(),
  deleteFlowLane: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { updateFlowLane, deleteFlowLane } from "@/lib/db/flow-lanes-queries";
import { PUT, DELETE } from "./route";

const ctx = { params: Promise.resolve({ id: "p1", laneId: "l1" }) };

describe("PUT/DELETE /api/processes/[id]/flowchart/lanes/[laneId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  it("PUT 401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await PUT({ json: async () => ({}) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("PUT 400 body null", async () => {
    const res = (await PUT({ json: async () => null } as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("PUT 200 atualiza lane", async () => {
    vi.mocked(updateFlowLane).mockResolvedValue({ id: "l1", label: "Ops" } as never);
    const res = (await PUT({ json: async () => ({ label: "Ops" }) } as never, ctx)) as {
      status: number;
    };
    expect(res.status).toBe(200);
  });

  it("DELETE 404 lane inexistente", async () => {
    vi.mocked(deleteFlowLane).mockResolvedValue(false);
    const res = (await DELETE({} as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("DELETE 200 remove lane", async () => {
    vi.mocked(deleteFlowLane).mockResolvedValue(true);
    const res = (await DELETE({} as never, ctx)) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
  });
});
