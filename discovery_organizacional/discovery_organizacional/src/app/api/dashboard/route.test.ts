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
  getDashboardStats: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getDashboardStats } from "@/lib/db/queries";
import { GET } from "./route";

describe("GET /api/dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never)) as { status: number; data: { error: string } };
    expect(res.status).toBe(401);
    expect(res.data.error).toContain("Não autenticado");
  });

  it("retorna stats quando autenticado", async () => {
    vi.mocked(requireAuth).mockResolvedValue(undefined);
    vi.mocked(getDashboardStats).mockResolvedValue({
      totalProcesses: 5,
      avgPa: 0.5,
      totalFte: 10,
      totalRoi: 100000,
    } as never);

    const res = (await GET({} as never)) as { status: number; data: { totalProcesses: number } };
    expect(res.status).toBe(200);
    expect(res.data.totalProcesses).toBe(5);
  });
});
