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

vi.mock("@/lib/db/process-access", () => ({
  assertProcessAccess: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  getChatMessages: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { getChatMessages } from "@/lib/db/queries";
import { GET } from "./route";

const ctx = { params: Promise.resolve({ processId: "p1" }) };

describe("GET /api/chat-messages/[processId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "respondente" } as never);
    vi.mocked(assertProcessAccess).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("retorna mensagens", async () => {
    vi.mocked(getChatMessages).mockResolvedValue([{ id: "m1", content: "Olá" }] as never);
    const res = (await GET({} as never, ctx)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });
});
