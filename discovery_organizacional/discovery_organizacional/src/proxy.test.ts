import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetSession = vi.fn();

vi.mock("@/lib/db/auth", () => ({
  getSession: (req: unknown) => mockGetSession(req),
}));

vi.mock("next/server", () => {
  class MockNextRequest {
    nextUrl: URL;
    method: string;
    url: string;
    cookies = { get: () => undefined };

    constructor(url: string, init?: { method?: string }) {
      this.url = url;
      this.nextUrl = new URL(url);
      this.method = init?.method ?? "GET";
    }
  }

  class MockNextResponse {
    status: number;
    headers: Headers;
    private data: unknown;
    type: "next" | "redirect" | "json";

    constructor(
      data: unknown,
      init?: { status?: number; headers?: HeadersInit; type?: MockNextResponse["type"] }
    ) {
      this.data = data;
      this.status = init?.status ?? 200;
      this.headers = new Headers(init?.headers);
      this.type = init?.type ?? "json";
    }

    static next() {
      return new MockNextResponse(null, { type: "next" });
    }

    static redirect(url: URL | string) {
      const target = typeof url === "string" ? url : url.toString();
      return new MockNextResponse(null, {
        status: 307,
        headers: { Location: target },
        type: "redirect",
      });
    }

    static json(data: unknown, init?: { status?: number }) {
      return new MockNextResponse(data, {
        status: init?.status ?? 200,
        type: "json",
      });
    }

    async json() {
      return this.data;
    }
  }

  return { NextRequest: MockNextRequest, NextResponse: MockNextResponse };
});

import { NextRequest } from "next/server";
import { proxy, PUBLIC_PAGE_PREFIXES } from "./proxy";

describe("proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockReturnValue(null);
  });

  it("does not list /chat in PUBLIC_PAGE_PREFIXES", () => {
    expect(PUBLIC_PAGE_PREFIXES.some((p) => p.includes("chat"))).toBe(false);
  });

  it("passes through /login without redirect", async () => {
    const req = new NextRequest("http://localhost/login");
    const res = await proxy(req);
    expect(res.type).toBe("next");
    expect(res.status).toBe(200);
  });

  it("passes through /d/test-slug without redirect", async () => {
    const req = new NextRequest("http://localhost/d/test-slug");
    const res = await proxy(req);
    expect(res.type).toBe("next");
  });

  it("redirects unauthenticated /dashboard to login with next", async () => {
    const req = new NextRequest("http://localhost/dashboard");
    const res = await proxy(req);
    expect(res.type).toBe("redirect");
    expect(res.headers.get("Location")).toContain("/login?next=");
    expect(res.headers.get("Location")).toContain(
      encodeURIComponent("/dashboard")
    );
  });

  it("redirects unauthenticated /chat/uuid to login", async () => {
    const req = new NextRequest("http://localhost/chat/550e8400-e29b-41d4-a716-446655440000");
    const res = await proxy(req);
    expect(res.type).toBe("redirect");
    expect(res.headers.get("Location")).toMatch(/\/login\?next=/);
  });

  it("allows public GET /api/health without session", async () => {
    const req = new NextRequest("http://localhost/api/health", {
      method: "GET",
    });
    const res = await proxy(req);
    expect(res.type).toBe("next");
    expect(mockGetSession).not.toHaveBeenCalled();
  });

  it("allows public GET /api/campaigns/by-slug/foo without session", async () => {
    const req = new NextRequest("http://localhost/api/campaigns/by-slug/foo", {
      method: "GET",
    });
    const res = await proxy(req);
    expect(res.type).toBe("next");
    expect(mockGetSession).not.toHaveBeenCalled();
  });

  it("returns 401 JSON for unauthenticated GET /api/processes", async () => {
    const req = new NextRequest("http://localhost/api/processes", {
      method: "GET",
    });
    const res = await proxy(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body).toEqual({ error: "Não autenticado" });
  });
});
