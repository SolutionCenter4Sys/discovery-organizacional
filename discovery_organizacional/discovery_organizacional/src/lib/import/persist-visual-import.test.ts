import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/flowchart-queries", () => ({
  appendFlowchartVersion: vi.fn(),
  getCurrentFlowchart: vi.fn(),
  insertDocument: vi.fn(),
}));

vi.mock("@/lib/db/flow-comments-queries", () => ({
  createFlowComment: vi.fn(),
}));

vi.mock("@/lib/db/queries", () => ({
  promoteProcessToMapped: vi.fn(),
}));

vi.mock("./consolidate-imported-flow", () => ({
  resolveImportedConsolidated: vi.fn(),
}));

import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  insertDocument,
} from "@/lib/db/flowchart-queries";
import { createFlowComment } from "@/lib/db/flow-comments-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import { resolveImportedConsolidated } from "./consolidate-imported-flow";
import { persistVisualImport } from "./persist-visual-import";

const mockedAppend = vi.mocked(appendFlowchartVersion);
const mockedGetCurrent = vi.mocked(getCurrentFlowchart);
const mockedPromote = vi.mocked(promoteProcessToMapped);
const mockedInsertDocument = vi.mocked(insertDocument);
const mockedCreateFlowComment = vi.mocked(createFlowComment);
const mockedResolveConsolidated = vi.mocked(resolveImportedConsolidated);

const generatedConsolidated = {
  description: "O processo inicia com validação dos dados fiscais.",
  systems: ["SAP"],
  actors: ["Analista Fiscal"],
  triggers: ["Pedido recebido"],
  sources: [{ kind: "document" as const, label: "Arquivo diagrama.png" }],
};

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

const baseInput = {
  processId: "proc-1",
  userId: "user-1",
  json: sampleJson,
  mermaid: "flowchart LR\n  n1[Início]",
  warnings: [] as string[],
  fileName: "diagrama.png",
  mimeType: "image/png",
  method: "vision" as const,
  layoutSource: "preserved" as const,
  bboxCoverage: 1,
};

describe("persistVisualImport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetCurrent.mockResolvedValue(null);
    mockedResolveConsolidated.mockResolvedValue(generatedConsolidated);
    mockedAppend.mockResolvedValue({
      id: "fc-1",
      version: 1,
      status: "approved",
      reactflow_json: sampleJson,
      mermaid_definition: baseInput.mermaid,
      source_type: "file",
    } as never);
    mockedPromote.mockResolvedValue({ id: "proc-1" } as never);
    mockedInsertDocument.mockResolvedValue(undefined);
    mockedCreateFlowComment.mockResolvedValue({ id: "comment-1" } as never);
  });

  it("chama appendFlowchartVersion com status approved e version_change_note automática", async () => {
    await persistVisualImport(baseInput);

    expect(mockedResolveConsolidated).toHaveBeenCalledWith(
      expect.objectContaining({
        current: undefined,
        json: sampleJson,
        mermaid: baseInput.mermaid,
        sourceLabel: "Arquivo diagrama.png",
        sourceKind: "file",
      })
    );

    expect(mockedAppend).toHaveBeenCalledWith(
      expect.objectContaining({
        process_id: "proc-1",
        status: "approved",
        approved: true,
        source_type: "file",
        version_change_note: "Importado de diagrama.png",
        consolidated_input: generatedConsolidated,
        systems: ["SAP"],
        reactflow_json: sampleJson,
        mermaid_definition: baseInput.mermaid,
        source_ref: expect.objectContaining({
          fileName: "diagrama.png",
          method: "vision",
          mimeType: "image/png",
          importedAt: expect.any(String),
          layoutSource: "preserved",
          bboxCoverage: 1,
        }),
      })
    );
  });

  it("preserva consolidated_input do fluxograma atual quando existir", async () => {
    const existingConsolidated = {
      description: "Processo legado",
      systems: ["SAP"],
      actors: ["Analista"],
      sources: [],
    };
    mockedGetCurrent.mockResolvedValue({
      consolidated_input: existingConsolidated,
      coherence: { coherent: true, missingAspects: [] },
      review_form: null,
      review_answers: null,
      systems: ["SAP"],
    } as never);
    mockedResolveConsolidated.mockResolvedValue(existingConsolidated);

    await persistVisualImport(baseInput);

    expect(mockedResolveConsolidated).toHaveBeenCalledWith(
      expect.objectContaining({ current: existingConsolidated })
    );

    expect(mockedAppend).toHaveBeenCalledWith(
      expect.objectContaining({
        consolidated_input: existingConsolidated,
        coherence: { coherent: true, missingAspects: [] },
      })
    );
  });

  it("chama promoteProcessToMapped uma vez após persistir", async () => {
    await persistVisualImport(baseInput);

    expect(mockedPromote).toHaveBeenCalledTimes(1);
    expect(mockedPromote).toHaveBeenCalledWith(
      "proc-1",
      "user-1",
      "Fluxograma importado"
    );
  });

  it("grava documento de auditoria visual-import", async () => {
    await persistVisualImport({
      ...baseInput,
      importMeta: { ai_run_id: "run-abc" },
    });

    expect(mockedInsertDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        process_id: "proc-1",
        file_name: "diagrama.png",
        extracted_text: expect.stringContaining('"kind":"visual-import"'),
      })
    );
  });

  it("persiste layoutSource hybrid e bboxCoverage no source_ref", async () => {
    await persistVisualImport({
      ...baseInput,
      layoutSource: "hybrid",
      bboxCoverage: 0.8,
    });

    expect(mockedAppend).toHaveBeenCalledWith(
      expect.objectContaining({
        source_ref: expect.objectContaining({
          layoutSource: "hybrid",
          bboxCoverage: 0.8,
        }),
      })
    );
  });

  it("retorna flowchart e warnings sem chamar runImport", async () => {
    const warnings = ["PDF multi-página"];
    const result = await persistVisualImport({ ...baseInput, warnings });

    expect(result.warnings).toEqual(warnings);
    expect(result.flowchart.status).toBe("approved");
  });

  it("sem annotations não chama createFlowComment", async () => {
    await persistVisualImport(baseInput);
    expect(mockedCreateFlowComment).not.toHaveBeenCalled();
  });

  it("2 annotations com attachToNodeId → createFlowComment 2x", async () => {
    await persistVisualImport({
      ...baseInput,
      annotations: [
        {
          text: "Citação institucional",
          kind: "contextual",
          attachToNodeId: "g-pi",
        },
        {
          text: "SLA 24h",
          kind: "contextual",
          attachToNodeId: "g-ql",
        },
      ],
    });

    expect(mockedCreateFlowComment).toHaveBeenCalledTimes(2);
    expect(mockedCreateFlowComment).toHaveBeenCalledWith(
      expect.objectContaining({
        flowchart_id: "fc-1",
        node_id: "g-pi",
        text: "Citação institucional",
        type: "nota",
        source: "ai-generated",
        author_id: null,
      })
    );
    expect(mockedCreateFlowComment).toHaveBeenCalledWith(
      expect.objectContaining({
        node_id: "g-ql",
        type: "nota",
        source: "ai-generated",
      })
    );
  });

  it("annotation sem attachToNodeId → warning e sem createFlowComment para ela", async () => {
    const result = await persistVisualImport({
      ...baseInput,
      annotations: [
        { text: "Texto órfão", kind: "contextual" },
        {
          text: "Com nó",
          kind: "contextual",
          attachToNodeId: "n1",
        },
      ],
    });

    expect(mockedCreateFlowComment).toHaveBeenCalledTimes(1);
    expect(result.warnings).toContainEqual("Anotação sem nó pai: Texto órfão");
  });
});
