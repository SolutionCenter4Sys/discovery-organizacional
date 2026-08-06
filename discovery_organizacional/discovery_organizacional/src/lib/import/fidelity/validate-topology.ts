import type { ImportGraph } from "../types";
import {
  computeDegrees,
  findNodesInCycles,
  resolveTerminalNodeIds,
} from "./graph-topology";
import type {
  TopologyIssue,
  TopologyValidationResult,
  ValidateTopologyOptions,
} from "./types";

/**
 * Checagens BPM sobre ImportGraph bruto (VAL-01).
 * Human-first: nunca bloqueia importação — apenas emite warnings para o analista.
 */
export function validateTopology(
  graph: ImportGraph,
  options?: ValidateTopologyOptions
): TopologyValidationResult {
  const warnings: TopologyIssue[] = [];

  const nodes = graph.nodes;
  const edges = graph.edges;
  const nodeIds = new Set(nodes.map((n) => n.id));

  if (nodes.length === 0) {
    warnings.push({
      code: "EMPTY_GRAPH",
      severity: "warning",
      message: "Grafo vazio — nenhum nó importado",
    });
  }

  const { startIds, endIds } = resolveTerminalNodeIds(nodes, edges);
  const { inDegree, outDegree } = computeDegrees(nodeIds, edges);

  for (const id of startIds) {
    if ((inDegree.get(id) ?? 0) > 0) {
      warnings.push({
        code: "START_HAS_INCOMING",
        severity: "warning",
        message: "Nó de início não pode ter aresta de entrada",
        nodeId: id,
      });
    }
  }

  for (const id of endIds) {
    if ((outDegree.get(id) ?? 0) > 0) {
      warnings.push({
        code: "END_HAS_OUTGOING",
        severity: "warning",
        message: "Nó de fim não pode ter aresta de saída",
        nodeId: id,
      });
    }
  }

  for (const node of nodes) {
    if (node.shape !== "rhombus") continue;
    const out = outDegree.get(node.id) ?? 0;
    if (out === 0) {
      warnings.push({
        code: "DECISION_WRONG_OUT_DEGREE",
        severity: "warning",
        message: `Decisão sem saídas (encontrado ${out})`,
        nodeId: node.id,
      });
    }
  }

  for (const node of nodes) {
    const inDeg = inDegree.get(node.id) ?? 0;
    const outDeg = outDegree.get(node.id) ?? 0;
    if (inDeg === 0 && outDeg === 0 && !startIds.has(node.id) && !endIds.has(node.id)) {
      warnings.push({
        code: "ORPHAN_NODE",
        severity: "warning",
        message: `Nó órfão "${node.label}" sem conexões`,
        nodeId: node.id,
      });
    }
  }

  const cycleNodes = findNodesInCycles(nodeIds, edges);
  if (cycleNodes.size > 0) {
    warnings.push({
      code: "CYCLE_DETECTED",
      severity: "warning",
      message: `Ciclo detectado envolvendo ${cycleNodes.size} nó(s)`,
    });
  }

  if (options?.expectedNodeCount !== undefined && nodes.length !== options.expectedNodeCount) {
    warnings.push({
      code: "COUNT_MISMATCH",
      severity: "warning",
      message: `Contagem de nós diverge: esperado ${options.expectedNodeCount}, obtido ${nodes.length}`,
    });
  }

  if (options?.expectedEdgeCount !== undefined && edges.length !== options.expectedEdgeCount) {
    warnings.push({
      code: "COUNT_MISMATCH",
      severity: "warning",
      message: `Contagem de arestas diverge: esperado ${options.expectedEdgeCount}, obtido ${edges.length}`,
    });
  }

  return { ok: true, errors: [], warnings };
}
