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

vi.mock("@/lib/db/catalog-queries", () => ({
  listCatalogAreas: vi.fn(),
  createCatalogArea: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { listCatalogAreas, createCatalogArea } from "@/lib/db/catalog-queries";
import { GET, POST } from "./route";

describe("GET /api/catalog/areas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("lista áreas", async () => {
    vi.mocked(listCatalogAreas).mockResolvedValue([{ id: "a1", name: "Financeiro" }] as never);
    const res = (await GET({} as never)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });
});

describe("POST /api/catalog/areas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("400 nome vazio", async () => {
    const req = { json: async () => ({ name: "  " }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(400);
    expect(createCatalogArea).not.toHaveBeenCalled();
  });

  it("201 cria área", async () => {
    vi.mocked(createCatalogArea).mockResolvedValue({ id: "a-new", name: "RH" } as never);
    const req = { json: async () => ({ name: "RH" }) } as never;
    const res = (await POST(req)) as { status: number; data: { id: string } };
    expect(res.status).toBe(201);
    expect(res.data.id).toBe("a-new");
  });
});
