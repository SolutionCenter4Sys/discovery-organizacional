import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/require-auth", () => ({
  requireAuth: vi.fn(),
  AuthError: class AuthError extends Error {
    status = 401;
  },
}));

vi.mock("@/lib/tokens/feature", () => ({
  isTokensModuleEnabled: vi.fn(() => true),
}));

import { GET } from "./route";
import { requireAuth } from "@/lib/db/require-auth";
import { isTokensModuleEnabled } from "@/lib/tokens/feature";
import { NextRequest } from "next/server";

describe("GET /api/tokens/status", () => {
  beforeEach(() => {
    vi.mocked(requireAuth).mockResolvedValue({} as never);
    vi.mocked(isTokensModuleEnabled).mockReturnValue(true);
  });

  it("retorna enabled true", async () => {
    const res = await GET(new NextRequest("http://localhost/api/tokens/status"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ enabled: true });
  });

  it("retorna enabled false sem 404", async () => {
    vi.mocked(isTokensModuleEnabled).mockReturnValue(false);
    const res = await GET(new NextRequest("http://localhost/api/tokens/status"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ enabled: false });
  });
});
