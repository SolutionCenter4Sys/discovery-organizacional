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
  createProcessesBatch: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { createProcessesBatch } from "@/lib/db/queries";
import { POST } from "./route";

describe("POST /api/processes/batch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ campaignId: "c1", processNames: ["A"] }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("201 cria batch", async () => {
    vi.mocked(createProcessesBatch).mockResolvedValue([{ id: "p1" }, { id: "p2" }] as never);
    const req = {
      json: async () => ({ campaignId: "c1", processNames: ["Proc A", "Proc B"] }),
    } as never;
    const res = (await POST(req)) as { status: number; data: unknown[] };
    expect(res.status).toBe(201);
    expect(res.data).toHaveLength(2);
  });
});
