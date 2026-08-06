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
  getCatalogService: vi.fn(),
  updateCatalogService: vi.fn(),
  softDeleteCatalogService: vi.fn(),
}));

import { requireAuth } from "@/lib/db/require-auth";
import {
  getCatalogService,
  softDeleteCatalogService,
} from "@/lib/db/catalog-services-queries";
import { DELETE, GET } from "./route";

describe("/api/catalog/services/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("GET 404 quando não existe", async () => {
    vi.mocked(getCatalogService).mockResolvedValue(null);
    const res = (await GET({} as never, {
      params: Promise.resolve({ id: "missing" }),
    })) as { status: number };
    expect(res.status).toBe(404);
  });

  it("DELETE soft-delete", async () => {
    vi.mocked(softDeleteCatalogService).mockResolvedValue({
      id: "s1",
      ativo: false,
    } as never);
    const res = (await DELETE({} as never, {
      params: Promise.resolve({ id: "s1" }),
    })) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
  });
});
