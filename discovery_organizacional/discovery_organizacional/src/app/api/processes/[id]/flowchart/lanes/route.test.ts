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
vi.mock("@/lib/db/flow-lanes-queries", () => ({
  listFlowLanes: vi.fn(),
  createFlowLane: vi.fn(),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { getCurrentFlowchart } from "@/lib/db/flowchart-queries";
import { listFlowLanes, createFlowLane } from "@/lib/db/flow-lanes-queries";
import { GET, POST } from "./route";

const ctx = { params: Promise.resolve({ id: "p1" }) };

describe("GET/POST /api/processes/[id]/flowchart/lanes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(getCurrentFlowchart).mockResolvedValue({ id: "fc1" } as never);
    vi.mocked(listFlowLanes).mockResolvedValue([]);
  });

  it("GET 401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = (await GET({} as never, ctx)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("GET lista lanes", async () => {
    vi.mocked(listFlowLanes).mockResolvedValue([{ id: "l1", label: "Financeiro" }] as never);
    const res = (await GET({} as never, ctx)) as { status: number; data: unknown[] };
    expect(res.status).toBe(200);
    expect(res.data).toHaveLength(1);
  });

  it("POST 400 sem label", async () => {
    const req = { json: async () => ({}) };
    const res = (await POST(req as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("POST 400 sem fluxograma", async () => {
    vi.mocked(getCurrentFlowchart).mockResolvedValue(null);
    const req = { json: async () => ({ label: "Ops" }) };
    const res = (await POST(req as never, ctx)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("POST cria lane", async () => {
    vi.mocked(createFlowLane).mockResolvedValue({ id: "l2", label: "Ops" } as never);
    const req = { json: async () => ({ label: "Ops" }) };
    const res = (await POST(req as never, ctx)) as { status: number; data: { label: string } };
    expect(res.status).toBe(201);
    expect(res.data.label).toBe("Ops");
  });
});
