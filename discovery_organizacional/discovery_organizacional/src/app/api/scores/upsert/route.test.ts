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

vi.mock("@/lib/db/process-access", () => ({
  assertProcessAccess: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  upsertScore: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { upsertScore } from "@/lib/db/queries";
import { POST } from "./route";

describe("POST /api/scores/upsert", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "user-1", role: "respondente" } as never);
    vi.mocked(assertProcessAccess).mockResolvedValue(undefined);
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ process_id: "p1" }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("persiste score após assertProcessAccess", async () => {
    vi.mocked(upsertScore).mockResolvedValue({ id: "s1" } as never);
    const body = { process_id: "p1", automation_potential: 3.5 };
    const req = { json: async () => body } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(200);
    expect(upsertScore).toHaveBeenCalledWith(body);
  });
});
