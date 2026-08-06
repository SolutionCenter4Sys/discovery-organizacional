/**
 * Helpers compartilhados para testes de Route Handlers.
 * Importar via @/test/mock-next-server
 */

export function mockNextServerModule() {
  class MockNextRequest {
    nextUrl: URL;
    private bodyText: string;
    url: string;

    constructor(url: string, init?: { method?: string; body?: string }) {
      this.url = url;
      this.nextUrl = new URL(url, "http://localhost:3000");
      this.bodyText = init?.body ?? "";
    }

    async json() {
      return JSON.parse(this.bodyText);
    }

    async formData() {
      return new FormData();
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

    static json(data: unknown, init?: { status?: number; headers?: HeadersInit }) {
      return new MockNextResponse(data, init);
    }

    async json() {
      return this.data;
    }
  }

  return { NextRequest: MockNextRequest, NextResponse: MockNextResponse };
}

export type JsonResponse = {
  status: number;
  data: unknown;
  headers?: Headers;
  json?: () => Promise<unknown>;
};

export function asJsonResponse(res: unknown): JsonResponse {
  return res as JsonResponse;
}

export const TEST_ORG_ID = "550e8400-e29b-41d4-a716-446655440000";
export const TEST_USER_ID = "660e8400-e29b-41d4-a716-446655440001";
export const TEST_PROCESS_ID = "770e8400-e29b-41d4-a716-446655440002";
export const TEST_CAMPAIGN_ID = "880e8400-e29b-41d4-a716-446655440003";

export const mockSessionUser = {
  userId: TEST_USER_ID,
  email: "analista@test.com",
  role: "analista" as const,
};
