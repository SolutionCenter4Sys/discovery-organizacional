import type { ImportGraph } from "../../../../src/lib/import/types";
import { extractPdfVectorGraph } from "../../003-pdf-vector-extractor-proto/pdf-vector-extract.ts";

export async function extractRect19Only(buffer: Buffer): Promise<ImportGraph> {
  const result = await extractPdfVectorGraph(buffer);
  if (!result.ok || !result.graph) throw new Error(result.error ?? "rect19 failed");
  return result.graph;
}
