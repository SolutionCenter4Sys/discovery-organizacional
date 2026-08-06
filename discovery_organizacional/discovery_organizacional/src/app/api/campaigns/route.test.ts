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
  getCampaigns: vi.fn(),
  createCampaign: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCampaigns, createCampaign } from "@/lib/db/queries";
import { GET, POST } from "./route";

describe("GET /api/campaigns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("lista campanhas autenticado", async () => {
    vi.mocked(requireAuth).mockResolvedValue(undefined);
    vi.mocked(getCampaigns).mockResolvedValue([{ id: "c1", name: "Financeiro" }] as never);
    const res = (await GET({} as never)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data)).toBe(true);
  });
});

describe("POST /api/campaigns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ name: "RH" }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("cria campanha com nome válido", async () => {
    vi.mocked(createCampaign).mockResolvedValue({ id: "c-new", name: "RH" } as never);
    const req = { json: async () => ({ name: "RH", description: "Área RH" }) } as never;
    const res = (await POST(req)) as { status: number; data: { id: string } };
    expect(res.status).toBe(201);
    expect(res.data.id).toBe("c-new");
    expect(createCampaign).toHaveBeenCalled();
  });
});
