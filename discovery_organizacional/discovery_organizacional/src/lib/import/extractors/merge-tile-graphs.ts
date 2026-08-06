/**
 * Une saídas do agente de visão de múltiplos tiles em um único grafo.
 */
import type { VisionGraphLlmOutput } from "./vision-schema";
import type { TileRegion } from "./image-tiling";

export interface TileGraphResult {
  tileIndex: number;
  graph: VisionGraphLlmOutput;
  region: TileRegion;
}

const DEDUP_DISTANCE_PX = 80;

function nodeCenter(
  node: VisionGraphLlmOutput["nodes"][number],
  region: TileRegion
): { x: number; y: number } | null {
  if (!node.bbox) return null;
  return {
    x: region.x + node.bbox.x + node.bbox.width / 2,
    y: region.y + node.bbox.y + node.bbox.height / 2,
  };
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalizeLabel(label: string): string {
  return label.trim().toLowerCase();
}

/**
 * Mescla grafos de tiles, deduplicando nós sobrepostos e remapeando arestas.
 */
export function mergeTileGraphs(results: TileGraphResult[]): VisionGraphLlmOutput {
  if (results.length === 0) {
    return { nodes: [], edges: [] };
  }
  if (results.length === 1) {
    return offsetGraph(results[0]!.graph, results[0]!.region);
  }

  const idMap = new Map<string, string>();
  const mergedNodes: VisionGraphLlmOutput["nodes"] = [];

  for (const { graph, region } of results) {
    for (const node of graph.nodes) {
      const offsetNode = offsetNodeBbox(node, region);
      const center = nodeCenter(offsetNode, { x: 0, y: 0, width: 0, height: 0 });
      const labelKey = normalizeLabel(offsetNode.label);

      const canonicalId = offsetNode.id;
      if (labelKey && center) {
        const duplicate = mergedNodes.find((existing) => {
          if (normalizeLabel(existing.label) !== labelKey) return false;
          const existingCenter = nodeCenter(existing, {
            x: 0,
            y: 0,
            width: 0,
            height: 0,
          });
          if (!existingCenter) return false;
          return distance(center, existingCenter) <= DEDUP_DISTANCE_PX;
        });
        if (duplicate) {
          idMap.set(offsetNode.id, duplicate.id);
          continue;
        }
      }

      idMap.set(offsetNode.id, canonicalId);
      mergedNodes.push(offsetNode);
    }
  }

  const edgeKeys = new Set<string>();
  const mergedEdges: VisionGraphLlmOutput["edges"] = [];

  for (const { graph } of results) {
    for (const edge of graph.edges) {
      const source = idMap.get(edge.source) ?? edge.source;
      const target = idMap.get(edge.target) ?? edge.target;
      const key = `${source}|${target}|${edge.label ?? ""}|${edge.style ?? ""}`;
      if (edgeKeys.has(key)) continue;
      edgeKeys.add(key);
      mergedEdges.push({ ...edge, source, target });
    }
  }

  return { nodes: mergedNodes, edges: mergedEdges };
}

function offsetNodeBbox(
  node: VisionGraphLlmOutput["nodes"][number],
  region: TileRegion
): VisionGraphLlmOutput["nodes"][number] {
  if (!node.bbox) return { ...node };
  return {
    ...node,
    bbox: {
      x: region.x + node.bbox.x,
      y: region.y + node.bbox.y,
      width: node.bbox.width,
      height: node.bbox.height,
    },
  };
}

function offsetGraph(
  graph: VisionGraphLlmOutput,
  region: TileRegion
): VisionGraphLlmOutput {
  return {
    nodes: graph.nodes.map((n) => offsetNodeBbox(n, region)),
    edges: graph.edges,
  };
}
