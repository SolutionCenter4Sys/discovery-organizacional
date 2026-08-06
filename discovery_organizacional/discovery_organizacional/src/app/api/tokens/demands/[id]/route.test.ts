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
  transitionTokensDemand: vi.fn(async () => ({
    id: "d1",
    status: "priorizada",
  })),
}));

import { assertTokensModuleEnabled } from "@/lib/tokens/feature";
import { requireAuth } from "@/lib/db/require-auth";
import { transitionTokensDemand } from "@/lib/db/tokens-queries";
import { PATCH } from "./route";

describe("PATCH /api/tokens/demands/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(assertTokensModuleEnabled).mockImplementation(() => undefined);
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("transiciona status", async () => {
    const req = {
      json: async () => ({ status: "priorizada" }),
    } as never;
    const res = (await PATCH(req, {
      params: Promise.resolve({ id: "d1" }),
    })) as { status: number; data: { status: string } };
    expect(res.status).toBe(200);
    expect(res.data.status).toBe("priorizada");
    expect(transitionTokensDemand).toHaveBeenCalledWith("d1", "priorizada", {
      actorUserId: "u1",
    });
  });
});
