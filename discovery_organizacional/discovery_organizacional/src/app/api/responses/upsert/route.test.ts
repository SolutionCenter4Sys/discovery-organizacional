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
  upsertResponse: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { upsertResponse } from "@/lib/db/queries";
import { POST } from "./route";

describe("POST /api/responses/upsert", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "user-1",
      role: "respondente",
    } as never);
    vi.mocked(assertProcessAccess).mockResolvedValue(undefined);
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ process_id: "p1", question_id: 11, answer: "x" }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("persiste resposta após assertProcessAccess", async () => {
    vi.mocked(upsertResponse).mockResolvedValue({ id: "r1" } as never);
    const body = { process_id: "p1", question_id: 11, answer: "Manual" };
    const req = { json: async () => body } as never;
    const res = (await POST(req)) as { status: number; data: { id: string } };
    expect(res.status).toBe(200);
    expect(assertProcessAccess).toHaveBeenCalledWith("user-1", "p1", "respondente");
    expect(upsertResponse).toHaveBeenCalledWith(body);
  });
});
