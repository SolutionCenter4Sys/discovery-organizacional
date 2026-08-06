import { describe, expect, it, vi, beforeEach } from "vitest";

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

vi.mock("@/lib/db/catalog-queries", () => ({
  createCatalogSystem: vi.fn(),
  listCatalogSystems: vi.fn(),
}));

vi.mock("@/lib/catalog/lucide-icon-map", () => ({
  CATALOG_ICON_KEYS: ["Database", "Cloud"],
}));

import { requireAuth } from "@/lib/db/require-auth";
import { createCatalogSystem } from "@/lib/db/catalog-queries";
import { isValidIconKey } from "@/lib/catalog/catalog-validators";
import { POST } from "./route";

describe("catalog systems route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("isValidIconKey('Database') true; unknown key false", () => {
    expect(isValidIconKey("Database")).toBe(true);
    expect(isValidIconKey("NotAnIcon")).toBe(false);
  });

  it("POST rejects empty name with 400", async () => {
    const req = {
      json: async () => ({ name: "   ", icon_key: "Database" }),
    } as never;

    const res = (await POST(req)) as { status: number; data: { error: string } };
    expect(res.status).toBe(400);
    expect(res.data.error).toContain("Nome");
    expect(createCatalogSystem).not.toHaveBeenCalled();
  });

  it("POST rejects invalid icon_key with 400", async () => {
    const req = {
      json: async () => ({ name: "SAP", icon_key: "InvalidIcon" }),
    } as never;

    const res = (await POST(req)) as { status: number; data: { error: string } };
    expect(res.status).toBe(400);
    expect(res.data.error).toContain("ícone");
  });
});
