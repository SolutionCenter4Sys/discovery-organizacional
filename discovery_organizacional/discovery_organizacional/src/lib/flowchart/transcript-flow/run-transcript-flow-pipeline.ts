import { lintBpmConventions, sanitizeMermaid, validateMermaidLR } from "@/lib/mermaid-bpm";
import { mermaidToReactFlow } from "@/lib/flowchart/mermaid-to-reactflow";
import { newAiRun, DEFAULT_AI_MODEL } from "@/lib/agents/ai-run";
import type { MermaidGeneratorOutput } from "@/lib/agents/types";
import type { ConsolidatedInput } from "@/types";
import { enforceBpmnProcessModel, validateProcessModelStructure } from "./bpmn-enforcer";
import { evaluateAgainstGolden } from "./eval-metrics";
import golden from "./__fixtures__/nps-vtt-golden.json";
import { isMeetingTranscriptText } from "./detect-meeting-transcript";
import { extractProcessModelLongMeeting } from "./long-meeting-pipeline";
import { processModelToMermaid } from "./process-model-to-mermaid";

export interface TranscriptFlowInput {
  documents: Array<{ fileName: string; extractedText: string }>;
}

export interface TranscriptFlowResult extends MermaidGeneratorOutput {
  processModel: import("./types").ProcessModel;
  engine: "transcript-flow";
  goldenPass?: boolean;
  goldenFailures?: string[];
}

export function shouldUseTranscriptFlowEngine(
  documents: Array<{ file_name?: string; fileName?: string; extracted_text?: string; extractedText?: string }>
): boolean {
  const disabled = process.env.TRANSCRIPT_FLOW_ENGINE?.trim().toLowerCase() === "0";
  if (disabled) return false;

  return documents.some((d) => {
    const text = d.extracted_text ?? d.extractedText ?? "";
    const name = d.file_name ?? d.fileName;
    return isMeetingTranscriptText(text, name);
  });
}

function docsAdapter(
  documents: TranscriptFlowInput["documents"]
): Array<{ fileName: string; extractedText: string }> {
  return documents.map((d) => ({
    fileName: d.fileName,
    extractedText: d.extractedText,
  }));
}

/** Pipeline completo: transcrição → ProcessModel → Mermaid → ReactFlow. */
export async function runTranscriptFlowPipeline(
  input: TranscriptFlowInput
): Promise<TranscriptFlowResult> {
  const docs = docsAdapter(input.documents);
  const transcriptDoc =
    docs.find((d) => isMeetingTranscriptText(d.extractedText, d.fileName)) ??
    docs[0];

  if (!transcriptDoc?.extractedText?.trim()) {
    throw new Error("Nenhum texto de transcrição disponível");
  }

  const extracted = await extractProcessModelLongMeeting(
    transcriptDoc.extractedText,
    transcriptDoc.fileName
  );

  const processModel = enforceBpmnProcessModel(extracted.model);
  const structuralErrors = validateProcessModelStructure(processModel);
  if (structuralErrors.length > 0) {
    console.warn("[transcript-flow] avisos estruturais:", structuralErrors);
  }

  const mermaid = sanitizeMermaid(processModelToMermaid(processModel));
  const validation = validateMermaidLR(mermaid);
  if (!validation.ok) {
    throw new Error(`Mermaid inválido: ${validation.error}`);
  }

  const lint = lintBpmConventions(mermaid);
  if (lint.errors.length > 0) {
    console.warn("[transcript-flow] lint BPM:", lint.errors);
  }

  const goldenEval = evaluateAgainstGolden(mermaid, golden);

  const run = newAiRun(extracted.llmModel || DEFAULT_AI_MODEL);
  let reactflow_json = null;
  try {
    const conv = mermaidToReactFlow(mermaid, {
      defaultSource: "ai-generated",
      aiRunId: run.ai_run_id,
      aiModel: run.ai_model,
    });
    reactflow_json = conv.json;
  } catch (err) {
    console.warn("[transcript-flow] reactflow conversion:", err);
  }

  const systems = [
    ...new Set(
      processModel.elements
        .filter((e) => e.kind === "system_task")
        .map((e) => e.system ?? e.label)
        .filter(Boolean)
    ),
  ];

  return {
    mermaid_definition: mermaid,
    systems,
    reactflow_json,
    ai_run_id: run.ai_run_id,
    ai_model: extracted.llmModel || run.ai_model,
    processModel,
    engine: "transcript-flow",
    goldenPass: goldenEval.pass,
    goldenFailures: goldenEval.failures,
  };
}

/** Converte ProcessModel em ConsolidatedInput para compatibilidade com Agent 2+. */
export function processModelToConsolidatedInput(
  model: import("./types").ProcessModel
): ConsolidatedInput {
  const activities = model.elements
    .filter((e) => e.kind === "activity")
    .map((e) => e.label);
  const gateways = model.elements
    .filter((e) => e.kind === "gateway_exclusive")
    .map((e) => `${e.label} → ramificações`);
  const systems = model.elements
    .filter((e) => e.kind === "system_task")
    .map((e) => e.system ?? e.label);
  const actors = [
    ...new Set(
      model.elements.map((e) => e.actor).filter(Boolean) as string[]
    ),
  ];

  const description = [
    model.meta.processName
      ? `Processo: ${model.meta.processName}`
      : "",
    model.meta.processExperts.length
      ? `Expert(s): ${model.meta.processExperts.join(", ")}`
      : "",
    `Gatilho/evento inicial: ${
      model.elements.find((e) => e.kind === "start_event")?.label ?? "(não identificado)"
    }`,
    "",
    "Etapas (ordem):",
    ...activities.map((a, i) => `${i + 1}. ${a}`),
    "",
    "Decisões:",
    ...gateways.map((g) => `- ${g}`),
    "",
    `Critério de fim: ${
      model.elements.find((e) => e.kind === "end_event")?.label ?? "(não identificado)"
    }`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    description,
    systems: [...new Set(systems)],
    actors,
    triggers: model.elements
      .filter((e) => e.kind === "start_event")
      .map((e) => e.label),
    sources: model.meta.sourceFile
      ? [{ kind: "document", label: model.meta.sourceFile }]
      : [],
  };
}
