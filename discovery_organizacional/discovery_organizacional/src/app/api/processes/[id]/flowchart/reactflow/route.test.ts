import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => {
  class MockNextRequest {
    url: string;
    private bodyText: string;

    constructor(url: string, init?: { body?: string }) {
      this.url = url;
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
  appendFlowchartVersion: vi.fn(),
  StaleGenerationError: class StaleGenerationError extends Error {
    currentGeneration: number;
    currentFlowchart: {
      edit_generation: number;
      reactflow_json: unknown;
    };

    constructor(currentFlowchart: {
      edit_generation: number;
      reactflow_json: unknown;
    }) {
      super("Stale generation");
      this.name = "StaleGenerationError";
      this.currentGeneration = currentFlowchart.edit_generation;
      this.currentFlowchart = currentFlowchart;
    }
  },
}));

vi.mock("@/lib/db/queries", () => ({
  promoteProcessToMapped: vi.fn(),
}));

import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/db/require-auth";
import {
  getCurrentFlowchart,
  StaleGenerationError,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { PUT } from "./route";
import type { ReactFlowJson } from "@/types";

const mockedRequireAuth = vi.mocked(requireAuth);
const mockedGetCurrent = vi.mocked(getCurrentFlowchart);
const mockedUpdate = vi.mocked(updateActiveFlowchart);

const processId = "proc-reactflow-1";

const minimalJson: ReactFlowJson = {
  version: 1,
  nodes: [
    {
      id: "n1",
      type: "action",
      position: { x: 0, y: 0 },
      data: { label: "Validar", source: "human" },
    },
  ],
  edges: [],
};

const activeFlowchart = {
  process_id: processId,
  version: 1,
  status: "approved" as const,
  edit_generation: 2,
  systems: ["SAP"],
  reactflow_json: minimalJson,
  mermaid_definition: "flowchart LR\n  n1[Validar]",
};

describe("PUT /api/processes/[id]/flowchart/reactflow (edit_generation)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedRequireAuth.mockResolvedValue({
      userId: "user-1",
      email: "a@test.com",
      role: "analista",
    });
    mockedGetCurrent.mockResolvedValue(activeFlowchart as never);
  });

  it("retorna 200 com edit_generation incrementada quando generation confere", async () => {
    mockedUpdate.mockResolvedValue({
      ...activeFlowchart,
      edit_generation: 3,
      reactflow_json: minimalJson,
    } as never);

    const req = new NextRequest("http://localhost/api/processes/x/flowchart/reactflow", {
      body: JSON.stringify({
        reactflow_json: minimalJson,
        expected_generation: 2,
      }),
    });

    const res = await PUT(req, {
      params: Promise.resolve({ id: processId }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.edit_generation).toBe(3);
    expect(mockedUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        process_id: processId,
        expected_generation: 2,
      })
    );
  });

  it("retorna 409 quando expected_generation está stale", async () => {
    mockedUpdate.mockRejectedValue(
      new StaleGenerationError({
        edit_generation: 5,
        reactflow_json: minimalJson,
      })
    );

    const req = new NextRequest("http://localhost/api/processes/x/flowchart/reactflow", {
      body: JSON.stringify({
        reactflow_json: minimalJson,
        expected_generation: 2,
      }),
    });

    const res = await PUT(req, {
      params: Promise.resolve({ id: processId }),
    });

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toBe("Conflito de versão");
    expect(body.current_generation).toBe(5);
    expect(body.reactflow_json).toEqual(minimalJson);
  });
});
