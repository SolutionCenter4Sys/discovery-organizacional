/**
 * Extrator visual de PDF → ImportGraph estrutural.
 * Pipeline: rasterizePdfFirstPage → extractGraphFromImage (caminho visual only).
 */
import { appendMultiPageWarning } from "./post-process";
import {
  extractGraphFromImage,
  MAX_BUFFER_BYTES,
  type VisionExtractResult,
} from "./image-vision";
import { rasterizePdfFirstPage } from "./pdf-raster";

/** Caminho raster + gpt-4o — usado pelo híbrido como fallback. */
export async function extractGraphFromPdfVision(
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

  try {
    const { png, pageCount } = await rasterizePdfFirstPage(buffer);
    const result = await extractGraphFromImage(png, "image/png", fileName);
    if (result.ok && result.graph && pageCount > 1) {
      appendMultiPageWarning(result.graph, pageCount);
    }
    return result;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
