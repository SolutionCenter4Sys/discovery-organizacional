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
  requireAuth: vi.fn().mockResolvedValue({ userId: "user-1", email: "a@test.com", role: "analista" }),
}));

vi.mock("@/lib/db/flowchart-queries", () => ({
  getCurrentFlowchart: vi.fn(),
  appendFlowchartVersion: vi.fn(),
  deleteFlowchartDraft: vi.fn(),
  StaleGenerationError: class StaleGenerationError extends Error {
    currentGeneration: number;
    currentFlowchart: { edit_generation: number; reactflow_json: unknown };
    constructor(currentFlowchart: { edit_generation: number; reactflow_json: unknown }) {
      super("Stale generation");
      this.currentGeneration = currentFlowchart.edit_generation;
      this.currentFlowchart = currentFlowchart;
    }
  },
}));

vi.mock("@/lib/db/queries", () => ({
  promoteProcessToMapped: vi.fn(),
}));

vi.mock("@/lib/flowchart/reactflow-to-mermaid", () => ({
  reactFlowToMermaid: vi.fn(() => "flowchart LR\nA-->B"),
}));

import { NextRequest } from "next/server";
import {
  appendFlowchartVersion,
  deleteFlowchartDraft,
  getCurrentFlowchart,
} from "@/lib/db/flowchart-queries";
import { POST } from "./route";

const mockJson = {
  version: 1,
  nodes: [],
  edges: [],
};

describe("POST /flowchart/publish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentFlowchart).mockResolvedValue({
      id: "fc-1",
      process_id: "proc-1",
      version: 1,
      edit_generation: 2,
      systems: [],
      consolidated_input: { description: "", systems: [], actors: [], sources: [] },
      reactflow_json: mockJson,
    } as never);
    vi.mocked(appendFlowchartVersion).mockResolvedValue({
      id: "fc-2",
      version: 2,
    } as never);
  });

  it("returns 400 when version_change_note is missing or too short", async () => {
    const req = new NextRequest("http://localhost/api/processes/proc-1/flowchart/publish", {
      body: JSON.stringify({ reactflow_json: mockJson, version_change_note: "curto" }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toContain("10 caracteres");
  });

  it("returns 201 when note is valid", async () => {
    const req = new NextRequest("http://localhost/api/processes/proc-1/flowchart/publish", {
      body: JSON.stringify({
        reactflow_json: mockJson,
        version_change_note: "Incluí gateway de aprovação conforme alinhamento com controller",
      }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: "proc-1" }) });

    expect(res.status).toBe(201);
    expect(appendFlowchartVersion).toHaveBeenCalledWith(
      expect.objectContaining({
        published_by: "user-1",
        version_change_note:
          "Incluí gateway de aprovação conforme alinhamento com controller",
      })
    );
    expect(deleteFlowchartDraft).toHaveBeenCalledWith("proc-1");
  });
});
