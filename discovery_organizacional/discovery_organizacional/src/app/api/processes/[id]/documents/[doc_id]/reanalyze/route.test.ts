import { beforeEach, describe, expect, it, vi } from "vitest";

const getProcessDocumentForReanalyzeMock = vi.fn();
const runDocumentAnalysisMock = vi.fn();
const persistAnalysisPrefillMock = vi.fn();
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
  requireAuth: vi.fn().mockResolvedValue({
    userId: "user-1",
    role: "analista",
  }),
}));

vi.mock("@/lib/db/process-access", () => ({
  assertProcessAccess: (...args: unknown[]) => assertProcessAccessMock(...args),
}));

vi.mock("@/lib/db/documents-queries", () => ({
  getProcessDocumentForReanalyze: (...args: unknown[]) =>
    getProcessDocumentForReanalyzeMock(...args),
}));

vi.mock("@/lib/documents/run-document-analysis", () => ({
  runDocumentAnalysis: (...args: unknown[]) => runDocumentAnalysisMock(...args),
  DocumentAnalysisError: class DocumentAnalysisError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
}));

vi.mock("@/lib/documents/persist-analysis-prefill", () => ({
  persistAnalysisPrefill: (...args: unknown[]) =>
    persistAnalysisPrefillMock(...args),
}));

import { POST } from "./route";

describe("POST /api/processes/[id]/documents/[doc_id]/reanalyze", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "test-key";
    getProcessDocumentForReanalyzeMock.mockResolvedValue({
      id: "doc-1",
      file_name: "sop.pdf",
      extracted_text: "texto persistido",
      mime_type: "application/pdf",
    });
    runDocumentAnalysisMock.mockResolvedValue({
      pre_filled_answers: [{ questionNumber: 11, answer: "A", confidence: "high" }],
    });
    persistAnalysisPrefillMock.mockResolvedValue(1);
  });

  it("re-analisa com extracted_text sem re-upload", async () => {
    const res = await POST({} as never, {
      params: Promise.resolve({ id: "proc-1", doc_id: "doc-1" }),
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.prefill_count).toBe(1);
    expect(runDocumentAnalysisMock).toHaveBeenCalledWith({
      documentText: "texto persistido",
      fileName: "sop.pdf",
    });
    expect(persistAnalysisPrefillMock).toHaveBeenCalled();
  });

  it("retorna 422 quando documento não tem texto extraído", async () => {
    getProcessDocumentForReanalyzeMock.mockResolvedValue(null);

    const res = await POST({} as never, {
      params: Promise.resolve({ id: "proc-1", doc_id: "doc-1" }),
    });
    const body = await res.json();

    expect(res.status).toBe(422);
    expect(body.error).toContain("texto extraído");
  });
});
