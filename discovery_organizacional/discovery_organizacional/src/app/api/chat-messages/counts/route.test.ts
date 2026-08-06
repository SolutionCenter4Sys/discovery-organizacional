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

vi.mock("@/lib/db/queries", () => ({ getChatMessageCounts: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getChatMessageCounts } from "@/lib/db/queries";
import { GET } from "./route";

describe("GET /api/chat-messages/counts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("retorna contagens", async () => {
    vi.mocked(getChatMessageCounts).mockResolvedValue({ p1: 2 } as never);
    const res = (await GET({} as never)) as { status: number; data: Record<string, number> };
    expect(res.status).toBe(200);
    expect(res.data.p1).toBe(2);
  });
});
