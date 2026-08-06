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
  appendFlowchartVersion: vi.fn(),
  getCurrentFlowchart: vi.fn(),
  saveFlowchartChatMessage: vi.fn(),
  updateActiveFlowchart: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  promoteProcessToMapped: vi.fn(),
  appendStageAuditEntry: vi.fn(),
}));

vi.mock("@/lib/agents/approver", () => ({
  runApprover: vi.fn(),
}));

vi.mock("@/lib/flowchart/mermaid-to-reactflow", () => ({
  mermaidToReactFlow: vi.fn(),
}));

vi.mock("@/lib/agents/ai-run", () => ({
  newAiRun: vi.fn(() => ({ ai_run_id: "run-1", ai_model: "gpt-4o" })),
}));

import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/db/require-auth";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  saveFlowchartChatMessage,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import {
  appendStageAuditEntry,
  promoteProcessToMapped,
} from "@/lib/db/queries";
import { runApprover } from "@/lib/agents/approver";
import { mermaidToReactFlow } from "@/lib/flowchart/mermaid-to-reactflow";
import { POST } from "./route";

const mockedRequireAuth = vi.mocked(requireAuth);
const mockedGetCurrent = vi.mocked(getCurrentFlowchart);
const mockedAppendVersion = vi.mocked(appendFlowchartVersion);
const mockedSaveMessage = vi.mocked(saveFlowchartChatMessage);
const mockedUpdateActive = vi.mocked(updateActiveFlowchart);
const mockedPromote = vi.mocked(promoteProcessToMapped);
const mockedAudit = vi.mocked(appendStageAuditEntry);
const mockedApprover = vi.mocked(runApprover);
const mockedMermaidToRf = vi.mocked(mermaidToReactFlow);

const processId = "proc-chat-1";
const userId = "user-analista-1";
const userEmail = "analista@foursys.com";

const approvedFlowchart = {
  status: "approved" as const,
  version: 2,
  mermaid_definition: "flowchart LR\n  A-->B",
  systems: ["SAP"],
  consolidated_input: { description: "Desc", systems: [], actors: [], sources: [] },
  review_form: null,
  source_type: "ai" as const,
  layout_mode: "flow" as const,
};

describe("POST /api/processes/[id]/flowchart/chat (PROD-06)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedRequireAuth.mockResolvedValue({
      userId,
      email: userEmail,
      role: "analista",
    });
    mockedGetCurrent.mockResolvedValue(approvedFlowchart as never);
    mockedSaveMessage.mockResolvedValue(undefined as never);
    mockedMermaidToRf.mockReturnValue({ json: { nodes: [], edges: [] } } as never);
    mockedAppendVersion.mockResolvedValue({
      ...approvedFlowchart,
      version: 3,
    } as never);
    mockedPromote.mockResolvedValue({
      id: processId,
      process_stage: "mapped",
    } as never);
    mockedAudit.mockResolvedValue(undefined as never);
  });

  it("accept calls promote and collaborative audit entry", async () => {
    mockedApprover.mockResolvedValue({
      decision: "accept",
      newMermaid: "flowchart LR\n  A-->C",
      appliedPatch: "Adicionado passo C",
      rationale: "Alteração coerente",
    } as never);

    const req = new NextRequest("http://localhost", {
      body: JSON.stringify({ message: "Adicionar passo C" }),
    });
    const res = await POST(req, {
      params: Promise.resolve({ id: processId }),
    });

    expect(res.status).toBe(200);
    expect(mockedPromote).toHaveBeenCalledWith(
      processId,
      userId,
      "Fluxograma aprovado"
    );
    expect(mockedAudit).toHaveBeenCalledWith(
      processId,
      userId,
      expect.stringMatching(/^IA \(em colaboração com analista@foursys\.com\):/)
    );
    expect(mockedAudit.mock.calls[0]?.[2]).toContain("Adicionado passo C");
  });

  it("needs_review keeps approved status and records same-stage audit", async () => {
    // Após o refactor "IA opcional", `needs_review` persiste perguntas em
    // `review_form` SEM mudar o status — o usuário continua no editor.
    mockedApprover.mockResolvedValue({
      decision: "needs_review",
      newQuestions: [
        {
          id: "q-new",
          prompt: "Nova exceção?",
          options: [],
          category: "exception",
        },
      ],
      rationale: "Precisa revisar exceção",
    } as never);
    mockedUpdateActive.mockResolvedValue({
      ...approvedFlowchart,
      review_form: {
        questions: [{ id: "q-new", prompt: "Nova exceção?", options: [] }],
        estimatedRobustness: 0.5,
      },
    } as never);

    const req = new NextRequest("http://localhost", {
      body: JSON.stringify({ message: "Incluir exceção X" }),
    });
    const res = await POST(req, {
      params: Promise.resolve({ id: processId }),
    });

    expect(res.status).toBe(200);
    expect(mockedPromote).not.toHaveBeenCalled();
    expect(mockedAudit).toHaveBeenCalledWith(
      processId,
      userId,
      "Revisão solicitada via chat IA"
    );

    const updateCall = mockedUpdateActive.mock.calls[0]?.[0];
    expect(updateCall).toBeDefined();
    expect(updateCall).not.toHaveProperty("status");
    expect(updateCall?.review_form?.questions).toHaveLength(1);
  });
});
