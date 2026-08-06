/**
 * Orquestrador da síntese cruzada PDF (IO) para diagramas densos:
 *   página inteira HD (PyMuPDF) → visão → limpeza contextual →
 *   correção opcional de truncamento por spans → segregação de anotações.
 *
 * A visão é a fonte de verdade para topologia e rótulos; spans nativos só
 * estendem títulos truncados — nunca substituem por texto semanticamente distinto.
 */
import type { ImportGraph } from "../types";
import type { VisionExtractResult } from "./image-vision";
import {
  dropSpuriousNodes,
  fuseLabelsByBbox,
  fuseLabelsByText,
  mergeStripGraphs,
  stripContextualFlowNodes,
} from "./pdf-fusion-merge";
import { segregateContextualTexts } from "./pdf-fusion-segregate";
import { llmOutputToImportGraph } from "./post-process";
import {
  extractPdfSpansWithPyMuPDF,
  isPyMuPdfAvailable,
} from "./pdf-pymupdf-spans";
import { rasterizePdfFirstPage } from "./pdf-raster";
import {
  isFullPageAvailable,
  isStripsAvailable,
  renderPdfFullPage,
  renderPdfStrips,
} from "./pdf-strips";
import {
  callVisionGraphAgentOnce,
  LengthFinishReasonError,
} from "./vision-agent";
import { mergeVisionUsages, type VisionTokenUsage } from "./vision-model";

const MAX_BUFFER_BYTES = 20 * 1024 * 1024;
const PAGE_SCALE = 4;
const STRIP_SCALE = 4;
const STRIP_COUNT = 4;
const STRIP_OVERLAP = 0.14;

function isLengthLimitError(err: unknown): boolean {
  if (typeof LengthFinishReasonError === "function" && err instanceof LengthFinishReasonError) {
    return true;
  }
  return err instanceof Error && err.name === "LengthFinishReasonError";
}

async function loadFullPagePng(buffer: Buffer): Promise<Buffer> {
  const pymupdf = await renderPdfFullPage(buffer, PAGE_SCALE);
  if (isFullPageAvailable(pymupdf)) {
    return Buffer.from(pymupdf.b64, "base64");
  }
  const { png } = await rasterizePdfFirstPage(buffer, PAGE_SCALE);
  return png;
}

async function extractViaStrips(
  buffer: Buffer,
  fileName: string | undefined,
  stripsResult: NonNullable<Awaited<ReturnType<typeof renderPdfStrips>>>
): Promise<ImportGraph | null> {
  if (!stripsResult.full || !stripsResult.strips?.length) {
    return null;
  }

  const image = {
    width: Math.round(stripsResult.full.w),
    height: Math.round(stripsResult.full.h),
  };

  const visionUsages: VisionTokenUsage[] = [];
  const stripGraphs: ImportGraph[] = [];
  for (let i = 0; i < stripsResult.strips.length; i++) {
    const strip = stripsResult.strips[i];
    try {
      const vision = await callVisionGraphAgentOnce({
        imageBuffer: Buffer.from(strip.b64, "base64"),
        mimeType: "image/png",
        fileName,
        tileIndex: i,
        totalTiles: stripsResult.strips.length,
        tileRegion: { x: strip.ox, y: strip.oy, width: strip.w, height: strip.h },
      });
      visionUsages.push(vision.usage);
      const g = llmOutputToImportGraph(vision.graph);
      for (const n of g.nodes) {
        if (n.bbox) {
          n.bbox = { ...n.bbox, x: n.bbox.x + strip.ox, y: n.bbox.y + strip.oy };
        }
      }
      stripGraphs.push(g);
    } catch (err) {
      console.warn(`[pdf-fusion] recorte ${i + 1} falhou:`, err);
    }
  }

  if (!stripGraphs.length) {
    return null;
  }

  const graph = mergeStripGraphs(stripGraphs, image);
  graph.method = "pdf-fusion";
  if (visionUsages.length > 0) {
    graph.visionUsage = mergeVisionUsages(visionUsages);
  }
  return graph;
}

async function extractViaFullPage(
  buffer: Buffer,
  fileName: string | undefined
): Promise<{ graph: ImportGraph | null; pageCount: number; usedStrips: boolean }> {
  const png = await loadFullPagePng(buffer);
  let pageCount = 1;

  const spansPeek = await extractPdfSpansWithPyMuPDF(buffer);
  if (isPyMuPdfAvailable(spansPeek) && spansPeek?.pageCount) {
    pageCount = spansPeek.pageCount;
  }

  try {
    const vision = await callVisionGraphAgentOnce({
      imageBuffer: png,
      mimeType: "image/png",
      fileName,
    });
    const graph = llmOutputToImportGraph(vision.graph, { pageCount });
    graph.method = "pdf-fusion";
    graph.visionUsage = vision.usage;
    if (graph.nodes.length > 0) {
      return { graph, pageCount, usedStrips: false };
    }
  } catch (err) {
    if (!isLengthLimitError(err)) {
      console.warn("[pdf-fusion] visão página inteira falhou:", err);
    }
  }

  const stripsResult = await renderPdfStrips(buffer, {
    scale: STRIP_SCALE,
    nstrips: STRIP_COUNT,
    overlap: STRIP_OVERLAP,
  });
  if (!isStripsAvailable(stripsResult) || !stripsResult) {
    return { graph: null, pageCount, usedStrips: false };
  }

  const graph = await extractViaStrips(buffer, fileName, stripsResult);
  return { graph, pageCount, usedStrips: true };
}

/**
 * Caminho primário para PDFs: visão página inteira → fallback recortes → pós-processo leve.
 */
export async function extractGraphFromPdfFusion(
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
  if (!process.env.OPENAI_API_KEY) {
    return { ok: false, error: "OPENAI_API_KEY não configurada." };
  }

  let graph: ImportGraph | null = null;
  let pageCount = 1;
  const warnings: string[] = [];

  try {
    const extracted = await extractViaFullPage(buffer, fileName);
    graph = extracted.graph;
    pageCount = extracted.pageCount;
    if (extracted.usedStrips) {
      warnings.push(
        "Diagrama denso: extração por recortes horizontais (página inteira excedeu limite do modelo)."
      );
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  if (!graph || graph.nodes.length === 0) {
    return { ok: false, error: "Nenhuma passagem de visão produziu nós válidos." };
  }

  graph = stripContextualFlowNodes(graph);

  const spansResult = await extractPdfSpansWithPyMuPDF(buffer);
  if (isPyMuPdfAvailable(spansResult) && spansResult?.spans) {
    const bboxFused = fuseLabelsByBbox(graph, spansResult.spans, PAGE_SCALE);
    graph = bboxFused.graph;
    const fused = fuseLabelsByText(graph, spansResult.spans);
    graph = fused.graph;
    const totalFixed = bboxFused.correctedLabels + fused.correctedLabels;
    if (totalFixed > 0) {
      warnings.push(`Rótulos refinados por texto nativo: ${totalFixed} correção(ões).`);
    }

    const seg = segregateContextualTexts(graph, spansResult.spans);
    graph = seg.graph;
    warnings.push(...seg.warnings);
  } else {
    warnings.push(
      "PyMuPDF indisponível — rótulos vieram apenas da leitura visual."
    );
  }

  graph = dropSpuriousNodes(graph);
  graph.warnings = warnings;

  if (graph.visionUsage) {
    const u = graph.visionUsage;
    warnings.push(
      `Visão OpenAI (${u.model}): ${u.total_tokens} tokens, ~US$${u.estimated_cost_usd.toFixed(4)} (${u.call_count ?? 1} chamada(s)).`
    );
  }

  if (pageCount > 1) {
    warnings.push(
      `PDF com ${pageCount} páginas: apenas a página 1 foi processada; páginas extras foram ignoradas.`
    );
  }

  return { ok: true, graph };
}
