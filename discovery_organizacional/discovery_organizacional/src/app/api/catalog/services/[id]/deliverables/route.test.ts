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
  listCatalogDeliverables: vi.fn(),
  createCatalogDeliverable: vi.fn(),
  reorderCatalogDeliverables: vi.fn(),
}));

import { requireAuth } from "@/lib/db/require-auth";
import {
  createCatalogDeliverable,
  listCatalogDeliverables,
} from "@/lib/db/catalog-deliverables-queries";
import { GET, POST } from "./route";

describe("/api/catalog/services/[id]/deliverables", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("GET lista entregáveis", async () => {
    vi.mocked(listCatalogDeliverables).mockResolvedValue([
      { id: "d1", nome: "Relatório" },
    ] as never);
    const res = (await GET({} as never, {
      params: Promise.resolve({ id: "s1" }),
    })) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });

  it("POST cria entregável", async () => {
    vi.mocked(createCatalogDeliverable).mockResolvedValue({
      id: "d1",
      nome: "X",
    } as never);
    const res = (await POST(
      { json: async () => ({ nome: "X" }) } as never,
      { params: Promise.resolve({ id: "s1" }) }
    )) as { status: number; data: { id: string } };
    expect(res.status).toBe(201);
    expect(res.data.id).toBe("d1");
  });
});
