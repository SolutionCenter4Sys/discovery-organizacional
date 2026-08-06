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

vi.mock("@/lib/db/users-queries", () => ({
  listUsers: vi.fn(),
  updateUserRole: vi.fn(),
}));

import type { NextRequest } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import { listUsers, updateUserRole } from "@/lib/db/users-queries";
import { GET, PATCH } from "./route";

const mockedRequireAuth = vi.mocked(requireAuth);
const mockedListUsers = vi.mocked(listUsers);
const mockedUpdateUserRole = vi.mocked(updateUserRole);

function mockReq(): NextRequest {
  return {} as NextRequest;
}

describe("/api/users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET returns 403 for analista", async () => {
    mockedRequireAuth.mockRejectedValue(new AuthError(403, "Sem permissão"));
    const res = await GET(mockReq());
    expect(res.status).toBe(403);
  });

  it("GET returns 200 list for admin", async () => {
    mockedRequireAuth.mockResolvedValue({
      userId: "admin-1",
      email: "admin@test.com",
      role: "admin",
    });
    mockedListUsers.mockResolvedValue([
      {
        id: "u1",
        email: "a@test.com",
        role: "analista",
        created_at: "2026-01-01",
      },
    ]);

    const res = await GET(mockReq());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveLength(1);
  });

  it("PATCH updates role for admin", async () => {
    mockedRequireAuth.mockResolvedValue({
      userId: "admin-1",
      email: "admin@test.com",
      role: "admin",
    });
    mockedUpdateUserRole.mockResolvedValue({
      id: "u1",
      email: "a@test.com",
      role: "respondente",
      password_hash: "x",
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    });

    const req = {
      json: async () => ({ userId: "u1", role: "respondente" }),
    } as NextRequest;

    const res = await PATCH(req);
    expect(res.status).toBe(200);
    expect(mockedUpdateUserRole).toHaveBeenCalledWith("u1", "respondente");
  });
});
