import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("./users-queries", () => ({
  getUserById: vi.fn(),
}));

vi.mock("./auth", () => ({
  getSession: vi.fn(),
}));

import { getSession } from "./auth";
import { getUserById } from "./users-queries";
import { AuthError, requireAuth } from "./require-auth";

const mockedGetSession = vi.mocked(getSession);
const mockedGetUserById = vi.mocked(getUserById);

function mockReq(): NextRequest {
  return {} as NextRequest;
}

describe("requireAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws 401 when session cookie is missing", async () => {
    mockedGetSession.mockReturnValue(null);
    await expect(requireAuth(mockReq())).rejects.toMatchObject({
      status: 401,
      message: "Não autenticado",
    });
  });

  it("throws 401 when user no longer exists in DB", async () => {
    mockedGetSession.mockReturnValue({ userId: "user-1", email: "a@test.com" });
    mockedGetUserById.mockResolvedValue(null);

    await expect(requireAuth(mockReq())).rejects.toMatchObject({ status: 401 });
  });

  it("throws 403 when role is not allowed", async () => {
    mockedGetSession.mockReturnValue({ userId: "user-1", email: "a@test.com" });
    mockedGetUserById.mockResolvedValue({
      id: "user-1",
      email: "a@test.com",
      role: "respondente",
      password_hash: "x",
      created_at: "",
      updated_at: "",
    });

    await expect(
      requireAuth(mockReq(), { roles: ["admin"] })
    ).rejects.toMatchObject({ status: 403, message: "Sem permissão" });
  });

  it("returns auth context when role matches", async () => {
    mockedGetSession.mockReturnValue({ userId: "user-1", email: "a@test.com" });
    mockedGetUserById.mockResolvedValue({
      id: "user-1",
      email: "a@test.com",
      role: "analista",
      password_hash: "x",
      created_at: "",
      updated_at: "",
    });

    await expect(
      requireAuth(mockReq(), { roles: ["admin", "analista"] })
    ).resolves.toEqual({
      userId: "user-1",
      email: "a@test.com",
      role: "analista",
    });
  });

  it("AuthError carries status code", () => {
    const err = new AuthError(403, "Sem permissão");
    expect(err.status).toBe(403);
    expect(err.message).toBe("Sem permissão");
  });
});
