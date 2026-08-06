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

vi.mock("@/lib/tokens/feature", () => ({
  TokensModuleDisabledError: class TokensModuleDisabledError extends Error {
    status = 404;
  },
  assertTokensModuleEnabled: vi.fn(),
}));

vi.mock("@/lib/db/tokens-queries", () => ({
  listTokensDemands: vi.fn(async () => []),
  createTokensDemand: vi.fn(),
}));

import { assertTokensModuleEnabled } from "@/lib/tokens/feature";
import { requireAuth } from "@/lib/db/require-auth";
import { listTokensDemands } from "@/lib/db/tokens-queries";
import { GET } from "./route";

describe("GET /api/tokens/demands", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(assertTokensModuleEnabled).mockImplementation(() => undefined);
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("lista demandas", async () => {
    const req = { nextUrl: { searchParams: new URLSearchParams() } } as never;
    const res = (await GET(req)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(listTokensDemands).toHaveBeenCalled();
    expect(res.data).toEqual([]);
  });
});
