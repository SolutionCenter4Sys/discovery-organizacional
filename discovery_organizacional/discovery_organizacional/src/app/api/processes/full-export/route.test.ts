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

vi.mock("@/lib/db/full-export-queries", () => ({ getProcessesFullExport: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getProcessesFullExport } from "@/lib/db/full-export-queries";
import { POST } from "./route";

describe("POST /api/processes/full-export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await POST({ json: async () => ({ ids: ["p1"] }) } as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 ids vazio", async () => {
    const res = (await POST({ json: async () => ({ ids: [] }) } as never)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("200 exporta processos", async () => {
    vi.mocked(getProcessesFullExport).mockResolvedValue([{ id: "p1" }] as never);
    const res = (await POST({ json: async () => ({ ids: ["p1", "p2"] }) } as never)) as {
      status: number;
      data: unknown[];
    };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });
});
