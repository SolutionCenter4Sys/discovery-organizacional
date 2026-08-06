/**
 * Layout automático via @dagrejs/dagre.
 *
 * Recebe nodes + edges no formato React Flow, calcula posições e devolve
 * uma nova lista de nodes com `position` atualizado. Não muta os arrays
 * de entrada.
 */
import dagre from "@dagrejs/dagre";
import type { FlowNodeType, ReactFlowEdge, ReactFlowNode } from "@/types";
import { FALLBACK_SIZE_BY_TYPE } from "./node-size-fallback";

export type LayoutDirection = "TB" | "LR" | "BT" | "RL";

export interface DagreOptions {
  direction?: LayoutDirection;
  nodeWidth?: number;
  nodeHeight?: number;
  rankSep?: number;
  nodeSep?: number;
  edgeSep?: number;
  /** Algoritmo de ranking do dagre. */
  ranker?: "network-simplex" | "tight-tree" | "longest-path";
}

const DEFAULTS: Required<DagreOptions> = {
  direction: "LR",
  nodeWidth: 180,
  nodeHeight: 60,
  rankSep: 120,
  nodeSep: 90,
  edgeSep: 20,
  ranker: "network-simplex",
};

function sizeFor(
  node: ReactFlowNode,
  defaults: { width: number; height: number }
): { width: number; height: number } {
  if (typeof node.width === "number" && typeof node.height === "number") {
    return { width: node.width, height: node.height };
  }
  const fallback = FALLBACK_SIZE_BY_TYPE[node.type] ?? defaults;
  return {
    width: typeof node.width === "number" ? node.width : fallback.width,
    height: typeof node.height === "number" ? node.height : fallback.height,
  };
}

/**
 * Aplica layout dagre. Lanes (`type === 'lane'`) são ignoradas pelo dagre
 * porque vivem como containers; seu posicionamento é controlado pelo
 * `swimlane-layout`.
 */
/**
 * Aplica dagre em um subconjunto de nós/arestas (ex.: órfãos no layout híbrido).
 */
export function layoutDagreOnSubset(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[],
  options: DagreOptions = {}
): ReactFlowNode[] {
  const opts = { ...DEFAULTS, ...options };
  if (!nodes.length) return nodes;

  const g = new dagre.graphlib.Graph<{ width: number; height: number }>();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: opts.direction,
    nodesep: opts.nodeSep,
    ranksep: opts.rankSep,
    edgesep: opts.edgeSep,
    ranker: opts.ranker,
    marginx: 24,
    marginy: 24,
  });

  const defaultSize = { width: opts.nodeWidth, height: opts.nodeHeight };
  for (const node of nodes) {
    if (node.type === "lane") continue;
    g.setNode(node.id, sizeFor(node, defaultSize));
  }

  for (const edge of edges) {
    if (g.hasNode(edge.source) && g.hasNode(edge.target)) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  return nodes.map((node) => {
    if (node.type === "lane") return node;
    const positioned = g.node(node.id);
    if (!positioned) return node;
    const { width, height } = sizeFor(node, defaultSize);
    return {
      ...node,
      position: {
        x: positioned.x - width / 2,
        y: positioned.y - height / 2,
      },
    };
  });
}

export function applyDagreLayout(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[],
  options: DagreOptions = {}
): ReactFlowNode[] {
  return layoutDagreOnSubset(nodes, edges, options);
}
