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
  getProcess: vi.fn(),
  updateProcess: vi.fn(),
  deleteProcess: vi.fn(),
  pickAllowedUpdates: vi.fn((body: Record<string, unknown>, allowed: string[]) => {
    const out: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) out[key] = body[key];
    }
    return out;
  }),
  ALLOWED_PROCESS_COLUMNS: ["process_name", "status"],
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { assertProcessAccess } from "@/lib/db/process-access";
import { getProcess, updateProcess } from "@/lib/db/queries";
import { GET, PATCH } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("GET /api/processes/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(assertProcessAccess).mockResolvedValue(undefined);
  });

  it("401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("404 quando processo não existe", async () => {
    vi.mocked(getProcess).mockResolvedValue(null);
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(404);
  });

  it("200 com processo", async () => {
    vi.mocked(getProcess).mockResolvedValue({ id: "p1", process_name: "Teste" } as never);
    const res = (await GET({} as never, ctx)) as { status: number; data: { id: string } };
    expect(res.status).toBe(200);
    expect(res.data.id).toBe("p1");
  });
});

describe("PATCH /api/processes/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  it("400 sem campos válidos", async () => {
    const req = { json: async () => ({ foo: "bar" }) } as never;
    const res = (await PATCH(req, ctx)) as { status: number };
    expect(res.status).toBe(400);
    expect(updateProcess).not.toHaveBeenCalled();
  });

  it("atualiza processo", async () => {
    vi.mocked(updateProcess).mockResolvedValue({ id: "p1", process_name: "Novo" } as never);
    const req = { json: async () => ({ process_name: "Novo" }) } as never;
    const res = (await PATCH(req, ctx)) as { status: number; data: { process_name: string } };
    expect(res.status).toBe(200);
    expect(res.data.process_name).toBe("Novo");
  });
});
