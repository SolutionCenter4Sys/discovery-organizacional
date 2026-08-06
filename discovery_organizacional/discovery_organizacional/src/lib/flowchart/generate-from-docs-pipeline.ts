import { runInputValidator } from "@/lib/agents/input-validator";
import { runCoherenceValidator } from "@/lib/agents/coherence-validator";
import { runExceptionReviewer } from "@/lib/agents/exception-reviewer";
import { runMermaidGenerator } from "@/lib/agents/mermaid-generator";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  getProcessDocuments,
  updateActiveFlowchart,
  type DocumentExtract,
} from "@/lib/db/flowchart-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import type { ConsolidatedInput, ProcessFlowchart, ReviewAnswer } from "@/types";
import type { RawInputBundle } from "@/lib/agents/types";
import {
  processModelToConsolidatedInput,
  runTranscriptFlowPipeline,
  shouldUseTranscriptFlowEngine,
} from "@/lib/flowchart/transcript-flow/run-transcript-flow-pipeline";

export class OverwriteConfirmationRequired extends Error {
  constructor() {
    super(
      "O canvas já possui conteúdo. Confirme para substituir com o fluxograma gerado a partir dos documentos."
    );
    this.name = "OverwriteConfirmationRequired";
  }
}

export function canvasNeedsOverwriteConfirmation(
  flowchart: ProcessFlowchart | null
): boolean {
  return (flowchart?.reactflow_json?.nodes.length ?? 0) > 0;
}

export function buildDocsOnlyRawInput(
  docs: DocumentExtract[]
): RawInputBundle {
  return {
    documentTexts: docs.map((d) => ({
      fileName: d.file_name,
      extractedText: d.extracted_text,
    })),
    freeformInputs: [],
  };
}

export interface PreviewFromDocsResult {
  consolidated_input: ConsolidatedInput;
  documentCount: number;
  documentTexts: DocumentExtract[];
}

/** Agent 1 — consolida textos; transcrições usam motor transcript-flow. */
export async function previewFlowchartFromDocs(
  processId: string
): Promise<PreviewFromDocsResult> {
  const docs = await getProcessDocuments(processId);
  if (docs.length === 0) {
    throw new Error(
      "Nenhum documento com texto extraído. Envie e analise documentos na biblioteca primeiro."
    );
  }

  if (shouldUseTranscriptFlowEngine(docs)) {
    const flow = await runTranscriptFlowPipeline({
      documents: docs.map((d) => ({
        fileName: d.file_name,
        extractedText: d.extracted_text,
      })),
    });
    const consolidated = processModelToConsolidatedInput(flow.processModel);
    return {
      consolidated_input: consolidated,
      documentCount: docs.length,
      documentTexts: docs,
    };
  }

  const consolidated = await runInputValidator(buildDocsOnlyRawInput(docs));
  return {
    consolidated_input: consolidated,
    documentCount: docs.length,
    documentTexts: docs,
  };
}

export interface GenerateFromDocsOptions {
  processId: string;
  consolidatedInput: ConsolidatedInput;
  documentCount: number;
  documentTexts: DocumentExtract[];
  confirmOverwrite?: boolean;
  userId: string;
}

function skippedReviewAnswers(questionIds: string[]): ReviewAnswer[] {
  return questionIds.map((questionId) => ({
    questionId,
    skipped: true,
  }));
}

function shouldAppendVersion(existing: ProcessFlowchart | null): boolean {
  if (!existing) return true;
  return (
    existing.status === "approved" ||
    existing.status === "reviewing"
  );
}

/**
 * Agents 2–5 (coherence → exception review → mermaid) a partir de
 * `ConsolidatedInput` já revisado pelo usuário.
 */
export async function generateFlowchartFromDocs(
  opts: GenerateFromDocsOptions
): Promise<ProcessFlowchart> {
  const existing = await getCurrentFlowchart(opts.processId);

  if (
    canvasNeedsOverwriteConfirmation(existing) &&
    !opts.confirmOverwrite
  ) {
    throw new OverwriteConfirmationRequired();
  }

  const coherence = shouldUseTranscriptFlowEngine(opts.documentTexts)
    ? {
        coherent: true,
        missingAspects: [],
        confidence: 0.9,
        rationale:
          "Input estruturado via motor de transcrição (ProcessModel) — validação de coerência simplificada.",
      }
    : await runCoherenceValidator(
        opts.consolidatedInput,
        opts.documentTexts
      );

  const hasBlockingConflicts =
    (coherence.documentConflicts?.length ?? 0) > 0;
  const nextStatus =
    coherence.coherent && !hasBlockingConflicts
      ? ("coherent" as const)
      : ("insufficient" as const);

  if (nextStatus === "insufficient") {
    const payload = {
      process_id: opts.processId,
      status: nextStatus,
      consolidated_input: opts.consolidatedInput,
      coherence,
      review_form: null,
      review_answers: null,
      mermaid_definition: existing?.mermaid_definition ?? null,
      reactflow_json: existing?.reactflow_json ?? null,
      systems: opts.consolidatedInput.systems,
      source_type: existing?.source_type,
    };
    const insufficientResult = shouldAppendVersion(existing)
      ? await appendFlowchartVersion(payload)
      : await updateActiveFlowchart(payload);
    if (!insufficientResult) {
      throw new Error("Não foi possível persistir o fluxograma (status insuficiente)");
    }
    return insufficientResult;
  }

  const reviewForm = shouldUseTranscriptFlowEngine(opts.documentTexts)
    ? { questions: [], estimatedRobustness: 0.85 }
    : await runExceptionReviewer(opts.consolidatedInput);
  const answers = skippedReviewAnswers(
    reviewForm.questions.map((q) => q.id)
  );

  let generated: Awaited<ReturnType<typeof runMermaidGenerator>>;

  if (shouldUseTranscriptFlowEngine(opts.documentTexts)) {
    const flow = await runTranscriptFlowPipeline({
      documents: opts.documentTexts.map((d) => ({
        fileName: d.file_name,
        extractedText: d.extracted_text,
      })),
    });
    generated = {
      mermaid_definition: flow.mermaid_definition,
      systems: flow.systems,
      reactflow_json: flow.reactflow_json,
      ai_run_id: flow.ai_run_id,
      ai_model: flow.ai_model,
    };
    if (flow.goldenPass === false) {
      console.warn(
        "[generate-from-docs] transcript-flow golden eval:",
        flow.goldenFailures
      );
    }
  } else {
    generated = await runMermaidGenerator({
      consolidatedInput: opts.consolidatedInput,
      reviewForm,
      reviewAnswers: { answers, additionalInfo: "" },
    });
  }

  const sourceRef = {
    fromDocuments: true,
    documentCount: opts.documentCount,
    fileNames: opts.documentTexts.map((d) => d.file_name),
  };

  const approvedPayload = {
    process_id: opts.processId,
    status: "approved" as const,
    consolidated_input: opts.consolidatedInput,
    coherence,
    review_form: reviewForm,
    review_answers: { answers, additionalInfo: "" },
    mermaid_definition: generated.mermaid_definition,
    systems: generated.systems,
    approved: true,
    reactflow_json: generated.reactflow_json,
    source_type: "ai" as const,
    source_ref: sourceRef,
  };

  const result = shouldAppendVersion(existing)
    ? await appendFlowchartVersion(approvedPayload)
    : await updateActiveFlowchart(approvedPayload);

  if (!result) {
    throw new Error("Não foi possível persistir o fluxograma gerado");
  }

  await promoteProcessToMapped(
    opts.processId,
    opts.userId,
    "Fluxograma gerado a partir de documentos"
  );

  return result;
}
