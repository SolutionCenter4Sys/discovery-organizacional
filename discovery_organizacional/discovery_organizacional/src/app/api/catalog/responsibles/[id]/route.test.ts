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
  getCatalogResponsible: vi.fn(),
  updateCatalogResponsible: vi.fn(),
  deleteCatalogResponsible: vi.fn(),
}));
vi.mock("@/lib/catalog/catalog-validators", () => ({ isValidUuid: vi.fn(() => true) }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import {
  getCatalogResponsible,
  updateCatalogResponsible,
  deleteCatalogResponsible,
} from "@/lib/db/catalog-queries";
import { PATCH, DELETE } from "./route";

const ctx = { params: Promise.resolve({ id: "r1" }) };

describe("PATCH/DELETE /api/catalog/responsibles/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
    vi.mocked(getCatalogResponsible).mockResolvedValue({ id: "r1", name: "João" } as never);
  });

  it("PATCH 401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await PATCH({ json: async () => ({ name: "Maria" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("PATCH 404 inexistente", async () => {
    vi.mocked(getCatalogResponsible).mockResolvedValue(null);
    const res = (await PATCH({ json: async () => ({ name: "Maria" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("PATCH 200 atualiza", async () => {
    vi.mocked(updateCatalogResponsible).mockResolvedValue({ id: "r1", name: "Maria" } as never);
    const res = (await PATCH({ json: async () => ({ name: "Maria" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(200);
  });

  it("DELETE 200 remove", async () => {
    const res = (await DELETE({} as never, ctx)) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(200);
    expect(deleteCatalogResponsible).toHaveBeenCalledWith("r1");
  });
});
