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
  getCatalogSystem: vi.fn(),
  updateCatalogSystem: vi.fn(),
  deleteCatalogSystem: vi.fn(),
  countProcessesUsingSystem: vi.fn(),
}));
vi.mock("@/lib/catalog/catalog-validators", () => ({ isValidIconKey: vi.fn(() => true) }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import {
  getCatalogSystem,
  updateCatalogSystem,
  deleteCatalogSystem,
  countProcessesUsingSystem,
} from "@/lib/db/catalog-queries";
import { isValidIconKey } from "@/lib/catalog/catalog-validators";
import { PATCH, DELETE } from "./route";

const ctx = { params: Promise.resolve({ id: "s1" }) };

describe("PATCH/DELETE /api/catalog/systems/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
    vi.mocked(getCatalogSystem).mockResolvedValue({ id: "s1", name: "SAP" } as never);
    vi.mocked(isValidIconKey).mockReturnValue(true);
  });

  it("PATCH 401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await PATCH({ json: async () => ({ name: "ERP" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("PATCH 400 ícone inválido", async () => {
    vi.mocked(isValidIconKey).mockReturnValue(false);
    const res = (await PATCH({ json: async () => ({ icon_key: "bad" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("PATCH 200 atualiza", async () => {
    vi.mocked(updateCatalogSystem).mockResolvedValue({ id: "s1", name: "ERP" } as never);
    const res = (await PATCH({ json: async () => ({ name: "ERP" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(200);
  });

  it("DELETE 409 com processos", async () => {
    vi.mocked(countProcessesUsingSystem).mockResolvedValue(2);
    const res = (await DELETE({} as never, ctx)) as { status: number };
    expect(res.status).toBe(409);
  });

  it("DELETE 200 remove", async () => {
    vi.mocked(countProcessesUsingSystem).mockResolvedValue(0);
    const res = (await DELETE({} as never, ctx)) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(200);
    expect(deleteCatalogSystem).toHaveBeenCalledWith("s1");
  });
});
