import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => {
  class MockNextRequest {
    private bodyText: string;
    constructor(_url: string, init?: { body?: string }) {
      this.bodyText = init?.body ?? "{}";
    }
    async json() {
      return JSON.parse(this.bodyText);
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
  requireAuth: vi.fn(),
}));

vi.mock("@/lib/flowchart/generate-from-docs-pipeline", () => ({
  previewFlowchartFromDocs: vi.fn(),
  generateFlowchartFromDocs: vi.fn(),
  OverwriteConfirmationRequired: class OverwriteConfirmationRequired extends Error {
    name = "OverwriteConfirmationRequired";
  },
}));

import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/db/require-auth";
import {
  generateFlowchartFromDocs,
  OverwriteConfirmationRequired,
  previewFlowchartFromDocs,
} from "@/lib/flowchart/generate-from-docs-pipeline";
import { POST } from "./route";

const mockedAuth = vi.mocked(requireAuth);
const mockedPreview = vi.mocked(previewFlowchartFromDocs);
const mockedGenerate = vi.mocked(generateFlowchartFromDocs);

const processId = "proc-docs-1";
const consolidated = {
  description: "Descrição",
  systems: [],
  actors: [],
  triggers: [],
  sources: [],
};

describe("POST /api/processes/[id]/flowchart/generate-from-docs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAuth.mockResolvedValue({
      userId: "u1",
      email: "a@foursys.com",
      role: "analista",
    } as never);
  });

  it("preview retorna consolidated_input", async () => {
    mockedPreview.mockResolvedValue({
      consolidated_input: consolidated,
      documentCount: 2,
      documentTexts: [],
    });

    const req = new NextRequest("http://localhost", {
      body: JSON.stringify({ step: "preview" }),
    });
    const res = await POST(req, {
      params: Promise.resolve({ id: processId }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.step).toBe("preview");
    expect(data.documentCount).toBe(2);
  });

  it("generate exige consolidatedInput", async () => {
    const req = new NextRequest("http://localhost", {
      body: JSON.stringify({ step: "generate" }),
    });
    const res = await POST(req, {
      params: Promise.resolve({ id: processId }),
    });
    expect(res.status).toBe(400);
  });

  it("generate retorna flowchart", async () => {
    mockedPreview.mockResolvedValue({
      consolidated_input: consolidated,
      documentCount: 1,
      documentTexts: [{ file_name: "a.pdf", extracted_text: "x" }],
    });
    mockedGenerate.mockResolvedValue({
      id: "fc1",
      status: "approved",
    } as never);

    const req = new NextRequest("http://localhost", {
      body: JSON.stringify({
        step: "generate",
        consolidatedInput: consolidated,
        confirmOverwrite: true,
      }),
    });
    const res = await POST(req, {
      params: Promise.resolve({ id: processId }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.flowchart.status).toBe("approved");
  });

  it("409 quando overwrite não confirmado", async () => {
    mockedPreview.mockResolvedValue({
      consolidated_input: consolidated,
      documentCount: 1,
      documentTexts: [],
    });
    mockedGenerate.mockRejectedValue(new OverwriteConfirmationRequired());

    const req = new NextRequest("http://localhost", {
      body: JSON.stringify({
        step: "generate",
        consolidatedInput: consolidated,
      }),
    });
    const res = await POST(req, {
      params: Promise.resolve({ id: processId }),
    });
    const data = await res.json();

    expect(res.status).toBe(409);
    expect(data.requiresConfirmation).toBe(true);
  });
});
