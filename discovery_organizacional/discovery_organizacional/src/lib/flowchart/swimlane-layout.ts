/**
 * Layout swimlane (Feature 02.06).
 *
 * Recebe nodes/edges + lanes definidas pelo usuário. Para cada nó com
 * `data.area_id` (ou `parentNode`), agrupa por lane.
 *
 * Estratégia (Feature E.4 — alinhamento cross-lane):
 *  1. Roda dagre UMA vez sobre todos os nós para obter o X global (rank).
 *  2. Para cada lane, mantém o X global mas distribui o Y dentro do
 *     bounding-box da lane. Isso garante que nós com mesmo rank ficam
 *     alinhados verticalmente entre lanes.
 *
 * Saída:
 *  - Nós lane (`type: 'lane'`) com posição/dimensão fixadas.
 *  - Demais nós com `parentNode = laneId` e posição relativa à lane.
 */
import dagre from "@dagrejs/dagre";
import type {
  FlowLane,
  FlowNodeData,
  FlowNodeType,
  ReactFlowEdge,
  ReactFlowJson,
  ReactFlowNode,
} from "@/types";

const LANE_WIDTH_MIN = 1400;
const LANE_HEADER_PX = 36;
const LANE_BOTTOM_PADDING = 24;
const LANE_INTER_GAP = 16;
const LANE_MIN_HEIGHT = 180;
const NODE_HORIZONTAL_GAP = 100;
const NODE_VERTICAL_GAP = 60;
const DEFAULT_NODE_WIDTH = 180;
const DEFAULT_NODE_HEIGHT = 64;

const DEFAULT_LANE_ID = "__unassigned__";
const DEFAULT_LANE_LABEL = "Sem responsável";

const FALLBACK_SIZE: Record<FlowNodeType, { width: number; height: number }> = {
  start: { width: 110, height: 110 },
  end: { width: 110, height: 110 },
  decision: { width: 200, height: 130 },
  system: { width: 220, height: 80 },
  data: { width: 180, height: 70 },
  subprocess: { width: 200, height: 70 },
  denseCard: { width: 280, height: 160 },
  action: { width: 180, height: 64 },
  lane: { width: LANE_WIDTH_MIN, height: LANE_MIN_HEIGHT },
};

function dimsFor(n: ReactFlowNode): { width: number; height: number } {
  const fb = FALLBACK_SIZE[n.type] ?? {
    width: DEFAULT_NODE_WIDTH,
    height: DEFAULT_NODE_HEIGHT,
  };
  return {
    width: typeof n.width === "number" ? n.width : fb.width,
    height: typeof n.height === "number" ? n.height : fb.height,
  };
}

interface BuildOptions {
  json: ReactFlowJson;
  lanes: FlowLane[];
}

export function buildSwimlaneJson({
  json,
  lanes,
}: BuildOptions): ReactFlowJson {
  const sortedLanes = [...lanes].sort((a, b) => a.order_index - b.order_index);

  const laneByAreaId = new Map<string, FlowLane>();
  for (const lane of sortedLanes) {
    if (lane.area_id) laneByAreaId.set(lane.area_id, lane);
  }

  // Agrupa nodes por lane.
  const nonLaneNodes = json.nodes.filter((n) => n.type !== "lane");
  const grouped = new Map<string, ReactFlowNode[]>();
  for (const node of nonLaneNodes) {
    const data = node.data as FlowNodeData;
    let laneId: string;
    if (data.area_id && laneByAreaId.has(data.area_id)) {
      laneId = laneByAreaId.get(data.area_id)!.id;
    } else if (node.parentNode) {
      laneId = node.parentNode;
    } else {
      laneId = DEFAULT_LANE_ID;
    }
    if (!grouped.has(laneId)) grouped.set(laneId, []);
    grouped.get(laneId)!.push(node);
  }

  // Roda dagre uma única vez sobre TODOS os nós para alinhar ranks.
  const globalX = computeGlobalRankX(nonLaneNodes, json.edges);

  const allLaneIds = new Set<string>([
    ...sortedLanes.map((l) => l.id),
    ...(grouped.has(DEFAULT_LANE_ID) ? [DEFAULT_LANE_ID] : []),
  ]);

  // Determinar a largura total da lane (envolve o maior X global).
  let maxRight = LANE_WIDTH_MIN;
  for (const node of nonLaneNodes) {
    const x = globalX.get(node.id) ?? 0;
    const w = dimsFor(node).width;
    maxRight = Math.max(maxRight, x + w + 60);
  }

  const laneNodes: ReactFlowNode[] = [];
  const positionedNodes: ReactFlowNode[] = [];
  let yCursor = 0;

  for (const laneId of allLaneIds) {
    const laneMeta =
      sortedLanes.find((l) => l.id === laneId) ??
      ({
        id: DEFAULT_LANE_ID,
        flowchart_id: "",
        area_id: null,
        label: DEFAULT_LANE_LABEL,
        order_index: 9999,
        height_px: LANE_MIN_HEIGHT,
        lane_type: "area",
        created_at: "",
        updated_at: "",
      } as FlowLane);

    const inside = grouped.get(laneId) ?? [];
    const innerLayout = layoutInsideLane(inside, globalX);
    const laneHeight = Math.max(
      LANE_MIN_HEIGHT,
      laneMeta.height_px,
      innerLayout.height + LANE_HEADER_PX + LANE_BOTTOM_PADDING
    );

    laneNodes.push({
      id: `lane-${laneId}`,
      type: "lane",
      position: { x: 0, y: yCursor },
      width: maxRight,
      height: laneHeight,
      data: {
        label: laneMeta.label,
        source: "human",
      } as FlowNodeData,
      draggable: false,
      selectable: false,
    });

    for (const n of innerLayout.nodes) {
      positionedNodes.push({
        ...n,
        parentNode: `lane-${laneId}`,
        position: {
          x: n.position.x,
          y: n.position.y + LANE_HEADER_PX,
        },
      });
    }

    yCursor += laneHeight + LANE_INTER_GAP;
  }

  return {
    version: json.version ?? 2,
    nodes: [...laneNodes, ...positionedNodes],
    edges: json.edges,
    viewport: json.viewport,
  };
}

/**
 * Roda dagre sobre o grafo completo (ignorando lanes) e devolve um Map
 * `nodeId → x global` (coordenada horizontal absoluta).
 */
function computeGlobalRankX(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[]
): Map<string, number> {
  const map = new Map<string, number>();
  if (nodes.length === 0) return map;

  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: "LR",
    nodesep: NODE_VERTICAL_GAP,
    ranksep: NODE_HORIZONTAL_GAP,
    edgesep: 20,
    marginx: 16,
    marginy: 16,
  });
  g.setDefaultEdgeLabel(() => ({}));
  const ids = new Set(nodes.map((n) => n.id));
  for (const n of nodes) {
    g.setNode(n.id, dimsFor(n));
  }
  for (const e of edges) {
    if (ids.has(e.source) && ids.has(e.target)) {
      g.setEdge(e.source, e.target);
    }
  }
  dagre.layout(g);

  for (const n of nodes) {
    const pos = g.node(n.id);
    if (!pos) continue;
    const w = dimsFor(n).width;
    map.set(n.id, pos.x - w / 2);
  }
  return map;
}

interface InnerLayout {
  nodes: ReactFlowNode[];
  height: number;
}

/**
 * Posiciona nós dentro de uma lane mantendo o X global (vindo do dagre
 * cross-lane). Y é distribuído verticalmente para minimizar overlap
 * dentro da lane.
 */
function layoutInsideLane(
  nodes: ReactFlowNode[],
  globalX: Map<string, number>
): InnerLayout {
  if (nodes.length === 0) {
    return { nodes: [], height: 0 };
  }

  // Agrupa por X (rank) e empilha verticalmente nós no mesmo rank.
  type Slot = { x: number; nodes: ReactFlowNode[] };
  const buckets = new Map<number, Slot>();

  for (const n of nodes) {
    const x = globalX.get(n.id) ?? 0;
    const key = Math.round(x / 10) * 10;
    if (!buckets.has(key)) buckets.set(key, { x, nodes: [] });
    buckets.get(key)!.nodes.push(n);
  }

  let maxBottom = 0;
  const positioned: ReactFlowNode[] = [];
  for (const slot of buckets.values()) {
    let y = 0;
    for (const n of slot.nodes) {
      const { height } = dimsFor(n);
      positioned.push({
        ...n,
        position: { x: slot.x, y },
      });
      y += height + NODE_VERTICAL_GAP;
    }
    maxBottom = Math.max(maxBottom, y - NODE_VERTICAL_GAP);
  }

  return { nodes: positioned, height: maxBottom };
}

/**
 * Inverso: dado um JSON com lanes posicionadas, devolve um JSON "puro" sem
 * containers (usado quando o usuário volta para o modo flow).
 */
export function stripLanes(json: ReactFlowJson): ReactFlowJson {
  const nodes = json.nodes
    .filter((n) => n.type !== "lane")
    .map((n) => ({
      ...n,
      parentNode: undefined,
    }));
  return { ...json, nodes };
}
