import type { ReactFlowEdge, ReactFlowJson, ReactFlowNode } from "@/types/flowchart";

const NODE_VOLATILE_KEYS = new Set([
  "width",
  "height",
  "selected",
  "measured",
  "dragging",
  "zIndex",
]);

function normalizeEdgeLabel(label?: string): string {
  return (label ?? "").trim();
}

function edgeSemanticSignature(edge: ReactFlowEdge): string {
  const controlPoints = edge.controlPoints ?? edge.data.controlPoints;
  const edgePathMode = edge.edgePathMode ?? edge.data.edgePathMode;
  const labelOffset = edge.labelOffset ?? edge.data.labelOffset;

  return JSON.stringify({
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
    type: edge.type,
    label: normalizeEdgeLabel(edge.label),
    kind: edge.data.kind,
    sourceAttr: edge.data.source,
    controlPoints: controlPoints ?? null,
    edgePathMode: edgePathMode ?? null,
    labelOffset: labelOffset ?? null,
  });
}

function nodeSemanticSignature(node: ReactFlowNode): string {
  return JSON.stringify({
    type: node.type,
    label: node.data.label,
    source: node.data.source,
    area_id: node.data.area_id ?? null,
    parentNode: node.parentNode ?? null,
    parentId: node.parentId ?? null,
    richtextContent: node.richtextContent ?? null,
    extent: node.extent ?? null,
  });
}

function positionSignature(node: ReactFlowNode): string {
  return `${node.position.x},${node.position.y}`;
}

/**
 * Remove campos voláteis do React Flow antes de comparar working tree vs publicado.
 */
export function normalizeFlowJsonForCompare(json: ReactFlowJson): ReactFlowJson {
  const nodes = json.nodes.map((node) => {
    const base: ReactFlowNode = {
      id: node.id,
      type: node.type,
      position: { x: node.position.x, y: node.position.y },
      data: { ...node.data },
    };
    if (node.parentNode) base.parentNode = node.parentNode;
    if (node.parentId) base.parentId = node.parentId;
    if (node.richtextContent !== undefined) base.richtextContent = node.richtextContent;
    if (node.extent !== undefined) base.extent = node.extent;
    if (node.draggable !== undefined) base.draggable = node.draggable;
    if (node.selectable !== undefined) base.selectable = node.selectable;
    return base;
  });

  const edges = json.edges.map((edge) => {
    const base: ReactFlowEdge = {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: edge.type,
      label: edge.label,
      data: { ...edge.data },
    };
    if (edge.sourceHandle != null) base.sourceHandle = edge.sourceHandle;
    if (edge.targetHandle != null) base.targetHandle = edge.targetHandle;
    if (edge.controlPoints !== undefined) base.controlPoints = edge.controlPoints;
    if (edge.edgePathMode !== undefined) base.edgePathMode = edge.edgePathMode;
    if (edge.labelOffset !== undefined) base.labelOffset = edge.labelOffset;
    if (edge.animated !== undefined) base.animated = edge.animated;
    return base;
  });

  return { version: json.version, nodes, edges };
}

function nodesDiffer(a: ReactFlowJson, b: ReactFlowJson): boolean {
  const mapA = new Map(a.nodes.map((n) => [n.id, n]));
  const mapB = new Map(b.nodes.map((n) => [n.id, n]));

  if (mapA.size !== mapB.size) return true;

  for (const [id, nodeA] of mapA) {
    const nodeB = mapB.get(id);
    if (!nodeB) return true;
    if (nodeSemanticSignature(nodeA) !== nodeSemanticSignature(nodeB)) return true;
    if (positionSignature(nodeA) !== positionSignature(nodeB)) return true;
  }

  return false;
}

function edgesDiffer(a: ReactFlowJson, b: ReactFlowJson): boolean {
  if (a.edges.length !== b.edges.length) return true;

  const mapA = new Map(a.edges.map((e) => [e.id, e]));
  const mapB = new Map(b.edges.map((e) => [e.id, e]));

  for (const [id, edgeA] of mapA) {
    const edgeB = mapB.get(id);
    if (!edgeB) return true;
    if (edgeSemanticSignature(edgeA) !== edgeSemanticSignature(edgeB)) return true;
  }

  return false;
}

/**
 * True quando o grafo editável difere semanticamente da versão publicada (HEAD).
 * Ignora jitter de layout RF (width/measured); posição de nó conta como edição.
 */
export function hasSemanticDiff(
  current: ReactFlowJson | null | undefined,
  published: ReactFlowJson | null | undefined
): boolean {
  if (!current || !published) return false;

  const normCurrent = normalizeFlowJsonForCompare(current);
  const normPublished = normalizeFlowJsonForCompare(published);

  return nodesDiffer(normCurrent, normPublished) || edgesDiffer(normCurrent, normPublished);
}

/** @internal — exposto para testes de campos voláteis ignorados na serialização. */
export function stripNodeVolatileFields(
  node: ReactFlowNode & Record<string, unknown>
): ReactFlowNode {
  const out = { ...node } as ReactFlowNode & Record<string, unknown>;
  for (const key of NODE_VOLATILE_KEYS) {
    delete out[key];
  }
  return out as ReactFlowNode;
}
