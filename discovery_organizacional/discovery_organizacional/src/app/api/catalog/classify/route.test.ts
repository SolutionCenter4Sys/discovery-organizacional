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

vi.mock("@/lib/catalog/classify-request", () => ({
  classifyCatalogRequest: vi.fn(),
}));

import { requireAuth } from "@/lib/db/require-auth";
import { classifyCatalogRequest } from "@/lib/catalog/classify-request";
import { POST } from "./route";

describe("POST /api/catalog/classify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      userId: "user-1",
      email: "a@b.com",
      role: "analista",
    });
  });

  it("400 sem utterance", async () => {
    const req = { json: async () => ({}) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("retorna resultado do classificador", async () => {
    vi.mocked(classifyCatalogRequest).mockResolvedValue({
      status: "no_match",
      service: null,
      confidence: "none",
      clarification_question: null,
      candidates: [],
      retrieval: { mode: "hybrid", model: "text-embedding-3-small" },
    });
    const req = {
      json: async () => ({ utterance: "preciso de fechamento fiscal" }),
    } as never;
    const res = (await POST(req)) as {
      status: number;
      data: { status: string };
    };
    expect(res.status).toBe(200);
    expect(res.data.status).toBe("no_match");
    expect(classifyCatalogRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        utterance: "preciso de fechamento fiscal",
        actorUserId: "user-1",
      })
    );
  });
});
