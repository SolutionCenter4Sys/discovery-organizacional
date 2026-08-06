import type { ImportGraph } from "../../../../src/lib/import/types";
import { extractGraphFromPdf } from "../../../../src/lib/import/extractors/pdf-vision.ts";

/** Baseline atual em produção: raster + gpt-4o vision. */
export async function extractVision(buffer: Buffer, fileName: string): Promise<ImportGraph> {
  const result = await extractGraphFromPdf(buffer, fileName);
  if (!result.ok || !result.graph) throw new Error(result.error ?? "vision failed");
  return result.graph;
}
