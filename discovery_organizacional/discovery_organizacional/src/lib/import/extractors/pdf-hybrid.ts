/**
 * Extrator híbrido de PDF.
 *
 * Caminho primário (com OPENAI_API_KEY): FUSÃO — visão lê o raster HD e devolve a
 * topologia (nós, tipos BPMN, setas, swimlanes); os spans nativos do PDF (PyMuPDF)
 * corrigem a grafia exata de cada rótulo. É a arquitetura que trata conteúdo e
 * estrutura como problemas separados, cada um pela técnica mais confiável.
 *
 * Fallback offline (sem OpenAI): texto posicionado PyMuPDF → parser vetorial Skia.
 */
import type { ImportGraph } from "../types";
import type { VisionExtractResult } from "./image-vision";
import { computePdfVectorConfidence, shouldFallbackPdfVision } from "./pdf-confidence";
import { extractGraphFromPdfFusion } from "./pdf-fusion";
import {
  countLinesNearNodes,
  filterFlowTexts,
  loadPdfPageContext,
} from "./pdf-page-context";
import {
  extractPdfSpansWithPyMuPDF,
  isPyMuPdfAvailable,
} from "./pdf-pymupdf-spans";
import { buildImportGraphFromPdfSpans } from "./pdf-text-graph";
import { extractPdfVectorGraph } from "./pdf-vector";

const MAX_BUFFER_BYTES = 20 * 1024 * 1024;

export const PDF_FUSION_FALLBACK_WARNING =
  "Fusão visão×texto indisponível — usando parser de texto/vetor (offline).";

function hasOpenAi(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

/** Caminho offline: texto posicionado PyMuPDF → parser vetorial Skia. */
async function extractOffline(
  buffer: Buffer
): Promise<VisionExtractResult> {
  const ctx = await loadPdfPageContext(buffer).catch(() => null);
  const flowTextCount = ctx ? filterFlowTexts(ctx.texts).length : 0;

  const pymupdf = await extractPdfSpansWithPyMuPDF(buffer);
  if (isPyMuPdfAvailable(pymupdf) && ctx) {
    const textGraph = buildImportGraphFromPdfSpans(pymupdf!, ctx);
    const nearLines = countLinesNearNodes(ctx.lines, textGraph.nodes, ctx.viewport);
    const conf = computePdfVectorConfidence(
      textGraph,
      Math.max(nearLines, textGraph.edges.length),
      flowTextCount
    );
    if (!shouldFallbackPdfVision(conf) && textGraph.nodes.length >= 4) {
      return { ok: true, graph: textGraph };
    }
  }

  const vector = await extractPdfVectorGraph(buffer);
  if (vector.ok && vector.graph && vector.context) {
    const vectorFlowTextCount = filterFlowTexts(vector.context.texts).length;
    const nearLines = countLinesNearNodes(
      vector.context.lines,
      vector.graph.nodes,
      vector.context.viewport
    );
    const conf = computePdfVectorConfidence(
      vector.graph,
      Math.max(nearLines, vector.graph.edges.length),
      vectorFlowTextCount
    );
    if (!shouldFallbackPdfVision(conf)) {
      return { ok: true, graph: vector.graph };
    }
  }

  if (isPyMuPdfAvailable(pymupdf) && ctx) {
    const partial = buildImportGraphFromPdfSpans(pymupdf!, ctx);
    if (partial.nodes.length > 0) {
      return {
        ok: true,
        graph: {
          ...partial,
          warnings: [
            ...(partial.warnings ?? []),
            "Resultado parcial: apenas texto posicionado (sem visão).",
          ],
        },
      };
    }
  }

  if (vector.ok && vector.graph) {
    return {
      ok: true,
      graph: {
        ...vector.graph,
        warnings: [
          ...(vector.graph.warnings ?? []),
          "Resultado parcial do parser vetorial.",
        ],
      },
    };
  }

  return { ok: false, error: "Não foi possível extrair o fluxograma do PDF." };
}

export async function extractGraphFromPdf(
  buffer: Buffer,
  fileName?: string
): Promise<VisionExtractResult> {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Buffer de PDF vazio." };
  }

  if (buffer.length > MAX_BUFFER_BYTES) {
    return {
      ok: false,
      error: "PDF excede o limite de 20 MB — reduza o arquivo antes de importar.",
    };
  }

  if (hasOpenAi()) {
    const fusion = await extractGraphFromPdfFusion(buffer, fileName);
    if (fusion.ok && fusion.graph && fusion.graph.nodes.length > 0) {
      return fusion;
    }
    const offline = await extractOffline(buffer);
    if (offline.ok && offline.graph) {
      offline.graph.warnings = [
        ...(offline.graph.warnings ?? []),
        PDF_FUSION_FALLBACK_WARNING,
      ];
      return offline;
    }
    return fusion.ok ? fusion : offline;
  }

  return extractOffline(buffer);
}
