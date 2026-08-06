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
  createProcess: vi.fn(),
  upsertResponse: vi.fn(),
}));

vi.mock("@/lib/questions", () => ({
  QUESTIONS: [{ number: 11, key: "process_flow" }],
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { createProcess, upsertResponse } from "@/lib/db/queries";
import { POST } from "./route";

describe("POST /api/processes/from-description", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "user-1", role: "analista" } as never);
    vi.mocked(createProcess).mockResolvedValue({ id: "p1", process_name: "Proc IA" } as never);
    vi.mocked(upsertResponse).mockResolvedValue({ id: "r1" } as never);
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ name: "X", description: "Y" }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("rejeita description vazia", async () => {
    const req = { json: async () => ({ name: "Proc", description: "  " }) } as never;
    const res = (await POST(req)) as { status: number; data: { error: string } };
    expect(res.status).toBe(400);
    expect(createProcess).not.toHaveBeenCalled();
  });

  it("cria processo e grava Q11", async () => {
    const req = {
      json: async () => ({ name: "Proc IA", description: "Fluxo de conciliação" }),
    } as never;
    const res = (await POST(req)) as { status: number; data: { id: string } };
    expect(res.status).toBe(201);
    expect(createProcess).toHaveBeenCalled();
    expect(upsertResponse).toHaveBeenCalled();
  });
});
