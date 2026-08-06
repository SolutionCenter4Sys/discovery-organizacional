import { beforeEach, describe, expect, it, vi } from "vitest";

const listMock = vi.fn();
const requireAuthMock = vi.fn();
const assertProcessAccessMock = vi.fn();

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

  return { NextRequest: class {}, NextResponse: MockNextResponse };
});

vi.mock("@/lib/db/require-auth", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  requireAuth: (...args: unknown[]) => requireAuthMock(...args),
}));

vi.mock("@/lib/db/process-access", () => ({
  assertProcessAccess: (...args: unknown[]) => assertProcessAccessMock(...args),
}));

vi.mock("@/lib/db/documents-queries", () => ({
  listProcessDocumentsLibrary: (...args: unknown[]) => listMock(...args),
}));

import { GET } from "./route";

describe("GET /api/processes/[id]/documents", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthMock.mockResolvedValue({
      userId: "user-1",
      role: "analista",
    });
    assertProcessAccessMock.mockResolvedValue(undefined);
    listMock.mockResolvedValue([
      {
        id: "doc-1",
        file_name: "manual.pdf",
        uploaded_at: "2026-06-01T10:00:00.000Z",
        mime_type: "application/pdf",
        file_size: 1024,
        has_extracted_text: true,
        can_download: true,
        file_key: "key-1",
      },
    ]);
  });

  it("retorna 200 com lista para usuário autenticado", async () => {
    const res = await GET({} as never, {
      params: Promise.resolve({ id: "proc-1" }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      file_name: "manual.pdf",
      has_extracted_text: true,
      mime_type: "application/pdf",
      file_size: 1024,
    });
    expect(assertProcessAccessMock).toHaveBeenCalledWith(
      "user-1",
      "proc-1",
      "analista"
    );
  });

  it("retorna 401 sem sessão", async () => {
    const { AuthError } = await import("@/lib/db/require-auth");
    requireAuthMock.mockRejectedValue(new AuthError(401, "Não autenticado"));

    const res = await GET({} as never, {
      params: Promise.resolve({ id: "proc-1" }),
    });

    expect(res.status).toBe(401);
  });

  it("retorna 403 para respondente sem ownership", async () => {
    const { AuthError } = await import("@/lib/db/require-auth");
    assertProcessAccessMock.mockRejectedValue(
      new AuthError(403, "Sem acesso a este processo")
    );

    const res = await GET({} as never, {
      params: Promise.resolve({ id: "proc-1" }),
    });

    expect(res.status).toBe(403);
  });
});
