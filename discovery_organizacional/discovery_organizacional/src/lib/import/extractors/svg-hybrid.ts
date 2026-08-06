import type { ImportGraph } from "../types";
import { extractGraphFromImage } from "./image-vision";
import {
  computeParserConfidence,
  shouldFallbackVision,
} from "./svg-confidence";
import { parseMiroSvgWithStats } from "./svg-parser";
import { rasterizeSvgToPng } from "./svg-raster";
import { assertSvgBufferSize } from "./svg-sanitize";

export interface SvgExtractResult {
  ok: boolean;
  graph?: ImportGraph;
  error?: string;
}

export const FALLBACK_WARNING =
  "Parser SVG com confiança insuficiente — extração refeita via visão (fallback).";

export async function extractSvgGraph(
  buffer: Buffer,
  fileName?: string
): Promise<SvgExtractResult> {
  try {
    assertSvgBufferSize(buffer);
    const { graph: parserGraph, attemptedConnectors, resolvedConnectors } =
      parseMiroSvgWithStats(buffer);
    const conf = computeParserConfidence(
      parserGraph,
      attemptedConnectors,
      resolvedConnectors
    );

    if (!shouldFallbackVision(conf)) {
      return { ok: true, graph: parserGraph };
    }

    const priorWarnings = [...(parserGraph.warnings ?? [])];
    const png = await rasterizeSvgToPng(buffer);
    const vision = await extractGraphFromImage(png, "image/png", fileName);

    if (!vision.ok || !vision.graph) {
      return {
        ok: false,
        error:
          vision.error ??
          "Fallback de visão falhou após parser SVG insuficiente.",
      };
    }

    const graph: ImportGraph = {
      ...vision.graph,
      method: "vision",
      warnings: [
        ...priorWarnings,
        FALLBACK_WARNING,
        ...(vision.graph.warnings ?? []),
      ],
    };

    return { ok: true, graph };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
