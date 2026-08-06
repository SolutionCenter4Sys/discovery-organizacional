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
  requireAuth: vi.fn().mockResolvedValue({
    userId: "user-1",
    email: "analista@foursys.com",
    role: "analista",
  }),
}));

vi.mock("@/lib/db/flowchart-queries", () => ({
  getCurrentFlowchart: vi.fn(),
  appendFlowchartVersion: vi.fn(),
  updateActiveFlowchart: vi.fn(),
}));

import { NextRequest } from "next/server";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { POST } from "./route";

const mockedGetCurrent = vi.mocked(getCurrentFlowchart);
const mockedAppend = vi.mocked(appendFlowchartVersion);
const mockedUpdate = vi.mocked(updateActiveFlowchart);

const processId = "proc-blank-1";

describe("POST /api/processes/[id]/flowchart/start-blank", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates an approved blank version when there is no active flowchart", async () => {
    mockedGetCurrent.mockResolvedValue(null);
    mockedAppend.mockResolvedValue({
      id: "fc-1",
      version: 1,
      status: "approved",
      reactflow_json: { version: 1, nodes: [], edges: [] },
      mermaid_definition: "flowchart LR",
      source_type: "manual",
    } as never);

    const req = new NextRequest("http://localhost", { body: "{}" });
    const res = await POST(req, { params: Promise.resolve({ id: processId }) });

    expect(res.status).toBe(201);
    expect(mockedAppend).toHaveBeenCalledWith(
      expect.objectContaining({
        process_id: processId,
        status: "approved",
        approved: true,
        source_type: "manual",
        reactflow_json: { version: 2, nodes: [], edges: [] },
        mermaid_definition: "flowchart LR",
      })
    );
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it("is idempotent — returns existing approved version without creating a new one", async () => {
    const existing = {
      id: "fc-1",
      version: 3,
      status: "approved",
      reactflow_json: { version: 1, nodes: [{ id: "n1" }], edges: [] },
      mermaid_definition: "flowchart LR\n  A-->B",
      source_type: "manual",
    } as never;
    mockedGetCurrent.mockResolvedValue(existing);

    const req = new NextRequest("http://localhost", { body: "{}" });
    const res = await POST(req, { params: Promise.resolve({ id: processId }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(existing);
    expect(mockedAppend).not.toHaveBeenCalled();
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it("migrates legacy `reviewing` flowchart to approved preserving content", async () => {
    const legacyJson = { version: 1, nodes: [{ id: "n1" }], edges: [] };
    mockedGetCurrent.mockResolvedValue({
      id: "fc-legacy",
      version: 1,
      status: "reviewing",
      reactflow_json: legacyJson,
      mermaid_definition: "flowchart LR\n  legacy",
      source_type: "ai",
      consolidated_input: { description: "x" },
      coherence: { coherent: true, missingAspects: [] },
      review_form: { questions: [], estimatedRobustness: 0.5 },
    } as never);
    mockedUpdate.mockResolvedValue({
      id: "fc-legacy",
      version: 1,
      status: "approved",
      reactflow_json: legacyJson,
      mermaid_definition: "flowchart LR\n  legacy",
      source_type: "ai",
    } as never);

    const req = new NextRequest("http://localhost", { body: "{}" });
    const res = await POST(req, { params: Promise.resolve({ id: processId }) });

    expect(res.status).toBe(200);
    expect(mockedUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        process_id: processId,
        status: "approved",
        approved: true,
        reactflow_json: legacyJson,
        mermaid_definition: "flowchart LR\n  legacy",
        source_type: "ai",
      })
    );
    expect(mockedAppend).not.toHaveBeenCalled();
  });

  it("migrates `insufficient` flowchart to approved with empty canvas fallback", async () => {
    mockedGetCurrent.mockResolvedValue({
      id: "fc-insuff",
      version: 1,
      status: "insufficient",
      reactflow_json: null,
      mermaid_definition: null,
      source_type: null,
    } as never);
    mockedUpdate.mockResolvedValue({
      id: "fc-insuff",
      version: 1,
      status: "approved",
      reactflow_json: { version: 1, nodes: [], edges: [] },
      mermaid_definition: "flowchart LR",
      source_type: "manual",
    } as never);

    const req = new NextRequest("http://localhost", { body: "{}" });
    const res = await POST(req, { params: Promise.resolve({ id: processId }) });

    expect(res.status).toBe(200);
    expect(mockedUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "approved",
        approved: true,
        reactflow_json: { version: 2, nodes: [], edges: [] },
        mermaid_definition: "flowchart LR",
        source_type: "manual",
      })
    );
  });
});
