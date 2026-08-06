/**
 * Remapeamento de seleção colada — IDs novos, offset +40 e edges internas.
 */

export interface ClipboardNode {
  id: string;
  selected?: boolean;
  position: { x: number; y: number };
  [key: string]: unknown;
}

export interface ClipboardEdge {
  id: string;
  source: string;
  target: string;
  selected?: boolean;
  [key: string]: unknown;
}

const PASTE_OFFSET = 40;

function defaultIdFactory(): string {
  return `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function remapPastedSelection(
  nodes: ClipboardNode[],
  edges: ClipboardEdge[],
  idFactory: () => string = defaultIdFactory
): { nodes: ClipboardNode[]; edges: ClipboardEdge[] } {
  const selectedIds = new Set(
    nodes.filter((n) => n.selected).map((n) => n.id)
  );
  if (selectedIds.size === 0) {
    return { nodes: [], edges: [] };
  }

  const idMap = new Map<string, string>();
  for (const id of selectedIds) {
    idMap.set(id, idFactory());
  }

  const pastedNodes = nodes
    .filter((n) => selectedIds.has(n.id))
    .map((n) => ({
      ...n,
      id: idMap.get(n.id)!,
      selected: true,
      position: {
        x: n.position.x + PASTE_OFFSET,
        y: n.position.y + PASTE_OFFSET,
      },
    }));

  const ts = Date.now();
  const pastedEdges = edges
    .filter(
      (e) => selectedIds.has(e.source) && selectedIds.has(e.target)
    )
    .map((e) => ({
      ...e,
      id: `e-${idMap.get(e.source)!}-${idMap.get(e.target)!}-${ts}`,
      source: idMap.get(e.source)!,
      target: idMap.get(e.target)!,
      selected: false,
    }));

  return { nodes: pastedNodes, edges: pastedEdges };
}
