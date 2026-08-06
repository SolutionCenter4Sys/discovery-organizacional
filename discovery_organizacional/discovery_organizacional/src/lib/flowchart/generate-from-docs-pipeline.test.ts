import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/agents/input-validator", () => ({
  runInputValidator: vi.fn(),
}));
vi.mock("@/lib/agents/coherence-validator", () => ({
  runCoherenceValidator: vi.fn(),
}));
vi.mock("@/lib/agents/exception-reviewer", () => ({
  runExceptionReviewer: vi.fn(),
}));
vi.mock("@/lib/agents/mermaid-generator", () => ({
  runMermaidGenerator: vi.fn(),
}));
vi.mock("@/lib/db/flowchart-queries", () => ({
  getProcessDocuments: vi.fn(),
  getCurrentFlowchart: vi.fn(),
  appendFlowchartVersion: vi.fn(),
  updateActiveFlowchart: vi.fn(),
}));
vi.mock("@/lib/flowchart/transcript-flow/run-transcript-flow-pipeline", () => ({
  shouldUseTranscriptFlowEngine: vi.fn().mockReturnValue(false),
  runTranscriptFlowPipeline: vi.fn(),
  processModelToConsolidatedInput: vi.fn(),
}));
vi.mock("@/lib/db/queries", () => ({
  promoteProcessToMapped: vi.fn(),
}));

import { runInputValidator } from "@/lib/agents/input-validator";
import { runCoherenceValidator } from "@/lib/agents/coherence-validator";
import { runExceptionReviewer } from "@/lib/agents/exception-reviewer";
import { runMermaidGenerator } from "@/lib/agents/mermaid-generator";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  getProcessDocuments,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import {
  canvasNeedsOverwriteConfirmation,
  generateFlowchartFromDocs,
  OverwriteConfirmationRequired,
  previewFlowchartFromDocs,
} from "./generate-from-docs-pipeline";

const mockedDocs = vi.mocked(getProcessDocuments);
const mockedGetCurrent = vi.mocked(getCurrentFlowchart);
const mockedInputValidator = vi.mocked(runInputValidator);
const mockedCoherence = vi.mocked(runCoherenceValidator);
const mockedReviewer = vi.mocked(runExceptionReviewer);
const mockedMermaid = vi.mocked(runMermaidGenerator);
const mockedAppend = vi.mocked(appendFlowchartVersion);
const mockedUpdate = vi.mocked(updateActiveFlowchart);
const mockedPromote = vi.mocked(promoteProcessToMapped);

const docs = [
  { file_name: "a.pdf", extracted_text: "Processo A" },
  { file_name: "b.docx", extracted_text: "Processo B" },
];

const consolidated = {
  description: "Fluxo consolidado",
  systems: ["SAP"],
  actors: ["Analista"],
  triggers: ["Pedido"],
  sources: [{ kind: "document" as const, label: "a.pdf" }],
};

describe("previewFlowchartFromDocs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lança quando não há documentos com texto", async () => {
    mockedDocs.mockResolvedValue([]);
    await expect(previewFlowchartFromDocs("p1")).rejects.toThrow(
      /Nenhum documento/
    );
  });

  it("retorna consolidated_input do Agent 1", async () => {
    mockedDocs.mockResolvedValue(docs);
    mockedInputValidator.mockResolvedValue(consolidated);
    const result = await previewFlowchartFromDocs("p1");
    expect(result.documentCount).toBe(2);
    expect(result.consolidated_input.description).toBe("Fluxo consolidado");
    expect(mockedInputValidator).toHaveBeenCalledWith({
      documentTexts: [
        { fileName: "a.pdf", extractedText: "Processo A" },
        { fileName: "b.docx", extractedText: "Processo B" },
      ],
      freeformInputs: [],
    });
  });
});

describe("canvasNeedsOverwriteConfirmation", () => {
  it("false para canvas vazio", () => {
    expect(canvasNeedsOverwriteConfirmation(null)).toBe(false);
    expect(
      canvasNeedsOverwriteConfirmation({
        reactflow_json: { version: 1, nodes: [], edges: [] },
      } as never)
    ).toBe(false);
  });

  it("true quando há nós no canvas", () => {
    expect(
      canvasNeedsOverwriteConfirmation({
        reactflow_json: {
          version: 1,
          nodes: [{ id: "n1", type: "action", position: { x: 0, y: 0 }, data: { label: "X" } }],
          edges: [],
        },
      } as never)
    ).toBe(true);
  });
});

describe("generateFlowchartFromDocs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedDocs.mockResolvedValue(docs);
    mockedGetCurrent.mockResolvedValue(null);
    mockedCoherence.mockResolvedValue({
      coherent: true,
      missingAspects: [],
      confidence: 0.9,
      rationale: "ok",
    });
    mockedReviewer.mockResolvedValue({
      questions: [{ id: "q1", category: "exception", prompt: "P?", rationale: "R", options: [{ id: "o1", label: "A" }, { id: "o2", label: "B" }], allowSkip: true, allowCustom: true }],
      estimatedRobustness: 0.7,
    });
    mockedMermaid.mockResolvedValue({
      mermaid_definition: "flowchart LR\n  A-->B",
      systems: ["SAP"],
      reactflow_json: { version: 1, nodes: [], edges: [] },
      ai_run_id: "run-1",
      ai_model: "gpt-4o",
    });
    mockedAppend.mockResolvedValue({ id: "fc1", version: 2 } as never);
  });

  it("exige confirmação quando canvas tem conteúdo", async () => {
    mockedGetCurrent.mockResolvedValue({
      status: "approved",
      reactflow_json: {
        version: 1,
        nodes: [{ id: "n1" }],
        edges: [],
      },
    } as never);

    await expect(
      generateFlowchartFromDocs({
        processId: "p1",
        consolidatedInput: consolidated,
        documentCount: 2,
        documentTexts: docs,
        userId: "u1",
      })
    ).rejects.toBeInstanceOf(OverwriteConfirmationRequired);
  });

  it("executa pipeline completo e promove processo", async () => {
    const result = await generateFlowchartFromDocs({
      processId: "p1",
      consolidatedInput: consolidated,
      documentCount: 2,
      documentTexts: docs,
      confirmOverwrite: true,
      userId: "u1",
    });

    expect(mockedCoherence).toHaveBeenCalledWith(consolidated, docs);
    expect(mockedReviewer).toHaveBeenCalledWith(consolidated);
    expect(mockedMermaid).toHaveBeenCalled();
    expect(mockedPromote).toHaveBeenCalledWith(
      "p1",
      "u1",
      "Fluxograma gerado a partir de documentos"
    );
    expect(result.version).toBe(2);
  });

  it("persiste insufficient quando há conflitos documentais", async () => {
    mockedCoherence.mockResolvedValue({
      coherent: true,
      missingAspects: [],
      confidence: 0.8,
      rationale: "conflito",
      documentConflicts: [
        {
          aspect: "Responsável",
          fileNames: ["a.pdf", "b.docx"],
          summary: "Divergem",
          questionToUser: "Quem aprova?",
        },
      ],
    });
    mockedAppend.mockResolvedValue({ status: "insufficient" } as never);

    const result = await generateFlowchartFromDocs({
      processId: "p1",
      consolidatedInput: consolidated,
      documentCount: 2,
      documentTexts: docs,
      userId: "u1",
    });

    expect(mockedReviewer).not.toHaveBeenCalled();
    expect(mockedAppend).toHaveBeenCalled();
    expect(result.status).toBe("insufficient");
  });
});
