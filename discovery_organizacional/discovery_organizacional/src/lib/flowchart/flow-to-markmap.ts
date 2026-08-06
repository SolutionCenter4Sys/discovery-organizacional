/**
 * Conversor `ReactFlowJson` → Markdown compatível com `markmap-lib`
 * (Feature 02.05 — Mapa Mental).
 *
 * Estratégia:
 *  - DFS a partir do(s) nó(s) `start`. Caso não haja `start`, usamos qualquer
 *    nó sem aresta de entrada como raiz; se ainda assim não houver, cai num
 *    nó arbitrário com aviso.
 *  - Ciclos são cortados (cada nó aparece no máximo uma vez na hierarquia);
 *    aparições subsequentes viram folha "↩ ver fluxograma" para sinalizar
 *    que existe ramificação cíclica não representada.
 *  - Edges com label viram um marcador entre parênteses no item filho.
 *  - Decisões com múltiplas saídas geram bifurcações nativas da árvore.
 *
 * Saída é um Markdown sem frontmatter — `markmap-view` lida tanto com ou sem.
 * Aqui usamos cabeçalho `# <titulo>` como raiz e listas bullets para o resto.
 */

import type { FlowNodeType, ReactFlowEdge, ReactFlowJson, ReactFlowNode } from "@/types";

interface BuildMarkdownOptions {
  title?: string;
}

const NODE_TYPE_ICON: Record<FlowNodeType, string> = {
  start: "▶",
  end: "■",
  action: "•",
  decision: "◆",
  subprocess: "▦",
  system: "⚙",
  data: "▱",
  denseCard: "▦",
  lane: "≡",
};

interface AdjacencyEntry {
  node: ReactFlowNode;
  outgoing: Array<{ target: string; edge: ReactFlowEdge }>;
  incomingCount: number;
}

function buildAdjacency(json: ReactFlowJson): Map<string, AdjacencyEntry> {
  const map = new Map<string, AdjacencyEntry>();
  for (const n of json.nodes) {
    if (n.type === "lane") continue; // lanes são containers visuais, ignoradas no mapa mental
    map.set(n.id, { node: n, outgoing: [], incomingCount: 0 });
  }
  for (const e of json.edges) {
    const src = map.get(e.source);
    const tgt = map.get(e.target);
    if (!src || !tgt) continue;
    src.outgoing.push({ target: e.target, edge: e });
    tgt.incomingCount += 1;
  }
  return map;
}

function pickRoots(adjacency: Map<string, AdjacencyEntry>): string[] {
  const starts = Array.from(adjacency.values())
    .filter((e) => e.node.type === "start")
    .map((e) => e.node.id);
  if (starts.length > 0) return starts;

  const sources = Array.from(adjacency.values())
    .filter((e) => e.incomingCount === 0)
    .map((e) => e.node.id);
  if (sources.length > 0) return sources;

  const first = adjacency.values().next().value;
  return first ? [first.node.id] : [];
}

function escapeLabel(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function formatNodeLabel(node: ReactFlowNode): string {
  const icon = NODE_TYPE_ICON[node.type] ?? "•";
  const base = escapeLabel(node.data.label || node.id);
  return `${icon} ${base}`;
}

function formatChildLabel(node: ReactFlowNode, edge: ReactFlowEdge): string {
  const base = formatNodeLabel(node);
  const edgeLabel = escapeLabel(edge.label ?? edge.data?.label ?? "");
  if (!edgeLabel) return base;
  return `${base} *(${edgeLabel})*`;
}

/**
 * Render DFS recursivo. `visited` é mutado para evitar ciclos no mesmo ramo.
 */
function renderSubtree(
  nodeId: string,
  adjacency: Map<string, AdjacencyEntry>,
  visited: Set<string>,
  depth: number,
  edgeIn: ReactFlowEdge | null,
  lines: string[]
): void {
  const entry = adjacency.get(nodeId);
  if (!entry) return;

  const indent = "  ".repeat(depth);
  const label = edgeIn
    ? formatChildLabel(entry.node, edgeIn)
    : formatNodeLabel(entry.node);

  if (visited.has(nodeId)) {
    lines.push(`${indent}- ${label} _↩ já presente no fluxo_`);
    return;
  }

  lines.push(`${indent}- ${label}`);
  visited.add(nodeId);

  // Ordena para determinismo (estável por target id)
  const outgoing = [...entry.outgoing].sort((a, b) =>
    a.target.localeCompare(b.target)
  );

  for (const out of outgoing) {
    renderSubtree(out.target, adjacency, visited, depth + 1, out.edge, lines);
  }
}

export function flowToMarkmap(
  json: ReactFlowJson,
  options: BuildMarkdownOptions = {}
): string {
  if (!json.nodes.length) {
    return "# Mapa mental\n\n_Fluxograma sem nós._";
  }

  const adjacency = buildAdjacency(json);
  if (adjacency.size === 0) {
    return "# Mapa mental\n\n_Fluxograma só com lanes._";
  }

  const roots = pickRoots(adjacency);
  if (roots.length === 0) return "# Mapa mental\n\n_Sem nó raiz disponível._";

  const title = options.title ?? "Mapa mental do fluxo";
  const lines: string[] = [`# ${title}`, ""];

  // Cada raiz recebe DFS isolado (visited compartilhado entre raízes para
  // evitar imprimir o mesmo subgrafo várias vezes).
  const visited = new Set<string>();
  for (const root of roots) {
    renderSubtree(root, adjacency, visited, 0, null, lines);
  }

  // Nós isolados (sem incoming nem outgoing, não capturados pelas raízes) viram
  // folhas avulsas no topo da árvore.
  for (const [id, entry] of adjacency) {
    if (visited.has(id)) continue;
    if (entry.outgoing.length === 0 && entry.incomingCount === 0) {
      lines.push(`- ${formatNodeLabel(entry.node)}`);
      visited.add(id);
    }
  }

  return lines.join("\n");
}
