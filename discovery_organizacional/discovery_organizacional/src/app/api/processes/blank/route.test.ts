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
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { createProcess } from "@/lib/db/queries";
import { POST } from "./route";

describe("POST /api/processes/blank", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "user-1", role: "analista" } as never);
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ name: "Processo X" }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("rejeita name vazio com 400", async () => {
    const req = { json: async () => ({ name: "" }) } as never;
    const res = (await POST(req)) as { status: number; data: { error: string } };
    expect(res.status).toBe(400);
    expect(res.data.error).toContain("name");
    expect(createProcess).not.toHaveBeenCalled();
  });

  it("cria processo em branco", async () => {
    vi.mocked(createProcess).mockResolvedValue({
      id: "p-new",
      process_name: "Conciliação",
    } as never);
    const req = {
      json: async () => ({ name: "Conciliação", campaignId: "c1" }),
    } as never;
    const res = (await POST(req)) as { status: number; data: { id: string } };
    expect(res.status).toBe(201);
    expect(res.data.id).toBe("p-new");
  });
});
