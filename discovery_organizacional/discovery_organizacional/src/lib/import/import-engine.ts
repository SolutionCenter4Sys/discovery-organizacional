/**
 * Motor de importação unificado — detect → extract → validate → normalize (FID-03, VAL-03).
 *
 * Caminho visual: extractors Fase 2/3 → validateTopology → graphToReactFlow → reactFlowToMermaid.
 * Caminho semântico: texto extraído para pipeline Agents 1–5 (inalterado no engine).
 * Proibido importar Agents 1–5 / mermaid-generator no caminho visual.
 */
import { newAiRun, DEFAULT_AI_MODEL } from "@/lib/agents/ai-run";
import { mermaidToReactFlow } from "@/lib/flowchart/mermaid-to-reactflow";
import { reactFlowToMermaid } from "@/lib/flowchart/reactflow-to-mermaid";
import { validateTopology } from "@/lib/import/fidelity/validate-topology";
import { detectImportFormat } from "./detect-format";
import { extractGraphFromImage } from "./extractors/image-vision";
import { extractGraphFromPdf } from "./extractors/pdf-hybrid";
import { extractSvgGraph } from "./extractors/svg-hybrid";
import { graphToReactFlow } from "./normalize/graph-to-reactflow";
import { toProgressEvent } from "./import-progress";
import type {
  ImportEngineInput,
  ImportEngineResult,
  ImportGraph,
  VisualImportEngineSuccess,
} from "./types";

type ExtractResult = { ok: boolean; graph?: ImportGraph; error?: string };

function resolveAiRun(aiRunId?: string) {
  if (aiRunId) {
    return { ai_run_id: aiRunId, ai_model: DEFAULT_AI_MODEL };
  }
  return newAiRun("file-import");
}

async function extractVisualGraph(
  visualKind: NonNullable<ReturnType<typeof detectImportFormat>["visualKind"]>,
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<ExtractResult> {
  switch (visualKind) {
    case "pdf":
      return extractGraphFromPdf(buffer, fileName);
    case "raster":
      return extractGraphFromImage(buffer, mimeType, fileName);
    case "svg":
      return extractSvgGraph(buffer, fileName);
    case "mermaid-text":
      return { ok: true };
    default:
      return {
        ok: false,
        error: "Formato visual não suportado.",
      };
  }
}

function buildVisualSuccess(
  input: ImportEngineInput,
  run: { ai_run_id: string; ai_model: string },
  json: VisualImportEngineSuccess["json"],
  warnings: string[],
  importGraph: ImportGraph | undefined,
  method: NonNullable<ImportGraph["method"]>,
  layoutSource: VisualImportEngineSuccess["importMeta"]["layoutSource"],
  bboxCoverage: number
): VisualImportEngineSuccess {
  const visionUsage = importGraph?.visionUsage;
  const mergedWarnings = [...warnings];
  if (visionUsage && !mergedWarnings.some((w) => w.includes("Visão OpenAI"))) {
    mergedWarnings.push(
      `Visão OpenAI (${visionUsage.model}): ${visionUsage.total_tokens} tokens, ~US$${visionUsage.estimated_cost_usd.toFixed(4)} (${visionUsage.call_count ?? 1} chamada(s)).`
    );
  }

  return {
    ok: true,
    pipeline: "visual",
    json,
    mermaid: reactFlowToMermaid(json),
    warnings: mergedWarnings,
    importGraph,
    importMeta: {
      method,
      fileName: input.fileName,
      mimeType: input.mimeType,
      ai_run_id: run.ai_run_id,
      layoutSource,
      bboxCoverage,
      visionUsage,
    },
  };
}

export async function runImport(input: ImportEngineInput): Promise<ImportEngineResult> {
  const { buffer, mimeType, fileName, aiRunId, onProgress } = input;

  const report = (stage: Parameters<typeof toProgressEvent>[0]) => {
    onProgress?.(toProgressEvent(stage));
  };

  report("upload");

  if (!buffer || buffer.length === 0) {
    return {
      ok: false,
      code: "EXTRACTION_FAILED",
      error: "Arquivo vazio.",
      details: [],
    };
  }

  const detected = detectImportFormat(buffer, mimeType, fileName);
  report("detect");

  if (detected.pipeline === "semantic") {
    const text = buffer.toString("utf8").trim();
    return {
      ok: true,
      pipeline: "semantic",
      extractedText: text,
    };
  }

  const visualKind = detected.visualKind;
  if (!visualKind) {
    return {
      ok: false,
      code: "UNSUPPORTED_FORMAT",
      error: "Formato de arquivo não suportado para importação visual.",
      details: [],
    };
  }

  const run = resolveAiRun(aiRunId);

  if (visualKind === "mermaid-text") {
    const text = buffer.toString("utf8");
    report("extract");
    try {
      const { json, warnings } = mermaidToReactFlow(text, {
        aiRunId: run.ai_run_id,
        aiModel: run.ai_model,
        defaultSource: "ai-generated",
      });
      report("validate");
      report("normalize");
      report("complete");
      return buildVisualSuccess(
        input,
        run,
        json,
        warnings,
        undefined,
        "mock",
        "dagre",
        0
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Falha ao converter Mermaid para fluxograma.";
      return {
        ok: false,
        code: "EXTRACTION_FAILED",
        error: message,
        details: [],
      };
    }
  }

  report("extract");
  const extracted = await extractVisualGraph(visualKind, buffer, mimeType, fileName);
  if (!extracted.ok || !extracted.graph) {
    return {
      ok: false,
      code: "EXTRACTION_FAILED",
      error: extracted.error ?? "Falha na extração do fluxograma.",
      details: [],
    };
  }

  const graph = extracted.graph;
  report("validate");
  const topology = validateTopology(graph);

  report("normalize");
  const {
    json,
    warnings: normalizeWarnings,
    layoutSource,
    bboxCoverage,
  } = graphToReactFlow(graph, {
    aiRunId: run.ai_run_id,
    aiModel: run.ai_model,
  });

  const warnings = [
    ...(graph.warnings ?? []),
    ...topology.warnings.map((w) => w.message),
    ...normalizeWarnings,
  ];

  report("complete");
  return buildVisualSuccess(
    input,
    run,
    json,
    warnings,
    graph,
    graph.method ?? "vision",
    layoutSource,
    bboxCoverage
  );
}
