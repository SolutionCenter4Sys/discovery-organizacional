import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const runImportMock = vi.fn();
const appendFlowchartVersionMock = vi.fn();
const insertDocumentMock = vi.fn();
const storeDocumentFromBufferMock = vi.fn();

vi.mock("next/server", () => {
  class MockNextRequest {
    url: string;
    private form: FormData;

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
    email: "analista@foursys.com",
    role: "analista",
  }),
}));

vi.mock("@/lib/db/flowchart-queries", () => ({
  appendFlowchartVersion: (...args: unknown[]) =>
    appendFlowchartVersionMock(...args),
  insertDocument: (...args: unknown[]) => insertDocumentMock(...args),
}));

vi.mock("@/lib/documents/store-document-from-buffer", () => ({
  storeDocumentFromBuffer: (...args: unknown[]) =>
    storeDocumentFromBufferMock(...args),
}));

vi.mock("@/lib/import/import-engine", () => ({
  runImport: (...args: unknown[]) => runImportMock(...args),
}));

import { NextRequest } from "next/server";
import { POST } from "./route";

const sampleJson = {
  version: 1,
  nodes: [
    {
      id: "n1",
      type: "action",
      position: { x: 0, y: 0 },
      data: { label: "Início", source: "ai-generated" as const },
    },
  ],
  edges: [],
};

const sampleImportGraph = {
  nodes: [{ id: "n1", label: "Início", shape: "rectangle" as const }],
  edges: [],
  method: "vision" as const,
};

function makeMultipartRequest(file: File | null) {
  const form = new FormData();
  if (file) form.append("file", file);
  return new NextRequest(
    "http://localhost/api/processes/proc-1/flowchart/upload-document",
    { formData: form }
  );
}

function makePngFile(name = "diagrama.png") {
  return new File([new Uint8Array([137, 80, 78, 71])], name, {
    type: "image/png",
  });
}

function makeTxtFile(content: string, name = "processo.txt") {
  return new File([content], name, { type: "text/plain" });
}

describe("POST /flowchart/upload-document", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insertDocumentMock.mockResolvedValue(undefined);
    storeDocumentFromBufferMock.mockResolvedValue({
      fileKey: "processes/proc-1/uuid-processo.txt",
      extractedText: "texto",
    });
  });

  it("não usa extractImageFlowchart nem pdf-extract", () => {
    const routeSource = readFileSync(
      resolve(
        process.cwd(),
        "src/app/api/processes/[id]/flowchart/upload-document/route.ts"
      ),
      "utf8"
    );
    expect(routeSource).not.toMatch(/extractImageFlowchart/);
    expect(routeSource).not.toMatch(/pdf-extract/);
    expect(routeSource).toMatch(/runImport/);
  });

  it("retorna 400 quando arquivo não enviado", async () => {
    const req = makeMultipartRequest(null);
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Arquivo não enviado");
  });

  it("visual PNG → preview 200 sem appendFlowchartVersion (D-11)", async () => {
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "visual",
      json: sampleJson,
      mermaid: "flowchart LR\n  n1[Início]",
      warnings: [],
      importGraph: sampleImportGraph,
      importMeta: {
        method: "vision",
        fileName: "diagrama.png",
        mimeType: "image/png",
        ai_run_id: "run-1",
        layoutSource: "preserved",
        bboxCoverage: 1,
      },
    });

    const req = makeMultipartRequest(makePngFile());
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.preview).toBe(true);
    expect(body.flowchart.reactflow_json).toEqual(sampleJson);
    expect(body.flowchart.mermaid_definition).toBe("flowchart LR\n  n1[Início]");
    expect(body.importGraph).toEqual(sampleImportGraph);
    expect(body.importMeta.ai_run_id).toBe("run-1");
    expect(body.importMeta.layoutSource).toBe("preserved");
    expect(appendFlowchartVersionMock).not.toHaveBeenCalled();
    expect(insertDocumentMock).not.toHaveBeenCalled();
  });

  it("preview visual com warnings de branch label e importMeta.layoutSource", async () => {
    const warnings = ['Gateway "gw" com 2 saídas sem label de ramo capturado na fonte'];
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "visual",
      json: sampleJson,
      mermaid: "flowchart LR",
      warnings,
      importGraph: sampleImportGraph,
      importMeta: {
        method: "vision",
        fileName: "diagrama.png",
        mimeType: "image/png",
        ai_run_id: "run-branch",
        layoutSource: "hybrid",
        bboxCoverage: 0.8,
      },
    });

    const req = makeMultipartRequest(makePngFile());
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.preview).toBe(true);
    expect(body.warnings).toEqual(warnings);
    expect(body.importMeta.layoutSource).toBe("hybrid");
  });

  it("EXTRACTION_FAILED denso → 422 RESPONSE_TRUNCATED", async () => {
    runImportMock.mockResolvedValue({
      ok: false,
      code: "EXTRACTION_FAILED",
      error:
        "Diagrama muito denso para extração em uma passagem — tente exportar em resolução menor ou dividir o fluxo em partes.",
      details: [],
    });

    const req = makeMultipartRequest(makePngFile());
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.code).toBe("RESPONSE_TRUNCATED");
    expect(body.error).toMatch(/muito denso/i);
  });

  it("TOPOLOGY_INVALID → 422 estruturado sem persistir", async () => {
    runImportMock.mockResolvedValue({
      ok: false,
      code: "TOPOLOGY_INVALID",
      error: "Nó órfão detectado",
      details: [{ message: "Aresta inválida", nodeId: "e1" }],
    });

    const req = makeMultipartRequest(makePngFile());
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.code).toBe("TOPOLOGY_INVALID");
    expect(body.details).toHaveLength(1);
    expect(appendFlowchartVersionMock).not.toHaveBeenCalled();
    expect(insertDocumentMock).not.toHaveBeenCalled();
  });

  it("TXT prosaico → storeDocumentFromBuffer (sem insertDocument)", async () => {
    const extractedText = "Descrição do processo em prosa.";
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "semantic",
      extractedText,
    });

    const req = makeMultipartRequest(makeTxtFile(extractedText));
    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.file_name).toBe("processo.txt");
    expect(body.length).toBe(extractedText.length);
    expect(body.preview).toBeUndefined();
    expect(storeDocumentFromBufferMock).toHaveBeenCalledWith(
      expect.objectContaining({
        processId: "proc-1",
        fileName: "processo.txt",
        mimeType: "text/plain",
      })
    );
    expect(insertDocumentMock).not.toHaveBeenCalled();
    expect(appendFlowchartVersionMock).not.toHaveBeenCalled();
  });
});
