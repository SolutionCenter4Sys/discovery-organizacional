import { collectDescendantIds } from "@/lib/flowchart/subflow-utils";
import type {
  FlowNodeType,
  ReactFlowEdge,
  ReactFlowJson,
  ReactFlowNode,
} from "@/types/flowchart";

const DURATION_NODE_TYPES = new Set<FlowNodeType>(["action", "decision"]);

export interface DurationCoverage {
  nodesWithDuration: number;
  eligibleNodes: number;
}

export interface ProcessOperationalAggregate {
  effort_sum_minutes: number | null;
  critical_path_minutes: number | null;
  critical_path_node_ids: string[];
  coverage: DurationCoverage;
}

export interface AutomationGroupAggregate {
  subprocess_id: string;
  label: string;
  child_action_count: number;
  duration_sum_minutes: number;
  duration_coverage: DurationCoverage;
  systems: string[];
  responsible_ids: string[];
  action_share_pct: number | null;
  suggested_pa: number | null;
  suggested_pa_source: "manual" | "heuristic" | "none";
}

function nodeDurationMinutes(node: ReactFlowNode): number | null {
  if (!DURATION_NODE_TYPES.has(node.type)) return null;
  const d = node.data.duration_minutes;
  if (typeof d !== "number" || !Number.isFinite(d) || d < 0) return null;
  return d;
}

function eligibleDurationNodes(nodes: ReactFlowNode[]): ReactFlowNode[] {
  return nodes.filter((n) => DURATION_NODE_TYPES.has(n.type));
}

function buildCoverage(nodes: ReactFlowNode[]): DurationCoverage {
  const eligible = eligibleDurationNodes(nodes);
  const withDuration = eligible.filter((n) => nodeDurationMinutes(n) !== null);
  return {
    nodesWithDuration: withDuration.length,
    eligibleNodes: eligible.length,
  };
}

/** Σ duração de todas as ações/decisões com valor definido. */
export function sumAllActionDurations(nodes: ReactFlowNode[]): number | null {
  let sum = 0;
  let count = 0;
  for (const node of eligibleDurationNodes(nodes)) {
    const d = nodeDurationMinutes(node);
    if (d === null) continue;
    sum += d;
    count++;
  }
  return count > 0 ? sum : null;
}

function outgoingDefaultEdges(
  nodeId: string,
  edges: ReactFlowEdge[]
): ReactFlowEdge[] {
  return edges.filter(
    (e) => e.source === nodeId && e.data.kind !== "exception"
  );
}

/** Maior soma start→end em caminhos default (exclui exception edges). */
export function computeCriticalPathMinutes(
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[]
): { minutes: number | null; nodeIds: string[] } {
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  const starts = nodes.filter((n) => n.type === "start");
  const ends = new Set(nodes.filter((n) => n.type === "end").map((n) => n.id));

  if (starts.length === 0 || ends.size === 0) {
    return { minutes: null, nodeIds: [] };
  }

  let bestSum = -1;
  let bestPath: string[] = [];

  const dfs = (
    nodeId: string,
    sum: number,
    path: string[],
    visited: Set<string>
  ) => {
    if (visited.has(nodeId)) return;
    const node = nodesById.get(nodeId);
    if (!node) return;

    const nextVisited = new Set(visited);
    nextVisited.add(nodeId);

    const d = nodeDurationMinutes(node);
    const nextSum = sum + (d ?? 0);
    const nextPath = [...path, nodeId];

    if (ends.has(nodeId)) {
      if (nextSum > bestSum) {
        bestSum = nextSum;
        bestPath = nextPath;
      }
      return;
    }

    const out = outgoingDefaultEdges(nodeId, edges);
    if (out.length === 0) return;

    for (const edge of out) {
      dfs(edge.target, nextSum, nextPath, nextVisited);
    }
  };

  for (const start of starts) {
    dfs(start.id, 0, [], new Set());
  }

  if (bestSum < 0) return { minutes: null, nodeIds: [] };

  const hasAnyDuration = bestPath.some(
    (id) => nodeDurationMinutes(nodesById.get(id)!) !== null
  );
  if (!hasAnyDuration) return { minutes: null, nodeIds: bestPath };

  return { minutes: bestSum, nodeIds: bestPath };
}

export function computeProcessOperationalAggregate(
  json: ReactFlowJson
): ProcessOperationalAggregate {
  const { nodes, edges } = json;
  const coverage = buildCoverage(nodes);
  const effort = sumAllActionDurations(nodes);
  const critical = computeCriticalPathMinutes(nodes, edges);

  return {
    effort_sum_minutes: effort,
    critical_path_minutes: critical.minutes,
    critical_path_node_ids: critical.nodeIds,
    coverage,
  };
}

/**
 * Agregado operacional no subgrafo induzido pelos node ids selecionados.
 * Edges selecionadas não entram — só ids de nós. Fallback: lead = esforço
 * quando não há caminho start→end viável no subgrafo.
 */
export function computeSelectionOperationalAggregate(
  json: ReactFlowJson,
  selectedNodeIds: Iterable<string>
): ProcessOperationalAggregate {
  const idSet = new Set(selectedNodeIds);
  const selectedNodes = json.nodes.filter((n) => idSet.has(n.id));
  const inducedEdges = json.edges.filter(
    (e) => idSet.has(e.source) && idSet.has(e.target)
  );

  const coverage = buildCoverage(selectedNodes);
  const effort = sumAllActionDurations(selectedNodes);
  const critical = computeCriticalPathMinutes(selectedNodes, inducedEdges);

  let criticalPathMinutes = critical.minutes;
  let criticalPathNodeIds = critical.nodeIds;
  if (criticalPathMinutes === null && effort !== null) {
    criticalPathMinutes = effort;
    criticalPathNodeIds = critical.nodeIds;
  }

  return {
    effort_sum_minutes: effort,
    critical_path_minutes: criticalPathMinutes,
    critical_path_node_ids: criticalPathNodeIds,
    coverage,
  };
}

function unionStrings(...lists: (string[] | undefined)[]): string[] {
  const set = new Set<string>();
  for (const list of lists) {
    if (!list) continue;
    for (const s of list) {
      if (typeof s === "string" && s.trim()) set.add(s.trim());
    }
  }
  return [...set];
}

function unionIds(...lists: (string[] | undefined)[]): string[] {
  const set = new Set<string>();
  for (const list of lists) {
    if (!list) continue;
    for (const id of list) {
      if (typeof id === "string" && id.trim()) set.add(id.trim());
    }
  }
  return [...set];
}

/** Heurística v2.9 — não substitui scores da entrevista. */
export function suggestBlockPa(
  durationCoverage: DurationCoverage,
  systemCount: number
): number | null {
  if (durationCoverage.eligibleNodes === 0) return null;
  const ratio =
    durationCoverage.eligibleNodes > 0
      ? durationCoverage.nodesWithDuration / durationCoverage.eligibleNodes
      : 0;
  if (ratio >= 0.8 && systemCount >= 1) return 3.75;
  if (ratio >= 0.5 && systemCount >= 1) return 3.0;
  if (ratio >= 0.5) return 2.5;
  return null;
}

export function computeAutomationGroupAggregate(
  json: ReactFlowJson,
  subprocessId: string
): AutomationGroupAggregate | null {
  const subprocess = json.nodes.find((n) => n.id === subprocessId);
  if (!subprocess || subprocess.type !== "subprocess") return null;

  const descendantIds = new Set(
    collectDescendantIds(subprocessId, json.nodes)
  );
  const descendants = json.nodes.filter((n) => descendantIds.has(n.id));
  const actions = descendants.filter((n) => n.type === "action");
  const durationNodes = eligibleDurationNodes(descendants);
  const durationCoverage = buildCoverage(descendants);

  let durationSum = 0;
  for (const node of durationNodes) {
    const d = nodeDurationMinutes(node);
    if (d !== null) durationSum += d;
  }

  const systems = unionStrings(
    ...descendants.map((n) => n.data.systems),
    subprocess.data.systems
  );
  const responsibleIds = unionIds(
    ...descendants.map((n) => n.data.responsible_ids),
    subprocess.data.responsible_ids
  );

  const totalActions = json.nodes.filter((n) => n.type === "action").length;
  const actionSharePct =
    totalActions > 0 ? Math.round((actions.length / totalActions) * 100) : null;

  const manualPa = subprocess.data.automation_group?.suggested_pa;
  let suggestedPa: number | null = null;
  let source: AutomationGroupAggregate["suggested_pa_source"] = "none";

  if (typeof manualPa === "number" && Number.isFinite(manualPa)) {
    suggestedPa = manualPa;
    source = "manual";
  } else {
    const heuristic = suggestBlockPa(durationCoverage, systems.length);
    if (heuristic !== null) {
      suggestedPa = heuristic;
      source = "heuristic";
    }
  }

  return {
    subprocess_id: subprocessId,
    label: subprocess.data.label,
    child_action_count: actions.length,
    duration_sum_minutes: durationSum,
    duration_coverage: durationCoverage,
    systems,
    responsible_ids: responsibleIds,
    action_share_pct: actionSharePct,
    suggested_pa: suggestedPa,
    suggested_pa_source: source,
  };
}

export function listAutomationGroupAggregates(
  json: ReactFlowJson
): AutomationGroupAggregate[] {
  return json.nodes
    .filter((n) => n.type === "subprocess")
    .map((n) => computeAutomationGroupAggregate(json, n.id))
    .filter((a): a is AutomationGroupAggregate => a !== null);
}
