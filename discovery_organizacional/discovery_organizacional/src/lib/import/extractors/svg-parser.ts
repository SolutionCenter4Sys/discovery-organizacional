/**
 * Parser SVG Miro → ImportGraph.
 * Classificação BPM fica no normalizer (geometry-first) — apenas ImportNodeShape aqui.
 */
import { parseSync } from "svgson";
import type { INode } from "svgson";
import { parseDenseCard, stripHtml } from "../adapters/parse-dense-card";
import type { ImportEdge, ImportGraph, ImportNode } from "../types";
import {
  bboxFromAttrs,
  buildImportEdge,
  hasArrowMarker,
  parseLineEndpoints,
  resolveEdgeEndpoints,
  snapTolerancePx,
  type ViewBox,
} from "./svg-connectors";
import { assertSvgBufferSize, sanitizeSvgForParse } from "./svg-sanitize";
import { classifySvgElement, isShapeTag } from "./svg-shapes";

export interface ParseStats {
  attemptedConnectors: number;
  resolvedConnectors: number;
}

export interface SvgParseResult {
  graph: ImportGraph;
  attemptedConnectors: number;
  resolvedConnectors: number;
}

function parseViewBox(root: INode): ViewBox {
  const vb = root.attributes.viewBox ?? root.attributes.viewbox;
  if (vb) {
    const parts = vb.split(/[\s,]+/).map(Number);
    const [x, y, w, h] = parts;
    if (w > 0 && h > 0) return { x: x ?? 0, y: y ?? 0, width: w, height: h };
  }
  const w = Number(root.attributes.width) || 1000;
  const h = Number(root.attributes.height) || 1000;
  return { x: 0, y: 0, width: w, height: h };
}

function findShapeElement(group: INode): INode | null {
  let fallback: INode | null = null;
  for (const child of group.children ?? []) {
    if (child.type === "element" && isShapeTag(child.name)) {
      if (child.name === "foreignObject") return child;
      if (!fallback) fallback = child;
    }
  }
  return fallback;
}

function extractLabel(group: INode): string {
  for (const child of group.children ?? []) {
    if (child.type === "element" && child.name === "text") {
      const textChild = child.children?.find((c) => c.type === "text");
      if (textChild?.value?.trim()) return textChild.value.trim();
    }
    if (child.type === "element" && (child.name === "foreignObject" || child.name === "foreignobject")) {
      const text = extractForeignObjectText(child);
      if (text) return stripHtml(text);
    }
  }
  return "Sem título";
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

function extractForeignObjectText(node: INode): string | undefined {
  const texts: string[] = [];
  const walk = (n: INode) => {
    if (n.type === "text" && n.value) texts.push(n.value);
    for (const ch of n.children ?? []) walk(ch);
  };
  walk(node);
  const plain = decodeBasicEntities(texts.join(""))
    .replace(/\s+/g, " ")
    .trim();
  return plain || undefined;
}

function shapeGroupToImportNode(
  group: INode,
  index: number,
  warnings: string[]
): ImportNode | null {
  const shapeEl = findShapeElement(group);
  if (!shapeEl) return null;

  const attrs = shapeEl.attributes ?? {};
  const points = attrs.points ?? attrs.d;
  const shape = classifySvgElement(shapeEl.name, attrs, points);
  const label = extractLabel(group);
  const bbox = bboxFromAttrs(attrs);

  const node: ImportNode = {
    id: `svg-n-${index}`,
    label,
    shape,
    bbox,
  };

  if (shapeEl.name === "foreignObject" || shapeEl.name === "foreignobject") {
    const plain = extractForeignObjectText(shapeEl);
    if (plain) {
      node.rawHtml = plain;
      node.shape = "card";
      const parsed = parseDenseCard(plain);
      if (parsed.responsavel) node.responsavel = parsed.responsavel;
      if (parsed.systems) node.systems = parsed.systems;
    }
  }

  if (shape === "unknown") {
    warnings.push(`Nó ${node.id}: forma SVG não reconhecida.`);
  }

  return node;
}

function collectShapeGroups(ast: INode): INode[] {
  const groups: INode[] = [];
  const walk = (node: INode) => {
    if (node.type !== "element") return;
    if (node.name === "g" && findShapeElement(node)) {
      groups.push(node);
      return;
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(ast);
  return groups;
}

function collectFlatShapes(ast: INode): INode[] {
  const shapes: INode[] = [];
  const walk = (node: INode) => {
    if (node.type !== "element") return;
    if (isShapeTag(node.name)) {
      shapes.push({
        ...node,
        name: "g",
        children: [node, ...(node.children ?? [])],
      } as INode);
      return;
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(ast);
  return shapes;
}

function collectDefsMarkers(ast: INode): Set<string> {
  const ids = new Set<string>();
  const walk = (node: INode) => {
    if (node.type !== "element") return;
    if (node.name === "defs") {
      for (const child of node.children ?? []) {
        if (child.type === "element" && child.name === "marker") {
          const id = child.attributes?.id;
          if (id) ids.add(id);
        }
      }
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(ast);
  return ids;
}

function extractMarkerConnectors(
  ast: INode,
  nodes: ImportNode[],
  viewBox: ViewBox,
  warnings: string[]
): { edges: ImportEdge[]; attempted: number; resolved: number } {
  const markerIds = collectDefsMarkers(ast);
  const tolerance = snapTolerancePx(viewBox);
  const edges: ImportEdge[] = [];
  let attempted = 0;
  let resolved = 0;
  let edgeIndex = 0;

  const walk = (node: INode) => {
    if (node.type !== "element") return;
    const tag = node.name.toLowerCase();
    if (tag === "line" || tag === "path") {
      const attrs = node.attributes ?? {};
      if (!hasArrowMarker(attrs, markerIds)) {
        for (const child of node.children ?? []) walk(child);
        return;
      }
      attempted++;
      const endpoints = parseLineEndpoints(attrs);
      if (!endpoints) {
        for (const child of node.children ?? []) walk(child);
        return;
      }
      const resolvedEndpoints = resolveEdgeEndpoints(
        endpoints.x1,
        endpoints.y1,
        endpoints.x2,
        endpoints.y2,
        nodes,
        tolerance,
        warnings
      );
      if (resolvedEndpoints) {
        resolved++;
        edges.push(
          buildImportEdge(`svg-e-${edgeIndex++}`, resolvedEndpoints, attrs)
        );
      }
    }
    for (const child of node.children ?? []) walk(child);
  };

  walk(ast);
  return { edges, attempted, resolved };
}

export function parseMiroSvgWithStats(svgBuffer: Buffer): SvgParseResult {
  assertSvgBufferSize(svgBuffer);
  const warnings: string[] = [];
  const raw = sanitizeSvgForParse(svgBuffer.toString("utf8"));
  const ast = parseSync(raw, { camelcase: false });

  const viewBox = parseViewBox(ast);
  const shapeGroups = collectShapeGroups(ast);
  const flatShapes =
    shapeGroups.length === 0 ? collectFlatShapes(ast) : shapeGroups;

  const nodes = flatShapes
    .map((g, i) => shapeGroupToImportNode(g, i, warnings))
    .filter((n): n is ImportNode => n !== null);

  const { edges, attempted, resolved } = extractMarkerConnectors(
    ast,
    nodes,
    viewBox,
    warnings
  );

  return {
    graph: {
      nodes,
      edges,
      method: "svg-parser",
      warnings,
    },
    attemptedConnectors: attempted,
    resolvedConnectors: resolved,
  };
}

export function parseMiroSvg(svgBuffer: Buffer): ImportGraph {
  return parseMiroSvgWithStats(svgBuffer).graph;
}
