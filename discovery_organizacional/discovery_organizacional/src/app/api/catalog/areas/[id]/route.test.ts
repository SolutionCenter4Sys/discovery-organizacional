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
  getCatalogArea: vi.fn(),
  updateCatalogArea: vi.fn(),
  deleteCatalogArea: vi.fn(),
  countProcessesUsingArea: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import {
  getCatalogArea,
  updateCatalogArea,
  deleteCatalogArea,
  countProcessesUsingArea,
} from "@/lib/db/catalog-queries";
import { PATCH, DELETE } from "./route";

const ctx = { params: Promise.resolve({ id: "a1" }) };

describe("PATCH/DELETE /api/catalog/areas/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
    vi.mocked(getCatalogArea).mockResolvedValue({ id: "a1", name: "Financeiro" } as never);
  });

  it("PATCH 401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await PATCH({ json: async () => ({ name: "Ops" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("PATCH 404 área inexistente", async () => {
    vi.mocked(getCatalogArea).mockResolvedValue(null);
    const res = (await PATCH({ json: async () => ({ name: "Ops" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("PATCH 400 sem campos", async () => {
    const res = (await PATCH({ json: async () => ({}) } as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("PATCH 200 atualiza", async () => {
    vi.mocked(updateCatalogArea).mockResolvedValue({ id: "a1", name: "Ops" } as never);
    const res = (await PATCH({ json: async () => ({ name: "Ops" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(200);
  });

  it("DELETE 409 com processos vinculados", async () => {
    vi.mocked(countProcessesUsingArea).mockResolvedValue(3);
    const res = (await DELETE({} as never, ctx)) as { status: number };
    expect(res.status).toBe(409);
  });

  it("DELETE 200 remove área", async () => {
    vi.mocked(countProcessesUsingArea).mockResolvedValue(0);
    const res = (await DELETE({} as never, ctx)) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
    expect(deleteCatalogArea).toHaveBeenCalledWith("a1");
  });
});
