import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextRequest: class {},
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

vi.mock("@/lib/miro/feature", () => ({ isMiroFeatureEnabled: vi.fn() }));
vi.mock("@/lib/miro/feature-guard", () => ({
  miroFeatureDisabledResponse: () => ({ status: 503, data: { disabled: true } }),
}));
vi.mock("@/lib/miro/client", () => ({ MiroClient: { forUser: vi.fn() } }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { MiroClient } from "@/lib/miro/client";
import { GET } from "./route";

describe("GET /api/miro/boards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(true);
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(MiroClient.forUser).mockResolvedValue({
      listBoards: vi.fn().mockResolvedValue([{ id: "b1", name: "Board" }]),
    } as never);
  });

  it("503 feature desabilitada", async () => {
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(false);
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(503);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("401 Miro não conectado", async () => {
    vi.mocked(MiroClient.forUser).mockResolvedValue(null);
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("200 lista boards", async () => {
    const res = (await GET({} as never)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });
});
