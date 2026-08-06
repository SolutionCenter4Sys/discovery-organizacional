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

vi.mock("@/lib/db/flowchart-queries", () => ({ getFlowchartByVersion: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getFlowchartByVersion } from "@/lib/db/flowchart-queries";
import { GET } from "./route";

const ctx = (version: string) => ({ params: Promise.resolve({ id: "p1", version }) });

describe("GET /api/processes/[id]/flowchart/versions/[version]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never, ctx("1"))) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 version inválida", async () => {
    const res = (await GET({} as never, ctx("abc"))) as { status: number };
    expect(res.status).toBe(400);
  });

  it("404 versão inexistente", async () => {
    vi.mocked(getFlowchartByVersion).mockResolvedValue(null);
    const res = (await GET({} as never, ctx("2"))) as { status: number };
    expect(res.status).toBe(404);
  });

  it("200 retorna versão", async () => {
    vi.mocked(getFlowchartByVersion).mockResolvedValue({ id: "fc1", version: 2 } as never);
    const res = (await GET({} as never, ctx("2"))) as { status: number; data: { version: number } };
    expect(res.status).toBe(200);
    expect(res.data.version).toBe(2);
  });
});
