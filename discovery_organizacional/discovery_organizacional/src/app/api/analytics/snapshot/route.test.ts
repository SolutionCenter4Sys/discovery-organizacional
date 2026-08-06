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

vi.mock("@/lib/analytics/analytics-service", () => ({
  getAnalyticsSnapshot: vi.fn(async () => ({
    catalog: { coverage: {}, classify_funnel: {} },
    tokens: null,
  })),
}));

import { requireAuth } from "@/lib/db/require-auth";
import { getAnalyticsSnapshot } from "@/lib/analytics/analytics-service";
import { GET } from "./route";

describe("GET /api/analytics/snapshot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "u1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("retorna snapshot", async () => {
    const res = (await GET({} as never)) as { status: number; data: { tokens: null } };
    expect(res.status).toBe(200);
    expect(res.data.tokens).toBeNull();
    expect(getAnalyticsSnapshot).toHaveBeenCalled();
  });
});
