/**
 * Extrai metadados estruturados de um ReactFlowJson importado para alimentar
 * a consolidação AS-IS (atores, sistemas, etapas ordenadas).
 */
import type { ReactFlowJson, ReactFlowNode } from "@/types";

const SKIP_TYPES = new Set(["lane"]);

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item.trim());
  }
  return out;
}

function collectActors(nodes: ReactFlowNode[]): string[] {
  const actors: string[] = [];
  for (const node of nodes) {
    if (node.type === "lane" && node.data.label?.trim()) {
      actors.push(node.data.label.trim());
    }
    if (node.data.responsavel?.trim()) {
      actors.push(node.data.responsavel.trim());
    }
  }
  return dedupe(actors);
}

function collectSystems(nodes: ReactFlowNode[]): string[] {
  const systems: string[] = [];
  for (const node of nodes) {
    if (node.type === "system" && node.data.label?.trim()) {
      systems.push(node.data.label.trim());
    }
    for (const s of node.data.systems ?? []) {
      if (s.trim()) systems.push(s.trim());
    }
  }
  return dedupe(systems);
}

/** Ordena nós do fluxo em sequência aproximada (BFS a partir de starts / sem entrada). */
export function orderFlowSteps(json: ReactFlowJson): ReactFlowNode[] {
  const flowNodes = json.nodes.filter((n) => !SKIP_TYPES.has(n.type));
  if (flowNodes.length === 0) return [];

  const nodeById = new Map(flowNodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  for (const n of flowNodes) inDegree.set(n.id, 0);

  const adj = new Map<string, string[]>();
  for (const edge of json.edges) {
    if (!nodeById.has(edge.source) || !nodeById.has(edge.target)) continue;
    adj.set(edge.source, [...(adj.get(edge.source) ?? []), edge.target]);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  const queue = flowNodes
    .filter((n) => n.type === "start" || (inDegree.get(n.id) ?? 0) === 0)
    .map((n) => n.id);

  const visited = new Set<string>();
  const ordered: ReactFlowNode[] = [];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = nodeById.get(id);
    if (node) ordered.push(node);
    for (const next of adj.get(id) ?? []) {
      if (!visited.has(next)) queue.push(next);
    }
  }

  for (const node of flowNodes) {
    if (!visited.has(node.id)) ordered.push(node);
  }

  return ordered;
}

export interface ExtractedFlowMetadata {
  orderedSteps: Array<{
    label: string;
    type: string;
    responsavel?: string;
    systems?: string[];
  }>;
  decisions: Array<{
    label: string;
    branches: Array<{ label?: string; target: string }>;
  }>;
  actors: string[];
  systems: string[];
  triggers: string[];
}

export function extractFlowMetadata(json: ReactFlowJson): ExtractedFlowMetadata {
  const ordered = orderFlowSteps(json);
  const nodeById = new Map(json.nodes.map((n) => [n.id, n]));

  const orderedSteps = ordered.map((node) => ({
    label: node.data.label,
    type: node.type,
    ...(node.data.responsavel ? { responsavel: node.data.responsavel } : {}),
    ...(node.data.systems?.length ? { systems: node.data.systems } : {}),
  }));

  const decisions: ExtractedFlowMetadata["decisions"] = [];
  for (const node of ordered) {
    if (node.type !== "decision") continue;
    const branches = json.edges
      .filter((e) => e.source === node.id)
      .map((e) => ({
        label: e.label ?? e.data?.label,
        target: nodeById.get(e.target)?.data.label ?? e.target,
      }));
    decisions.push({ label: node.data.label, branches });
  }

  const startNodes = ordered.filter((n) => n.type === "start");
  const triggers = dedupe(
    startNodes.length > 0
      ? startNodes.map((n) => n.data.label)
      : ordered.slice(0, 1).map((n) => n.data.label)
  );

  return {
    orderedSteps,
    decisions,
    actors: collectActors(json.nodes),
    systems: collectSystems(json.nodes),
    triggers,
  };
}

export function buildFallbackDescription(metadata: ExtractedFlowMetadata): string {
  const steps = metadata.orderedSteps
    .filter((s) => s.type !== "start" && s.type !== "end")
    .map((s) => s.label)
    .filter(Boolean);

  if (steps.length === 0) {
    return metadata.orderedSteps.map((s) => s.label).filter(Boolean).join(" → ");
  }

  const trigger =
    metadata.triggers[0] && metadata.triggers[0] !== "Início"
      ? `O processo é iniciado quando ${metadata.triggers[0]}. `
      : "O processo inicia. ";

  const sequence = steps.join(", em seguida ");
  return `${trigger}As etapas observadas no fluxograma são: ${sequence}.`.slice(
    0,
    4000
  );
}
