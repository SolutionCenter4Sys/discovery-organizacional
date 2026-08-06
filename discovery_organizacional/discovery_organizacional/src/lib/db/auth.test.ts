import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { NextRequest } from "next/server";
import { getSession, makeCookieHeader } from "./auth";

const TEST_SECRET = "test-session-secret-min-32-chars!!";

function mockRequest(cookieValue?: string): NextRequest {
  return {
    cookies: {
      get: (name: string) =>
        name === "sid" && cookieValue ? { value: cookieValue } : undefined,
    },
  } as NextRequest;
}

describe("auth HMAC session", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    delete process.env.SESSION_SECRET;
    delete process.env.APP_ENV;
  });

  it("round-trips encode/decode via cookie header", () => {
    const session = { userId: "550e8400-e29b-41d4-a716-446655440000", email: "user@test.com" };
    const header = makeCookieHeader(session);
    const token = header.match(/sid=([^;]+)/)?.[1];
    expect(token).toBeTruthy();

    const req = mockRequest(token);
    expect(getSession(req)).toEqual(session);
  });

  it("includes Secure flag in PRD", () => {
    process.env.APP_ENV = "PRD";
    const header = makeCookieHeader({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      email: "user@test.com",
    });
    expect(header).toContain("; Secure");
  });

  it("omits Secure flag in HML", () => {
    process.env.APP_ENV = "HML";
    const header = makeCookieHeader({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      email: "user@test.com",
    });
    expect(header).not.toContain("; Secure");
  });

  it("clears cookie with Secure in PRD", () => {
    process.env.APP_ENV = "PRD";
    const header = makeCookieHeader(null);
    expect(header).toContain("Max-Age=0");
    expect(header).toContain("; Secure");
  });
});
