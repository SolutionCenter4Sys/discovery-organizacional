import { beforeEach, describe, expect, it, vi } from "vitest";

const storeDocumentFromBufferMock = vi.fn();
const insertDocumentMock = vi.fn();
const findExactDuplicateDocumentMock = vi.fn();
const extractPdfTextMock = vi.fn();
const assertProcessAccessMock = vi.fn();
const runDocumentAnalysisMock = vi.fn();

vi.mock("next/server", () => {
  class MockNextRequest {
    private form: FormData;

    constructor(init?: { formData?: FormData }) {
      this.form = init?.formData ?? new FormData();
    }

    async formData() {
      return this.form;
    }
  }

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

  return { NextRequest: MockNextRequest, NextResponse: MockNextResponse };
});

vi.mock("@/lib/db/require-auth", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  requireAuth: vi.fn().mockResolvedValue({
    userId: "user-1",
    role: "analista",
  }),
}));

vi.mock("@/lib/db/process-access", () => ({
  assertProcessAccess: (...args: unknown[]) => assertProcessAccessMock(...args),
}));

vi.mock("@/lib/db/flowchart-queries", () => ({
  insertDocument: (...args: unknown[]) => insertDocumentMock(...args),
}));

vi.mock("@/lib/db/documents-queries", () => ({
  findExactDuplicateDocument: (...args: unknown[]) =>
    findExactDuplicateDocumentMock(...args),
}));

vi.mock("@/lib/documents/store-document-from-buffer", () => ({
  storeDocumentFromBuffer: (...args: unknown[]) =>
    storeDocumentFromBufferMock(...args),
}));

vi.mock("@/lib/pdf-extract", () => ({
  extractPdfText: (...args: unknown[]) => extractPdfTextMock(...args),
  extractImageFlowchart: vi.fn(),
  isImageMimeType: (mime: string) => mime.startsWith("image/"),
}));

vi.mock("@/lib/document-chunking", () => ({
  prepareDocumentContent: vi.fn(async (text: string) => text),
}));

vi.mock("@/lib/documents/run-document-analysis", () => ({
  DocumentAnalysisError: class DocumentAnalysisError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
  runDocumentAnalysis: (...args: unknown[]) => runDocumentAnalysisMock(...args),
}));

vi.mock("@/lib/documents/document-analysis-env", () => ({
  getDocumentAnalysisProvider: vi.fn(() => "openai"),
}));

import { NextRequest } from "next/server";
import { POST } from "./route";

function makePdfRequest(processId?: string) {
  const form = new FormData();
  const file = new File([new Uint8Array([1, 2, 3])], "relatorio.pdf", {
    type: "application/pdf",
  });
  form.append("file", file);
  if (processId) form.append("process_id", processId);
  return new NextRequest({ formData: form });
}

describe("POST /api/document-analysis", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "test-key";
    assertProcessAccessMock.mockResolvedValue(undefined);
    findExactDuplicateDocumentMock.mockResolvedValue(null);
    extractPdfTextMock.mockResolvedValue({
      ok: true,
      text: "Texto extraído do PDF",
    });
    storeDocumentFromBufferMock.mockResolvedValue({
      fileKey: "key-pdf",
      extractedText: "Texto extraído do PDF",
    });
    runDocumentAnalysisMock.mockResolvedValue({ pre_filled_answers: [] });
  });

  it("chama storeDocumentFromBuffer para PDF com process_id", async () => {
    const res = await POST(makePdfRequest("proc-1"));

    expect(res.status).toBe(200);
    expect(storeDocumentFromBufferMock).toHaveBeenCalledWith(
      expect.objectContaining({
        processId: "proc-1",
        fileName: "relatorio.pdf",
        mimeType: "application/pdf",
      })
    );
    expect(insertDocumentMock).not.toHaveBeenCalled();
  });

  it("retorna 409 quando documento idêntico já existe", async () => {
    findExactDuplicateDocumentMock.mockResolvedValue({
      id: "doc-dup",
      file_name: "relatorio.pdf",
      file_size: 3,
    });

    const res = await POST(makePdfRequest("proc-1"));
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.error).toBe("Documento já enviado");
    expect(storeDocumentFromBufferMock).not.toHaveBeenCalled();
  });
});
