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

vi.mock("@/lib/db/catalog-deliverables-queries", () => ({
  updateCatalogDeliverable: vi.fn(),
  deleteCatalogDeliverable: vi.fn(),
}));

import { requireAuth } from "@/lib/db/require-auth";
import {
  deleteCatalogDeliverable,
  updateCatalogDeliverable,
} from "@/lib/db/catalog-deliverables-queries";
import { DELETE, PATCH } from "./route";

describe("/api/catalog/services/[id]/deliverables/[deliverableId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("PATCH 404 quando não existe", async () => {
    vi.mocked(updateCatalogDeliverable).mockResolvedValue(null);
    const res = (await PATCH(
      { json: async () => ({ nome: "Y" }) } as never,
      {
        params: Promise.resolve({ id: "s1", deliverableId: "missing" }),
      }
    )) as { status: number };
    expect(res.status).toBe(404);
  });

  it("DELETE ok", async () => {
    vi.mocked(deleteCatalogDeliverable).mockResolvedValue(true);
    const res = (await DELETE({} as never, {
      params: Promise.resolve({ id: "s1", deliverableId: "d1" }),
    })) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
  });
});
