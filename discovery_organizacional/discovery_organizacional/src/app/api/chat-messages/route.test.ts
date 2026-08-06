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

vi.mock("@/lib/db/process-access", () => ({ assertProcessAccess: vi.fn() }));
vi.mock("@/lib/db/queries", () => ({ saveChatMessage: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { saveChatMessage } from "@/lib/db/queries";
import { POST } from "./route";

describe("POST /api/chat-messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "respondente" } as never);
    vi.mocked(assertProcessAccess).mockResolvedValue(undefined);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await POST({ json: async () => ({ process_id: "p1", role: "user", content: "hi" }) } as never)) as {
      status: number;
    };
    expect(res.status).toBe(401);
  });

  it("201 salva mensagem", async () => {
    const res = (await POST({
      json: async () => ({ process_id: "p1", role: "user", content: "Olá" }),
    } as never)) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(201);
    expect(res.data.ok).toBe(true);
    expect(saveChatMessage).toHaveBeenCalled();
  });
});
