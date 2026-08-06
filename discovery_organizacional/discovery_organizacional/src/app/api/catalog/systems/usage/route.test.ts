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
  listCatalogSystemsWithUsage: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { listCatalogSystemsWithUsage } from "@/lib/db/catalog-queries";
import { GET } from "./route";

describe("GET /api/catalog/systems/usage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("lista sistemas com uso", async () => {
    vi.mocked(listCatalogSystemsWithUsage).mockResolvedValue([
      { id: "s1", name: "SAP", process_count: 2 },
    ] as never);
    const res = (await GET({} as never)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });
});
