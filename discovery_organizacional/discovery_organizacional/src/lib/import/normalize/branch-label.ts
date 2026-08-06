/**
 * Normalização verbatim de labels de ramo em gateways (FID-05, D-08–D-13).
 */
import type { FlowNodeType, ReactFlowEdge } from "@/types";

/** Trim + collapse whitespace; preserva case e acentos (D-13). */
export function normalizeBranchLabel(
  raw?: string | null
): string | undefined {
  if (raw == null) return undefined;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  return cleaned.length > 0 ? cleaned : undefined;
}

/** Warnings pt-BR para saídas de gateway decision sem label capturado (D-08, D-09). */
export function appendBranchLabelWarnings(
  typeByNodeId: Map<string, FlowNodeType>,
  edges: ReactFlowEdge[]
): string[] {
  const warnings: string[] = [];
  const outgoing = new Map<string, ReactFlowEdge[]>();

  for (const edge of edges) {
    const list = outgoing.get(edge.source) ?? [];
    list.push(edge);
    outgoing.set(edge.source, list);
  }

  for (const [nodeId, nodeType] of typeByNodeId) {
    if (nodeType !== "decision") continue;

    const outs = outgoing.get(nodeId) ?? [];
    if (outs.length < 2) continue;

    const labeled = outs.filter((e) => normalizeBranchLabel(e.label) !== undefined);
    const unlabeled = outs.filter((e) => normalizeBranchLabel(e.label) === undefined);

    if (labeled.length === 0) {
      warnings.push(
        `Gateway "${nodeId}" com ${outs.length} saídas sem label de ramo capturado na fonte`
      );
      continue;
    }

    for (const edge of unlabeled) {
      warnings.push(
        `Aresta "${edge.id}" do gateway "${nodeId}" sem label de ramo capturado na fonte`
      );
    }
  }

  return warnings;
}
