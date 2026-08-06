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

vi.mock("@/lib/db/flowchart-queries", () => ({
  getCurrentFlowchart: vi.fn(),
  updateActiveFlowchart: vi.fn(),
}));
vi.mock("@/lib/db/catalog-queries", () => ({ ensureCatalogSystem: vi.fn() }));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCurrentFlowchart, updateActiveFlowchart } from "@/lib/db/flowchart-queries";
import { PATCH } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("PATCH /api/processes/[id]/flowchart/fields", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(getCurrentFlowchart).mockResolvedValue({ id: "fc1" } as never);
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await PATCH({ json: async () => ({}) } as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 body inválido", async () => {
    const res = (await PATCH({ json: async () => null } as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("400 sem fluxograma", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue(null);
    const res = (await PATCH({ json: async () => ({ description: "x" }) } as never, ctx)) as {
      status: number;
    };
    expect(res.status).toBe(400);
  });

  it("200 atualiza campos", async () => {
    vi.mocked(updateActiveFlowchart).mockResolvedValue({ id: "fc1", consolidated_input: {} } as never);
    const res = (await PATCH({ json: async () => ({ description: "Novo" }) } as never, ctx)) as {
      status: number;
    };
    expect(res.status).toBe(200);
    expect(updateActiveFlowchart).toHaveBeenCalled();
  });
});
