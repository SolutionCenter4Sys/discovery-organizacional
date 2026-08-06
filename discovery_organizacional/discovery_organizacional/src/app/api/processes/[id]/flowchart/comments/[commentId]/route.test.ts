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

vi.mock("@/lib/db/flow-comments-queries", () => ({
  updateFlowComment: vi.fn(),
  deleteFlowComment: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { updateFlowComment, deleteFlowComment } from "@/lib/db/flow-comments-queries";
import { PUT, DELETE } from "./route";

const ctx = { params: Promise.resolve({ id: "p1", commentId: "c1" }) };

describe("PUT/DELETE /api/processes/[id]/flowchart/comments/[commentId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  it("PUT 401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await PUT({ json: async () => ({}) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("PUT 200 atualiza comentário", async () => {
    vi.mocked(updateFlowComment).mockResolvedValue({ id: "c1", text: "ok" } as never);
    const res = (await PUT({ json: async () => ({ text: "ok" }) } as never, ctx)) as { status: number };
    expect(res.status).toBe(200);
  });

  it("DELETE 404 comentário inexistente", async () => {
    vi.mocked(deleteFlowComment).mockResolvedValue(false);
    const res = (await DELETE({} as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("DELETE 200 remove comentário", async () => {
    vi.mocked(deleteFlowComment).mockResolvedValue(true);
    const res = (await DELETE({} as never, ctx)) as { status: number; data: { ok: boolean } };
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
  });
});
