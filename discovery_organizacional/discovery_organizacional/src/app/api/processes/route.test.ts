import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => {
  class MockNextResponse {
    status: number;
    private data: unknown;
    constructor(data: unknown, init?: { status?: number }) {
      this.data = data;
      this.status = init?.status ?? 200;
    }
    static json(data: unknown, init?: { status?: number }) {
      return new MockNextResponse(data, init);
    }
    async json() {
      return this.data;
    }
  }
  return {
    NextRequest: class {},
    NextResponse: MockNextResponse,
  };
});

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

vi.mock("@/lib/db/queries", () => ({
  getProcesses: vi.fn(),
  createProcess: vi.fn(),
}));

import type { NextRequest } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { getProcesses } from "@/lib/db/queries";
import { GET } from "./route";

const mockedRequireAuth = vi.mocked(requireAuth);
const mockedGetProcesses = vi.mocked(getProcesses);

function mockReq(): NextRequest {
  return {} as NextRequest;
}

describe("/api/processes GET", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 without session", async () => {
    mockedRequireAuth.mockRejectedValue(new AuthError(401, "Não autenticado"));
    const res = await GET(mockReq());
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe("Não autenticado");
  });

  it("returns 200 for analista", async () => {
    mockedRequireAuth.mockResolvedValue({
      userId: "a1",
      email: "a@test.com",
      role: "analista",
    });
    mockedGetProcesses.mockResolvedValue([]);
    const res = await GET(mockReq());
    expect(res.status).toBe(200);
    expect(mockedGetProcesses).toHaveBeenCalled();
  });
});
