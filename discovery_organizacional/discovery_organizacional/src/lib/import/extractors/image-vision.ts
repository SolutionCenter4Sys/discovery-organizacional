/**
 * Extrator visual de imagens PNG/JPG/WEBP → ImportGraph estrutural.
 * Pipeline: validate → prepareImageForVision → callVisionGraphAgent → llmOutputToImportGraph.
 * Fallback automático por tiles quando max_tokens esgota (LengthFinishReasonError).
 */
import type { ImportGraph } from "../types";
import {
  callVisionGraphAgentOnce,
  DENSE_DIAGRAM_ERROR,
  LengthFinishReasonError,
} from "./vision-agent";
import { mergeVisionUsages, type VisionTokenUsage } from "./vision-model";
import { llmOutputToImportGraph } from "./post-process";
import { prepareImageForVision } from "./prepare-image";
import { splitImageIntoTiles } from "./image-tiling";
import { mergeTileGraphs } from "./merge-tile-graphs";

export const MAX_BUFFER_BYTES = 20 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export interface VisionExtractResult {
  ok: boolean;
  graph?: ImportGraph;
  error?: string;
}

function isLengthLimitError(err: unknown): boolean {
  if (typeof LengthFinishReasonError === "function" && err instanceof LengthFinishReasonError) {
    return true;
  }
  return err instanceof Error && err.name === "LengthFinishReasonError";
}

async function extractWithTilingFallback(
  preparedBuffer: Buffer,
  preparedMime: string,
  fileName?: string
): Promise<ImportGraph> {
  const usages: VisionTokenUsage[] = [];

  try {
    const vision = await callVisionGraphAgentOnce({
      imageBuffer: preparedBuffer,
      mimeType: preparedMime,
      fileName,
    });
    usages.push(vision.usage);
    const graph = llmOutputToImportGraph(vision.graph);
    graph.visionUsage = mergeVisionUsages(usages);
    return graph;
  } catch (err) {
    if (!isLengthLimitError(err)) {
      throw err;
    }
  }

  const tiles = await splitImageIntoTiles(preparedBuffer, preparedMime);
  if (tiles.length <= 1) {
    throw new Error(DENSE_DIAGRAM_ERROR);
  }

  const tileResults = await Promise.all(
    tiles.map(async (tile) => {
      try {
        const vision = await callVisionGraphAgentOnce({
          imageBuffer: tile.buffer,
          mimeType: tile.mimeType,
          fileName,
          tileIndex: tile.index,
          tileRegion: tile.region,
          totalTiles: tiles.length,
        });
        usages.push(vision.usage);
        return { tileIndex: tile.index, graph: vision.graph, region: tile.region };
      } catch (tileErr) {
        if (isLengthLimitError(tileErr)) {
          throw new Error(DENSE_DIAGRAM_ERROR);
        }
        throw tileErr;
      }
    })
  );

  const merged = mergeTileGraphs(tileResults);
  const graph = llmOutputToImportGraph(merged);
  graph.visionUsage = mergeVisionUsages(usages);
  return graph;
}

export async function extractGraphFromImage(
  buffer: Buffer,
  mimeType: string,
  fileName?: string
): Promise<VisionExtractResult> {
  if (!process.env.OPENAI_API_KEY) {
    return {
      ok: false,
      error:
        "OPENAI_API_KEY não configurada — não é possível extrair fluxograma da imagem.",
    };
  }

  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Buffer de imagem vazio." };
  }

  if (buffer.length > MAX_BUFFER_BYTES) {
    return {
      ok: false,
      error: "Imagem excede o limite de 20 MB — reduza o arquivo antes de importar.",
    };
  }

  const normalizedMime = mimeType.toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    return {
      ok: false,
      error: `Tipo de imagem não suportado (${mimeType}). Use PNG, JPEG ou WEBP.`,
    };
  }

  try {
    const prepared = await prepareImageForVision(buffer, normalizedMime);
    const graph = await extractWithTilingFallback(
      prepared.buffer,
      prepared.mimeType,
      fileName
    );
    return { ok: true, graph };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
