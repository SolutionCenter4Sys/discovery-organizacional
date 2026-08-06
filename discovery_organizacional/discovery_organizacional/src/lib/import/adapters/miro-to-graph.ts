/**
 * Adapter Miro API → ImportGraph (GRPH-02).
 *
 * Extrai nós e arestas de items/connectors Miro sem classificar FlowNodeType —
 * isso fica no normalizer compartilhado (classifyGraphNodes + graphToReactFlow).
 */
import type { MiroItemRaw } from "@/lib/miro/client";
import type { ImportEdge, ImportGraph, ImportNode, ImportNodeShape } from "../types";
import { parseDenseCard, stripHtml } from "./parse-dense-card";

export interface MiroToGraphOptions {
  frameOrigin?: { x: number; y: number; width: number; height: number };
  boardId?: string;
  frameId?: string;
}

const MIRO_SHAPE_TO_IMPORT: Record<string, ImportNodeShape> = {
  rhombus: "rhombus",
  diamond: "rhombus",
  oval: "ellipse",
  ellipse: "ellipse",
  circle: "ellipse",
  round_rectangle: "rectangle",
  rectangle: "rectangle",
  square: "rectangle",
  parallelogram: "parallelogram",
  trapezoid: "trapezoid",
  cloud: "cloud",
};

function getLabel(item: MiroItemRaw): { label: string; rawHtml?: string } {
  const data = item.data ?? {};
  if (typeof data.title === "string" && data.title.trim()) {
    return { label: stripHtml(data.title), rawHtml: String(data.title) };
  }
  if (typeof data.content === "string" && data.content.trim()) {
    return { label: stripHtml(data.content), rawHtml: String(data.content) };
  }
  if (typeof data.description === "string" && data.description.trim()) {
    return {
      label: stripHtml(data.description),
      rawHtml: String(data.description),
    };
  }
  if (typeof data.text === "string" && data.text.trim()) {
    return { label: stripHtml(data.text), rawHtml: String(data.text) };
  }
  return { label: "Sem título" };
}

function mapMiroItemToImportNodeShape(item: MiroItemRaw): ImportNodeShape {
  if (item.type === "card" || item.type === "app_card") return "card";
  if (item.type === "sticky_note") return "sticky";
  if (item.type === "image") return "trapezoid";
  if (item.type === "shape") {
    const s = (item.data?.shape as string | undefined)?.toLowerCase();
    if (s && MIRO_SHAPE_TO_IMPORT[s]) return MIRO_SHAPE_TO_IMPORT[s];
    return "unknown";
  }
  if (item.type === "text") return "rectangle";
  return "unknown";
}

function connectorEndpoint(
  connector: MiroItemRaw,
  side: "start" | "end"
): string | null {
  if (side === "start") {
    return (
      ((connector as MiroItemRaw & { startItem?: { id: string } }).startItem
        ?.id ??
        (connector.data?.startItem as { id?: string } | undefined)?.id) ??
      null
    );
  }
  return (
    ((connector as MiroItemRaw & { endItem?: { id: string } }).endItem?.id ??
      (connector.data?.endItem as { id?: string } | undefined)?.id) ??
    null
  );
}

export function miroItemsToImportGraph(
  items: MiroItemRaw[],
  connectors: MiroItemRaw[],
  _options?: MiroToGraphOptions
): ImportGraph {
  const warnings: string[] = [];
  const filtered = items.filter((it) => it.type !== "frame");

  if (filtered.length === 0) {
    warnings.push("O frame escolhido não tem items.");
  }

  const nodes: ImportNode[] = filtered.map((item) => {
    const shape = mapMiroItemToImportNodeShape(item);
    const { label, rawHtml } = getLabel(item);
    const w = item.geometry?.width ?? 200;
    const h = item.geometry?.height ?? 80;
    const x = item.position?.x ?? 0;
    const y = item.position?.y ?? 0;

    const node: ImportNode = {
      id: item.id,
      label: label.slice(0, 120),
      shape,
      bbox: { x, y, width: w, height: h },
    };

    if (shape === "card" && rawHtml) {
      node.rawHtml = rawHtml;
      const parsed = parseDenseCard(rawHtml);
      if (parsed.responsavel) node.responsavel = parsed.responsavel;
      if (parsed.systems) node.systems = parsed.systems;
    }

    return node;
  });

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges: ImportEdge[] = [];

  for (const connector of connectors) {
    const startId = connectorEndpoint(connector, "start");
    const endId = connectorEndpoint(connector, "end");
    if (!startId || !endId) continue;
    if (!nodeIds.has(startId) || !nodeIds.has(endId)) continue;

    const captions = (
      (connector.data?.captions as Array<{ content?: string }>) ?? []
    )
      .map((cap) => (cap.content ? stripHtml(cap.content) : ""))
      .filter(Boolean);
    const label = captions[0];
    const isDashed =
      (connector.style?.strokeStyle as string | undefined)?.toLowerCase() ===
      "dashed";

    edges.push({
      id: connector.id,
      source: startId,
      target: endId,
      label,
      style: isDashed ? "dashed" : "solid",
    });
  }

  return {
    nodes,
    edges,
    method: "miro-api",
    warnings,
  };
}
