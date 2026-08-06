import { beforeEach, describe, expect, it, vi } from "vitest";

const getDocMock = vi.fn();
const presignMock = vi.fn();
const downloadMock = vi.fn();
const requireAuthMock = vi.fn();
const assertProcessAccessMock = vi.fn();

vi.mock("next/server", () => {
  class MockNextResponse {
    status: number;
    private data: unknown;
    headers: Headers;

    constructor(data: unknown, init?: { status?: number; headers?: HeadersInit }) {
      this.data = data;
      this.status = init?.status ?? 200;
      this.headers = new Headers(init?.headers);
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
  getProcessDocumentById: (...args: unknown[]) => getDocMock(...args),
}));

vi.mock("@/lib/storage/s3-client", () => ({
  getPresignedDownloadUrl: (...args: unknown[]) => presignMock(...args),
}));

vi.mock("@/lib/storage/object-storage", () => ({
  downloadObject: (...args: unknown[]) => downloadMock(...args),
}));

vi.mock("@/lib/storage/s3-env", () => ({
  getPresignExpiresSeconds: () => 900,
}));

const isFilesystemMock = vi.fn();

vi.mock("@/lib/storage/storage-env", () => ({
  isFilesystemBackend: () => isFilesystemMock(),
}));

import { GET } from "./route";

describe("GET /api/processes/[id]/documents/[doc_id]/file", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthMock.mockResolvedValue({
      userId: "user-1",
      role: "analista",
    });
    assertProcessAccessMock.mockResolvedValue(undefined);
    presignMock.mockResolvedValue("https://minio.example/presigned");
    downloadMock.mockResolvedValue(Buffer.from("pdf-bytes"));
    isFilesystemMock.mockReturnValue(false);
  });

  it("backend s3: retorna url e expiresAt quando file_key presente", async () => {
    getDocMock.mockResolvedValue({
      id: "doc-1",
      file_name: "file.pdf",
      file_key: "processes/p1/uuid-file.pdf",
      can_download: true,
    });

    const res = await GET({} as never, {
      params: Promise.resolve({ id: "proc-1", doc_id: "doc-1" }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.url).toBe("https://minio.example/presigned");
    expect(body.expiresAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(presignMock).toHaveBeenCalledWith(
      "processes/p1/uuid-file.pdf",
      900
    );
  });

  it("backend filesystem: faz stream do arquivo", async () => {
    isFilesystemMock.mockReturnValue(true);
    getDocMock.mockResolvedValue({
      id: "doc-1",
      file_name: "relatorio.pdf",
      mime_type: "application/pdf",
      file_key: "processes/p1/uuid-file.pdf",
      can_download: true,
    });

    const res = await GET({} as never, {
      params: Promise.resolve({ id: "proc-1", doc_id: "doc-1" }),
    });

    expect(res.status).toBe(200);
    expect(downloadMock).toHaveBeenCalledWith("processes/p1/uuid-file.pdf");
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toMatch(/relatorio\.pdf/);
    expect(presignMock).not.toHaveBeenCalled();
  });

  it("retorna 404 quando documento não existe", async () => {
    getDocMock.mockResolvedValue(null);

    const res = await GET({} as never, {
      params: Promise.resolve({ id: "proc-1", doc_id: "missing" }),
    });

    expect(res.status).toBe(404);
  });

  it("retorna 422 quando file_key ausente", async () => {
    getDocMock.mockResolvedValue({
      id: "doc-1",
      file_key: null,
      can_download: false,
    });

    const res = await GET({} as never, {
      params: Promise.resolve({ id: "proc-1", doc_id: "doc-1" }),
    });

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/indisponível/i);
    expect(presignMock).not.toHaveBeenCalled();
  });
});
