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
  listTokensCapacity: vi.fn(async () => []),
  upsertTokensCapacity: vi.fn(),
}));

import { assertTokensModuleEnabled } from "@/lib/tokens/feature";
import { TokensModuleDisabledError } from "@/lib/tokens/feature";
import { requireAuth } from "@/lib/db/require-auth";
import { GET } from "./route";

describe("GET /api/tokens/capacity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("retorna 404 quando módulo OFF", async () => {
    vi.mocked(assertTokensModuleEnabled).mockImplementation(() => {
      throw new TokensModuleDisabledError();
    });
    const req = {
      nextUrl: { searchParams: new URLSearchParams() },
    } as never;
    const res = (await GET(req)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("lista quando módulo ON", async () => {
    vi.mocked(assertTokensModuleEnabled).mockImplementation(() => undefined);
    const req = {
      nextUrl: { searchParams: new URLSearchParams() },
    } as never;
    const res = (await GET(req)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toEqual([]);
  });
});
