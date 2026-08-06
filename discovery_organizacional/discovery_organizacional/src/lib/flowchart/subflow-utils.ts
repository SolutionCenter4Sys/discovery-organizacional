import type { ReactFlowEdge, ReactFlowNode } from "@/types/flowchart";

const DEFAULT_SUBPROCESS_WIDTH = 420;
const DEFAULT_SUBPROCESS_HEIGHT = 300;

function parentIdOf(node: ReactFlowNode): string | undefined {
  return node.parentId ?? node.parentNode;
}

function absolutePosition(
  node: ReactFlowNode,
  nodesById: Map<string, ReactFlowNode>
): { x: number; y: number } {
  let x = node.position.x;
  let y = node.position.y;
  let parentId = parentIdOf(node);
  const visited = new Set<string>();
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = nodesById.get(parentId);
    if (!parent) break;
    x += parent.position.x;
    y += parent.position.y;
    parentId = parentIdOf(parent);
  }
  return { x, y };
}

/** Centro absoluto do nó no canvas (para drop-in-container). */
export function nodeAbsoluteCenter(
  node: ReactFlowNode,
  nodes: ReactFlowNode[]
): { x: number; y: number } {
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  const abs = absolutePosition(node, nodesById);
  const w = node.width ?? DEFAULT_SUBPROCESS_WIDTH;
  const h = node.height ?? DEFAULT_SUBPROCESS_HEIGHT;
  return { x: abs.x + w / 2, y: abs.y + h / 2 };
}

/** Posição absoluta top-left do nó. */
export function nodeAbsolutePosition(
  node: ReactFlowNode,
  nodes: ReactFlowNode[]
): { x: number; y: number } {
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  return absolutePosition(node, nodesById);
}

/** RF exige pais antes dos filhos no array nodes. DFS estável. */
export function sortNodesParentsFirst(nodes: ReactFlowNode[]): ReactFlowNode[] {
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  const childrenByParent = new Map<string, ReactFlowNode[]>();

  for (const node of nodes) {
    const pid = parentIdOf(node);
    if (pid && nodesById.has(pid)) {
      const list = childrenByParent.get(pid) ?? [];
      list.push(node);
      childrenByParent.set(pid, list);
    }
  }

  const roots = nodes.filter((n) => {
    const pid = parentIdOf(n);
    return !pid || !nodesById.has(pid);
  });

  const out: ReactFlowNode[] = [];
  const visit = (node: ReactFlowNode) => {
    out.push(node);
    const kids = childrenByParent.get(node.id) ?? [];
    for (const child of kids) visit(child);
  };

  for (const root of roots) {
    if (!out.some((n) => n.id === root.id)) visit(root);
  }

  return out;
}

export function findSubflowParentAt(
  point: { x: number; y: number },
  nodes: ReactFlowNode[],
  selfId: string
): ReactFlowNode | null {
  const candidates = nodes.filter(
    (n) => n.type === "subprocess" && n.id !== selfId
  );

  for (let i = candidates.length - 1; i >= 0; i--) {
    const node = candidates[i]!;
    const nodesById = new Map(nodes.map((n) => [n.id, n]));
    const abs = absolutePosition(node, nodesById);
    const w = node.width ?? DEFAULT_SUBPROCESS_WIDTH;
    const h = node.height ?? DEFAULT_SUBPROCESS_HEIGHT;
    if (
      point.x >= abs.x &&
      point.x <= abs.x + w &&
      point.y >= abs.y &&
      point.y <= abs.y + h
    ) {
      return node;
    }
  }

  return null;
}

/** Nós que podem ser filhos de um subprocesso (não lane / não subprocesso). */
export function isSubflowChildEligible(node: ReactFlowNode): boolean {
  return node.type !== "lane" && node.type !== "subprocess";
}

function pointInSubprocess(
  point: { x: number; y: number },
  subprocess: ReactFlowNode,
  nodes: ReactFlowNode[]
): boolean {
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  const abs = absolutePosition(subprocess, nodesById);
  const w = subprocess.width ?? DEFAULT_SUBPROCESS_WIDTH;
  const h = subprocess.height ?? DEFAULT_SUBPROCESS_HEIGHT;
  return (
    point.x >= abs.x &&
    point.x <= abs.x + w &&
    point.y >= abs.y &&
    point.y <= abs.y + h
  );
}

export function assignParentAtPoint(
  child: ReactFlowNode,
  parent: ReactFlowNode,
  absolutePositionPoint: { x: number; y: number }
): ReactFlowNode {
  const { extent: _extent, ...rest } = child;
  void _extent;
  return {
    ...rest,
    parentNode: parent.id,
    parentId: parent.id,
    position: {
      x: absolutePositionPoint.x - parent.position.x,
      y: absolutePositionPoint.y - parent.position.y,
    },
  };
}

/**
 * Após mover um subprocesso: reparenta elegíveis cujo centro cai no bbox
 * e unparenta filhos cujo centro saiu — lógica de “seleção em grupo”.
 */
export function syncSubflowMembership(
  nodes: ReactFlowNode[],
  subprocessId: string
): { nodes: ReactFlowNode[]; changed: boolean } {
  const subprocess = nodes.find((n) => n.id === subprocessId);
  if (!subprocess || subprocess.type !== "subprocess") {
    return { nodes, changed: false };
  }

  let result = nodes;
  let changed = false;

  for (const node of nodes) {
    if (node.id === subprocessId) continue;
    if (!isSubflowChildEligible(node)) continue;

    const current = result.find((n) => n.id === node.id);
    if (!current) continue;

    const center = nodeAbsoluteCenter(current, result);
    const inside = pointInSubprocess(center, subprocess, result);
    const currentParentId = parentIdOf(current);

    if (inside) {
      if (currentParentId !== subprocessId) {
        result = result.map((n) =>
          n.id === current.id
            ? assignParentAtPoint(n, subprocess, center)
            : n
        );
        changed = true;
      } else {
        // Garante que filhos legados percam extent: "parent"
        if (current.extent != null) {
          const { extent: _e, ...rest } = current;
          void _e;
          result = result.map((n) => (n.id === current.id ? rest : n));
          changed = true;
        }
      }
    } else if (currentParentId === subprocessId) {
      const parentAbs = nodeAbsolutePosition(subprocess, result);
      result = result.map((n) =>
        n.id === current.id ? clearParent(n, parentAbs) : n
      );
      changed = true;
    }
  }

  if (!changed) return { nodes, changed: false };
  return { nodes: sortNodesParentsFirst(result), changed: true };
}

export function clearParent(
  child: ReactFlowNode,
  parentAbsolute: { x: number; y: number }
): ReactFlowNode {
  const { parentNode: _pn, parentId: _pi, extent: _ex, ...rest } = child;
  void _pn;
  void _pi;
  void _ex;
  return {
    ...rest,
    position: {
      x: child.position.x + parentAbsolute.x,
      y: child.position.y + parentAbsolute.y,
    },
  };
}

export function collectDescendantIds(
  parentId: string,
  nodes: ReactFlowNode[]
): string[] {
  const out = new Set<string>();
  const queue = [parentId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const node of nodes) {
      if (parentIdOf(node) === current && node.id !== parentId) {
        if (!out.has(node.id)) {
          out.add(node.id);
          queue.push(node.id);
        }
      }
    }
  }

  return [...out];
}

export function cloneSubflowSubtree(
  rootId: string,
  nodes: ReactFlowNode[],
  edges: ReactFlowEdge[],
  idFactory?: (oldId: string, index: number) => string
): { nodes: ReactFlowNode[]; edges: ReactFlowEdge[] } {
  const descendantIds = collectDescendantIds(rootId, nodes);
  const subtreeIds = new Set([rootId, ...descendantIds]);
  const subtreeNodes = nodes.filter((n) => subtreeIds.has(n.id));

  const idMap = new Map<string, string>();
  subtreeNodes.forEach((n, i) => {
    idMap.set(n.id, idFactory?.(n.id, i) ?? `n-${Date.now()}-${i}`);
  });

  const clonedNodes = subtreeNodes.map((node) => {
    const newId = idMap.get(node.id)!;
    const pid = parentIdOf(node);
    const mappedParent = pid && idMap.has(pid) ? idMap.get(pid) : undefined;
    const isRoot = node.id === rootId;
    return {
      ...node,
      id: newId,
      ...(isRoot
        ? { parentNode: undefined, parentId: undefined, extent: undefined }
        : {
            parentNode: mappedParent,
            parentId: mappedParent,
          }),
    };
  });

  const clonedEdges = edges
    .filter((e) => subtreeIds.has(e.source) && subtreeIds.has(e.target))
    .map((edge, i) => ({
      ...edge,
      id: `e-${idMap.get(edge.source)}-${idMap.get(edge.target)}-${i}`,
      source: idMap.get(edge.source)!,
      target: idMap.get(edge.target)!,
    }));

  return {
    nodes: sortNodesParentsFirst(clonedNodes),
    edges: clonedEdges,
  };
}
