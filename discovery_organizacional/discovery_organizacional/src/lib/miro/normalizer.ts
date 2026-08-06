/**
 * Facade Miro → ReactFlowJson (Feature 02.08 / GRPH-02).
 *
 * Delega extração Miro para miroItemsToImportGraph e conversão BPM para
 * graphToReactFlow — API pública inalterada para import-miro route.
 */
import { miroItemsToImportGraph } from "@/lib/import/adapters/miro-to-graph";
import { graphToReactFlow } from "@/lib/import/normalize/graph-to-reactflow";
import type { ReactFlowJson } from "@/types";
import type { MiroItemRaw } from "./client";

export interface NormalizeOptions {
  frameOrigin?: { x: number; y: number; width: number; height: number };
  applyAutoLayout?: boolean;
  aiRunId?: string;
}

export interface NormalizationResult {
  json: ReactFlowJson;
  warnings: string[];
  layoutSource: import("@/lib/import/normalize/apply-import-layout").LayoutSource;
  bboxCoverage: number;
}

export function normalizeMiroFrame(opts: {
  items: MiroItemRaw[];
  connectors: MiroItemRaw[];
  options?: NormalizeOptions;
  boardId: string;
  frameId: string;
}): NormalizationResult {
  const graph = miroItemsToImportGraph(opts.items, opts.connectors, {
    frameOrigin: opts.options?.frameOrigin,
    boardId: opts.boardId,
    frameId: opts.frameId,
  });

  return graphToReactFlow(graph, {
    applyAutoLayout: opts.options?.applyAutoLayout,
    aiRunId: opts.options?.aiRunId,
    aiModel: "miro",
    frameOrigin: opts.options?.frameOrigin,
  });
}
