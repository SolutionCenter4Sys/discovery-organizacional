import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const runImportMock = vi.fn();
const persistVisualImportMock = vi.fn();
const appendFlowchartVersionMock = vi.fn();
const insertDocumentMock = vi.fn();
const createProcessMock = vi.fn();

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
    email: "analista@foursys.com",
    role: "analista",
  }),
}));

vi.mock("@/lib/db/queries", () => ({
  createProcess: (...args: unknown[]) => createProcessMock(...args),
}));

vi.mock("@/lib/db/flowchart-queries", () => ({
  appendFlowchartVersion: (...args: unknown[]) =>
    appendFlowchartVersionMock(...args),
  insertDocument: (...args: unknown[]) => insertDocumentMock(...args),
}));

vi.mock("@/lib/import/import-engine", () => ({
  runImport: (...args: unknown[]) => runImportMock(...args),
}));

vi.mock("@/lib/import/persist-visual-import", () => ({
  persistVisualImport: (...args: unknown[]) =>
    persistVisualImportMock(...args),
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

const approvedFlowchart = {
  id: "fc-1",
  version: 1,
  status: "approved",
  reactflow_json: sampleJson,
  mermaid_definition: "flowchart LR\n  n1[Início]",
  source_type: "file",
};

function makeMultipartRequest(
  fields: Record<string, string | File>,
  query = ""
) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.append(key, value);
  }
  return new NextRequest(`http://localhost/api/processes/from-import${query}`, {
    formData: form,
  });
}

function makePngFile(name = "diagrama.png") {
  return new File([new Uint8Array([137, 80, 78, 71])], name, {
    type: "image/png",
  });
}

function makeTxtFile(content: string, name = "processo.txt") {
  return new File([content], name, { type: "text/plain" });
}

describe("POST /api/processes/from-import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createProcessMock.mockResolvedValue({ id: "proc-new" });
    persistVisualImportMock.mockResolvedValue({
      flowchart: approvedFlowchart,
      warnings: [],
    });
    insertDocumentMock.mockResolvedValue(undefined);
  });

  it("não importa extractImageFlowchart nem pdf-extract no caminho visual", () => {
    const routeSource = readFileSync(
      resolve(process.cwd(), "src/app/api/processes/from-import/route.ts"),
      "utf8"
    );
    expect(routeSource).not.toMatch(/extractImageFlowchart/);
    expect(routeSource).not.toMatch(/pdf-extract/);
    expect(routeSource).toMatch(/runImport/);
    expect(routeSource).toMatch(/persistVisualImport/);
  });

  it("import visual PNG → persistVisualImport → 201 com flowchart approved", async () => {
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "visual",
      json: sampleJson,
      mermaid: "flowchart LR\n  n1[Início]",
      warnings: [],
      importMeta: {
        method: "vision",
        fileName: "diagrama.png",
        mimeType: "image/png",
        ai_run_id: "run-1",
        layoutSource: "preserved",
        bboxCoverage: 1,
      },
    });

    const req = makeMultipartRequest({
      name: "Processo importado",
      file: makePngFile(),
    });
    const res = await POST(req);

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.flowchart.status).toBe("approved");
    expect(body.importMeta.ai_run_id).toBe("run-1");
    expect(body.importMeta.layoutSource).toBe("preserved");
    expect(persistVisualImportMock).toHaveBeenCalledTimes(1);
    expect(appendFlowchartVersionMock).not.toHaveBeenCalled();
    expect(insertDocumentMock).not.toHaveBeenCalled();
  });

  it("warnings não bloqueiam persist — 201 com warnings no body (D-19)", async () => {
    const warnings = ["PDF multi-página"];
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "visual",
      json: sampleJson,
      mermaid: "flowchart LR",
      warnings,
      importMeta: {
        method: "vision",
        fileName: "doc.pdf",
        mimeType: "application/pdf",
        ai_run_id: "run-2",
        layoutSource: "preserved",
        bboxCoverage: 1,
      },
    });
    persistVisualImportMock.mockResolvedValue({
      flowchart: approvedFlowchart,
      warnings,
    });

    const req = makeMultipartRequest({
      name: "Processo PDF",
      file: new File([new Uint8Array([37, 80, 68, 70])], "doc.pdf", {
        type: "application/pdf",
      }),
    });
    const res = await POST(req);

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.warnings).toEqual(warnings);
    expect(body.flowchart.status).toBe("approved");
    expect(persistVisualImportMock).toHaveBeenCalledTimes(1);
  });

  it("import visual com warnings de layout retorna importMeta.layoutSource", async () => {
    const warnings = ["2 nós sem posição — layout parcial aplicado"];
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "visual",
      json: sampleJson,
      mermaid: "flowchart LR",
      warnings,
      importMeta: {
        method: "vision",
        fileName: "doc.pdf",
        mimeType: "application/pdf",
        ai_run_id: "run-hybrid",
        layoutSource: "hybrid",
        bboxCoverage: 0.8,
      },
    });
    persistVisualImportMock.mockResolvedValue({
      flowchart: approvedFlowchart,
      warnings,
    });

    const req = makeMultipartRequest({
      name: "Processo híbrido",
      file: makePngFile("doc.pdf"),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.warnings).toEqual(warnings);
    expect(body.importMeta.layoutSource).toBe("hybrid");
    expect(body.importMeta.bboxCoverage).toBe(0.8);
  });

  it("TOPOLOGY_INVALID → 422 estruturado sem persistir", async () => {
    runImportMock.mockResolvedValue({
      ok: false,
      code: "TOPOLOGY_INVALID",
      error: "Nó órfão detectado",
      details: [{ message: "Aresta aponta para nó inexistente", nodeId: "e1" }],
    });

    const req = makeMultipartRequest({
      name: "Processo inválido",
      file: makePngFile(),
    });
    const res = await POST(req);

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.code).toBe("TOPOLOGY_INVALID");
    expect(body.error).toBeTruthy();
    expect(body.details).toHaveLength(1);
    expect(persistVisualImportMock).not.toHaveBeenCalled();
    expect(appendFlowchartVersionMock).not.toHaveBeenCalled();
  });

  it("TXT prosaico → insertDocument only, sem flowchart", async () => {
    const extractedText = "Este é um documento de processo em prosa.";
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "semantic",
      extractedText,
    });

    const req = makeMultipartRequest({
      name: "Processo texto",
      file: makeTxtFile(extractedText),
    });
    const res = await POST(req);

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.file_name).toBe("processo.txt");
    expect(body.length).toBe(extractedText.length);
    expect(insertDocumentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        process_id: "proc-new",
        extracted_text: extractedText,
      })
    );
    expect(persistVisualImportMock).not.toHaveBeenCalled();
    expect(appendFlowchartVersionMock).not.toHaveBeenCalled();
  });

  it("processId existente — upload visual sem criar processo", async () => {
    runImportMock.mockResolvedValue({
      ok: true,
      pipeline: "visual",
      json: sampleJson,
      mermaid: "flowchart LR",
      warnings: [],
      importMeta: {
        method: "vision",
        fileName: "fluxo.png",
        mimeType: "image/png",
        ai_run_id: "run-3",
        layoutSource: "preserved",
        bboxCoverage: 1,
      },
    });

    const req = makeMultipartRequest(
      { file: makePngFile("fluxo.png") },
      "?processId=proc-existing"
    );
    const res = await POST(req);

    expect(res.status).toBe(201);
    expect(createProcessMock).not.toHaveBeenCalled();
    expect(persistVisualImportMock).toHaveBeenCalledWith(
      expect.objectContaining({ processId: "proc-existing" })
    );
  });

  it("exige name quando não há processId na query", async () => {
    const req = makeMultipartRequest({ file: makePngFile() });
    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(createProcessMock).not.toHaveBeenCalled();
  });
});
