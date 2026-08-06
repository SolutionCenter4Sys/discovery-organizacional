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
  getCampaign: vi.fn(),
  updateCampaign: vi.fn(),
  deleteCampaign: vi.fn(),
  pickAllowedUpdates: vi.fn((body: Record<string, unknown>, allowed: string[]) => {
    const out: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) out[key] = body[key];
    }
    return out;
  }),
  ALLOWED_CAMPAIGN_COLUMNS: ["name", "description"],
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCampaign, updateCampaign } from "@/lib/db/queries";
import { GET, PATCH } from "./route";

const ctx = { params: Promise.resolve({ id: "c1" }) };

describe("GET /api/campaigns/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("404 campanha inexistente", async () => {
    vi.mocked(getCampaign).mockResolvedValue(null);
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("200 com campanha", async () => {
    vi.mocked(getCampaign).mockResolvedValue({ id: "c1", name: "Financeiro" } as never);
    const res = (await GET({} as never, ctx)) as { status: number; data: { name: string } };
    expect(res.status).toBe(200);
    expect(res.data.name).toBe("Financeiro");
  });
});

describe("PATCH /api/campaigns/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("atualiza campanha", async () => {
    vi.mocked(updateCampaign).mockResolvedValue({ id: "c1", name: "RH" } as never);
    const req = { json: async () => ({ name: "RH" }) } as never;
    const res = (await PATCH(req, ctx)) as { status: number; data: { name: string } };
    expect(res.status).toBe(200);
    expect(res.data.name).toBe("RH");
  });
});
