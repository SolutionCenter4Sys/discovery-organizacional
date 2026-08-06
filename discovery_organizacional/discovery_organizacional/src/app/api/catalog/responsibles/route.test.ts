import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("next/server", () => ({
  NextRequest: class {
    nextUrl = { searchParams: new URLSearchParams() };
  },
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

vi.mock("@/lib/db/catalog-queries", () => ({
  createCatalogResponsible: vi.fn(),
  listCatalogResponsibles: vi.fn(),
}));

import { requireAuth } from "@/lib/db/require-auth";
import { createCatalogResponsible, listCatalogResponsibles } from "@/lib/db/catalog-queries";
import { isValidUuid } from "@/lib/catalog/catalog-validators";
import { GET, POST } from "./route";

describe("catalog responsibles route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("rejects invalid area_id UUID at API layer on GET", async () => {
    const req = {
      nextUrl: { searchParams: new URLSearchParams("area_id=bad") },
    } as never;

    const res = (await GET(req)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("GET passes area_id filter to listCatalogResponsibles", async () => {
    const areaId = "550e8400-e29b-41d4-a716-446655440000";
    expect(isValidUuid(areaId)).toBe(true);

    vi.mocked(listCatalogResponsibles).mockResolvedValue([]);

    const req = {
      nextUrl: { searchParams: new URLSearchParams(`area_id=${areaId}`) },
    } as never;

    await GET(req);
    expect(listCatalogResponsibles).toHaveBeenCalledWith(undefined, {
      area_id: areaId,
    });
  });

  it("POST rejects empty name", async () => {
    const req = {
      json: async () => ({ name: "  " }),
    } as never;

    const res = (await POST(req)) as { status: number; data: { error: string } };
    expect(res.status).toBe(400);
    expect(createCatalogResponsible).not.toHaveBeenCalled();
  });
});
