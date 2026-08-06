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
  getProcessesByCampaign: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getProcessesByCampaign } from "@/lib/db/queries";
import { GET } from "./route";

const ctx = { params: Promise.resolve({ campaignId: "c1" }) };

describe("GET /api/processes/by-campaign/[campaignId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("lista processos da campanha", async () => {
    vi.mocked(getProcessesByCampaign).mockResolvedValue([
      { id: "p1", process_name: "A" },
    ] as never);
    const res = (await GET({} as never, ctx)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });
});
