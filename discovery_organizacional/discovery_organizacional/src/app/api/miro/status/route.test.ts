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

vi.mock("@/lib/miro/config", () => ({ isMiroConfigured: vi.fn() }));
vi.mock("@/lib/miro/feature", () => ({
  isMiroFeatureEnabled: vi.fn(),
  MIRO_FEATURE_DISABLED_MESSAGE: "Miro desabilitado",
}));
vi.mock("@/lib/miro/oauth", () => ({ getValidToken: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { isMiroConfigured } from "@/lib/miro/config";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { getValidToken } from "@/lib/miro/oauth";
import { GET } from "./route";

describe("GET /api/miro/status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(true);
    vi.mocked(isMiroConfigured).mockReturnValue(true);
    vi.mocked(getValidToken).mockResolvedValue({ team_id: "t1" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("retorna disabled quando feature off", async () => {
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(false);
    const res = (await GET({} as never)) as { status: number; data: { disabled: boolean } };
    expect(res.status).toBe(200);
    expect(res.data.disabled).toBe(true);
  });

  it("retorna authenticated quando token válido", async () => {
    const res = (await GET({} as never)) as { status: number; data: { authenticated: boolean } };
    expect(res.status).toBe(200);
    expect(res.data.authenticated).toBe(true);
  });
});
