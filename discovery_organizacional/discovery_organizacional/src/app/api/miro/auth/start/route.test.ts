import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "crypto";

vi.mock("next/server", () => ({
  NextRequest: class {
    url = "http://localhost:3000/api/miro/auth/start";
  },
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      data,
    }),
    redirect: (url: URL | string) => ({
      status: 307,
      location: typeof url === "string" ? url : url.toString(),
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

vi.mock("@/lib/miro/config", () => ({ isMiroConfigured: vi.fn() }));
vi.mock("@/lib/miro/feature", () => ({ isMiroFeatureEnabled: vi.fn() }));
vi.mock("@/lib/miro/oauth", () => ({ buildAuthorizeUrl: vi.fn((state: string) => `https://miro.com/oauth?state=${state}`) }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { isMiroConfigured } from "@/lib/miro/config";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { buildAuthorizeUrl } from "@/lib/miro/oauth";
import { GET } from "./route";

describe("GET /api/miro/auth/start", () => {
  const origSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SESSION_SECRET = "test-secret-with-at-least-32-chars";
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(true);
    vi.mocked(isMiroConfigured).mockReturnValue(true);
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  afterEach(() => {
    process.env.SESSION_SECRET = origSecret;
  });

  it("redirect disabled quando feature off", async () => {
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(false);
    const res = (await GET({ url: "http://localhost:3000/api/miro/auth/start" } as never)) as {
      status: number;
      location: string;
    };
    expect(res.status).toBe(307);
    expect(res.location).toContain("error=disabled");
  });

  it("503 OAuth não configurado", async () => {
    vi.mocked(isMiroConfigured).mockReturnValue(false);
    const res = (await GET({ url: "http://localhost:3000/api/miro/auth/start" } as never)) as { status: number };
    expect(res.status).toBe(503);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({ url: "http://localhost:3000/api/miro/auth/start" } as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("500 sem SESSION_SECRET", async () => {
    delete process.env.SESSION_SECRET;
    const res = (await GET({ url: "http://localhost:3000/api/miro/auth/start" } as never)) as { status: number };
    expect(res.status).toBe(500);
  });

  it("redirect para OAuth Miro", async () => {
    const res = (await GET({ url: "http://localhost:3000/api/miro/auth/start" } as never)) as {
      status: number;
      location: string;
    };
    expect(res.status).toBe(307);
    expect(buildAuthorizeUrl).toHaveBeenCalled();
    expect(res.location).toContain("miro.com/oauth");
  });
});
