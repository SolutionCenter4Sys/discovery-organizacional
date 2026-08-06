import { beforeEach, describe, expect, it, vi } from "vitest";

const runFromDocumentsPipelineMock = vi.fn();

vi.mock("@/lib/documents/run-document-analysis", () => ({
  DocumentAnalysisError: class DocumentAnalysisError extends Error {
    code = "ANALYSIS_ERROR";
  },
}));

vi.mock("next/server", () => {
  class MockNextRequest {
    private form: FormData;
    url: string;

    constructor(url: string, init?: { formData?: FormData }) {
      this.url = url;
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

vi.mock("@/lib/documents/semantic-document-mime", () => ({
  isSemanticDocumentFile: (file: File) =>
    ["application/pdf", "text/plain", "text/vtt"].includes(file.type) ||
    file.name.endsWith(".txt") ||
    file.name.endsWith(".vtt"),
  resolveSemanticMime: (file: File) => {
    if (file.name.endsWith(".vtt")) return "text/vtt";
    if (file.type) return file.type;
    return "text/plain";
  },
}));

vi.mock("@/lib/documents/from-documents-pipeline", () => ({
  runFromDocumentsPipeline: (...args: unknown[]) =>
    runFromDocumentsPipelineMock(...args),
}));

vi.mock("@/lib/import/import-stream-server", () => ({
  createImportNdjsonResponse: (run: (emit: (e: unknown) => void) => Promise<void>) => {
    const events: unknown[] = [];
    const emit = (e: unknown) => events.push(e);
    return run(emit).then(() => ({
      status: 200,
      headers: new Headers({ "content-type": "application/x-ndjson" }),
      async json() {
        return events;
      },
    }));
  },
}));

import { POST } from "./route";

function makeTxtFile(content: string, name = "processo.txt") {
  return new File([content], name, { type: "text/plain" });
}

describe("POST /api/processes/from-documents", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runFromDocumentsPipelineMock.mockResolvedValue({
      process: { id: "proc-1", process_name: "Processo Fiscal" },
      files: [
        {
          fileName: "processo.txt",
          fileKey: "docs/proc-1/processo.txt",
          analysis: { process_name: "Processo Fiscal" },
          prefillCount: 3,
        },
      ],
      suggestedProcessName: "Processo Fiscal",
      totalPrefillCount: 3,
    });
  });

  it("rejeita request sem arquivos", async () => {
    const form = new FormData();
    form.append("name", "Teste");
    const req = new Request("http://localhost/api/processes/from-documents", {
      method: "POST",
      body: form,
    });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/arquivo/i);
  });

  it("rejeita formato não suportado", async () => {
    const form = new FormData();
    form.append("files[]", new File(["x"], "flow.png", { type: "image/png" }));
    const req = new Request("http://localhost/api/processes/from-documents", {
      method: "POST",
      body: form,
    });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("UNSUPPORTED_FORMAT");
  });

  it("cria processo e retorna payload com documentos analisados", async () => {
    const form = new FormData();
    form.append("files[]", makeTxtFile("etapa 1"));
    form.append("name", "Meu Processo");
    const req = new Request("http://localhost/api/processes/from-documents", {
      method: "POST",
      body: form,
    });
    const res = await POST(req as never);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.id).toBe("proc-1");
    expect(body.total_prefill_count).toBe(3);
    expect(body.documents).toHaveLength(1);
    expect(runFromDocumentsPipelineMock).toHaveBeenCalledWith(
      expect.objectContaining({
        processName: "Meu Processo",
        userId: "user-1",
      })
    );
  });

  it("aceita múltiplos arquivos sem name (derivado no pipeline)", async () => {
    const form = new FormData();
    form.append("files[]", makeTxtFile("a", "a.txt"));
    form.append("files[]", makeTxtFile("b", "b.vtt"));
    const req = new Request("http://localhost/api/processes/from-documents", {
      method: "POST",
      body: form,
    });
    const res = await POST(req as never);
    expect(res.status).toBe(201);
    expect(runFromDocumentsPipelineMock).toHaveBeenCalledWith(
      expect.objectContaining({
        processName: undefined,
        files: expect.arrayContaining([
          expect.objectContaining({ fileName: "a.txt" }),
          expect.objectContaining({ fileName: "b.vtt" }),
        ]),
      })
    );
  });
});
