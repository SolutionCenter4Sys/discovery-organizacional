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

vi.mock("@/lib/db/flowchart-queries", () => ({ getCurrentFlowchart: vi.fn() }));
vi.mock("@/lib/db/flow-comments-queries", () => ({
  listFlowComments: vi.fn(),
  createFlowComment: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import { listFlowComments, createFlowComment } from "@/lib/db/flow-comments-queries";
import { GET, POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("GET/POST /api/processes/[id]/flowchart/comments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(getCurrentFlowchart).mockResolvedValue({ id: "fc1" } as never);
    vi.mocked(listFlowComments).mockResolvedValue([]);
  });

  it("GET 401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("GET lista comentários", async () => {
    vi.mocked(listFlowComments).mockResolvedValue([{ id: "c1", text: "ok" }] as never);
    const res = (await GET({} as never, ctx)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });

  it("POST 400 sem text", async () => {
    const req = { json: async () => ({}) };
    const res = (await POST(req as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("POST cria comentário", async () => {
    vi.mocked(createFlowComment).mockResolvedValue({ id: "c2", text: "Revisar" } as never);
    const req = { json: async () => ({ text: "Revisar" }) };
    const res = (await POST(req as never, ctx)) as { status: number; data: { text: string } };
    expect(res.status).toBe(201);
    expect(res.data.text).toBe("Revisar");
  });
});
