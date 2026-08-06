import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => {
  class MockNextRequest {
    nextUrl: URL;
    private bodyText: string;

    constructor(url: string, init?: { method?: string; body?: string }) {
      this.nextUrl = new URL(url);
      this.bodyText = init?.body ?? "";
    }

    async json() {
      return JSON.parse(this.bodyText);
    }
  }

  class MockNextResponse {
    status: number;
    headers: Headers;
    private data: unknown;

    constructor(data: unknown, init?: { status?: number; headers?: HeadersInit }) {
      this.data = data;
      this.status = init?.status ?? 200;
      this.headers = new Headers(init?.headers);
    }

    static json(data: unknown, init?: { status?: number }) {
      const res = new MockNextResponse(data, init);
      return res;
    }

    async json() {
      return this.data;
    }
  }

  return { NextRequest: MockNextRequest, NextResponse: MockNextResponse };
});

vi.mock("@/lib/db/users-queries", () => ({
  countUsers: vi.fn(),
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  linkProcessOwner: vi.fn(),
}));

vi.mock("@/lib/auth/password-policy", () => ({
  isEmailDomainAllowed: vi.fn(() => true),
  validatePassword: vi.fn(() => null),
}));

import { NextRequest } from "next/server";
import { POST } from "./route";
import {
  countUsers,
  createUser,
  findUserByEmail,
  hashPassword,
} from "@/lib/db/users-queries";

const mockedCountUsers = vi.mocked(countUsers);
const mockedCreateUser = vi.mocked(createUser);
const mockedFindUserByEmail = vi.mocked(findUserByEmail);
const mockedHashPassword = vi.mocked(hashPassword);

describe("POST /api/auth/session signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SESSION_SECRET = "test-session-secret-min-32-chars!!";
    mockedFindUserByEmail.mockResolvedValue(null);
    mockedCountUsers.mockResolvedValue(0);
    mockedHashPassword.mockResolvedValue("$2b$12$hashed");
    mockedCreateUser.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440000",
      email: "admin@test.com",
      password_hash: "$2b$12$hashed",
      role: "admin",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  });

  it("assigns admin role to first signup", async () => {
    const req = new NextRequest("http://localhost/api/auth/session", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@test.com",
        password: "Valid1!pass",
        mode: "signup",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    expect(mockedCreateUser).toHaveBeenCalledWith(
      expect.objectContaining({ role: "admin" })
    );

    const setCookie = res.headers.get("Set-Cookie");
    expect(setCookie).toContain("sid=");
  });

  it("assigns respondente role when users already exist", async () => {
    mockedCountUsers.mockResolvedValue(2);
    mockedCreateUser.mockResolvedValue({
      id: "660e8400-e29b-41d4-a716-446655440001",
      email: "user@test.com",
      password_hash: "$2b$12$hashed",
      role: "respondente",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const req = new NextRequest("http://localhost/api/auth/session", {
      method: "POST",
      body: JSON.stringify({
        email: "user@test.com",
        password: "Valid1!pass",
        mode: "signup",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mockedCreateUser).toHaveBeenCalledWith(
      expect.objectContaining({ role: "respondente" })
    );
  });
});
