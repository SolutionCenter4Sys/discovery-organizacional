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
  updateProcessStage: vi.fn(),
  getStageHistory: vi.fn(),
  StageTransitionError: class StageTransitionError extends Error {},
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { updateProcessStage } from "@/lib/db/queries";
import { PATCH } from "./route";

const params = { params: Promise.resolve({ id: "p1" }) };

describe("PATCH /api/processes/[id]/stage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "user-1", role: "analista" } as never);
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ stage: "mapped" }) } as never;
    const res = (await PATCH(req, params)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("rejeita stage ausente com 400", async () => {
    const req = { json: async () => ({}) } as never;
    const res = (await PATCH(req, params)) as { status: number; data: { error: string } };
    expect(res.status).toBe(400);
    expect(updateProcessStage).not.toHaveBeenCalled();
  });

  it("atualiza stage do processo", async () => {
    vi.mocked(updateProcessStage).mockResolvedValue({ id: "p1", process_stage: "mapped" } as never);
    const req = { json: async () => ({ stage: "mapped", note: "Publicado" }) } as never;
    const res = (await PATCH(req, params)) as { status: number; data: { process_stage: string } };
    expect(res.status).toBe(200);
    expect(updateProcessStage).toHaveBeenCalledWith("p1", "mapped", "user-1", "Publicado", false);
  });
});
