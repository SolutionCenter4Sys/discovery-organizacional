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

vi.mock("@/lib/db/flowchart-queries", () => ({
  getCurrentFlowchart: vi.fn(),
  updateActiveFlowchart: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  promoteProcessToMapped: vi.fn(),
}));

vi.mock("@/lib/agents/mermaid-generator", () => ({
  runMermaidGenerator: vi.fn(),
}));

import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/db/require-auth";
import {
  getCurrentFlowchart,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import { runMermaidGenerator } from "@/lib/agents/mermaid-generator";
import { POST } from "./route";

const mockedRequireAuth = vi.mocked(requireAuth);
const mockedGetCurrent = vi.mocked(getCurrentFlowchart);
const mockedUpdate = vi.mocked(updateActiveFlowchart);
const mockedPromote = vi.mocked(promoteProcessToMapped);
const mockedGenerator = vi.mocked(runMermaidGenerator);

const processId = "proc-approve-1";
const userId = "user-analista-1";

const reviewingFlowchart = {
  status: "reviewing" as const,
  review_form: {
    questions: [{ id: "q1", prompt: "P?", options: [] }],
  },
  consolidated_input: { description: "Desc" },
};

describe("POST /api/processes/[id]/flowchart/approve (PROD-06)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedRequireAuth.mockResolvedValue({
      userId,
      email: "a@test.com",
      role: "analista",
    });
    mockedGetCurrent.mockResolvedValue(reviewingFlowchart as never);
    mockedGenerator.mockResolvedValue({
      mermaid_definition: "flowchart LR\n  A-->B",
      systems: ["SAP"],
      reactflow_json: { nodes: [], edges: [] },
    } as never);
    mockedUpdate.mockResolvedValue({ status: "approved" } as never);
    mockedPromote.mockResolvedValue({
      id: processId,
      process_stage: "mapped",
    } as never);
  });

  it("calls promoteProcessToMapped after approving flowchart", async () => {
    const req = new NextRequest("http://localhost", {
      body: JSON.stringify({ answers: [], additionalInfo: "" }),
    });
    const res = await POST(req, {
      params: Promise.resolve({ id: processId }),
    });

    expect(res.status).toBe(200);
    expect(mockedUpdate).toHaveBeenCalled();
    expect(mockedPromote).toHaveBeenCalledWith(
      processId,
      userId,
      "Fluxograma aprovado"
    );
  });
});
