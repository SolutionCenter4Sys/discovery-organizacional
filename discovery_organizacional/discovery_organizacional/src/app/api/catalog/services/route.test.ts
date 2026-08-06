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
    status = 401;
  },
  requireAuth: vi.fn(),
}));

vi.mock("@/lib/db/catalog-services-queries", () => ({
  createCatalogService: vi.fn(),
  listCatalogServices: vi.fn(),
}));

import { requireAuth } from "@/lib/db/require-auth";
import { createCatalogService } from "@/lib/db/catalog-services-queries";
import { POST } from "./route";

describe("POST /api/catalog/services", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "user-1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("rejeita body sem nome com 400", async () => {
    vi.mocked(createCatalogService).mockRejectedValue(
      new Error("Nome é obrigatório")
    );
    const req = {
      json: async () => ({
        area_id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        tipo_servico: "X",
        nome: "",
      }),
      nextUrl: { searchParams: new URLSearchParams() },
    } as never;

    const res = (await POST(req)) as {
      status: number;
      data: { error: string };
    };
    expect(res.status).toBe(400);
    expect(res.data.error).toContain("Nome");
  });

  it("passa actorUserId e retorna 201", async () => {
    vi.mocked(createCatalogService).mockResolvedValue({
      id: "svc-1",
      nome: "A",
      custo_tokens: null,
    } as never);

    const req = {
      json: async () => ({
        area_id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        tipo_servico: "Demanda",
        nome: "A",
        custo_tokens: 10,
      }),
    } as never;

    const res = (await POST(req)) as {
      status: number;
      data: { id: string };
    };
    expect(res.status).toBe(201);
    expect(createCatalogService).toHaveBeenCalledWith(
      expect.objectContaining({ nome: "A", custo_tokens: 10 }),
      { actorUserId: "user-1" }
    );
  });
});
