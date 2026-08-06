/**
 * Classificação geometry-first (GRPH-03): shape determina FlowNodeType;
 * labels são ignorados. Ovais resolvem start/end por topologia do grafo.
 */
import type { FlowNodeType } from "@/types";
import { computeDegrees } from "../fidelity/graph-topology";
import type { ImportEdge, ImportNode, ImportNodeShape } from "../types";

/** Marcador interno para shapes terminais (ellipse) antes da resolução topológica. */
const TERMINAL = "terminal" as const;

type ShapeBaseType = FlowNodeType | typeof TERMINAL;

function shapeToBaseType(shape: ImportNodeShape): ShapeBaseType {
  switch (shape) {
    case "rhombus":
      return "decision";
    case "rectangle":
    case "sticky":
      return "action";
    case "ellipse":
      return TERMINAL;
    case "card":
      return "denseCard";
    case "parallelogram":
    case "cloud":
      return "system";
    case "trapezoid":
      return "data";
    case "unknown":
      return "action";
    default: {
      const exhaustive: never = shape;
      void exhaustive;
      return "action";
    }
  }
}

/**
 * Classifica shape → FlowNodeType ignorando o label (parâmetro reservado para API estável).
 * Ellipses retornam `start` como fallback quando a topologia não está disponível.
 */
export function classifyShapeToFlowType(
  shape: ImportNodeShape,
  _label: string
): FlowNodeType {
  const base = shapeToBaseType(shape);
  if (base === TERMINAL) return "start";
  return base;
}

/**
 * Resolve start/end para todos os nós ellipse do grafo em lote.
 */
function resolveEllipseTypes(
  ellipseNodes: ImportNode[],
  allNodes: ImportNode[],
  edges: ImportEdge[]
): Map<string, FlowNodeType> {
  const result = new Map<string, FlowNodeType>();
  if (ellipseNodes.length === 0) return result;

  const nodeIds = new Set(allNodes.map((n) => n.id));
  const { inDegree, outDegree } = computeDegrees(nodeIds, edges);

  const getIn = (id: string) => inDegree.get(id) ?? 0;
  const getOut = (id: string) => outDegree.get(id) ?? 0;

  if (ellipseNodes.length === 1) {
    const n = ellipseNodes[0];
    if (getOut(n.id) === 0 && getIn(n.id) >= 1) {
      result.set(n.id, "end");
    } else {
      result.set(n.id, "start");
    }
    return result;
  }

  const startCandidates = ellipseNodes.filter(
    (n) => getIn(n.id) === 0 && getOut(n.id) >= 1
  );
  const endCandidates = ellipseNodes.filter(
    (n) => getOut(n.id) === 0 && getIn(n.id) >= 1
  );

  for (const n of endCandidates) {
    result.set(n.id, "end");
  }

  if (startCandidates.length >= 2) {
    const sorted = [...startCandidates].sort(
      (a, b) => (a.bbox?.x ?? 0) - (b.bbox?.x ?? 0)
    );
    result.set(sorted[0].id, "start");
  } else if (startCandidates.length === 1) {
    result.set(startCandidates[0].id, "start");
  }

  for (const n of ellipseNodes) {
    if (result.has(n.id)) continue;
    if (getOut(n.id) === 0 && getIn(n.id) >= 1) {
      result.set(n.id, "end");
    } else {
      result.set(n.id, "start");
    }
  }

  return result;
}

/** Avisos acumulados na última chamada a classifyGraphNodes (ex.: shape unknown). */
let lastClassificationWarnings: string[] = [];

export function getLastClassificationWarnings(): readonly string[] {
  return lastClassificationWarnings;
}

/**
 * Classifica todos os nós do grafo. Ellipses passam por segunda passada topológica.
 */
export function classifyGraphNodes(
  nodes: ImportNode[],
  edges: ImportEdge[]
): Map<string, FlowNodeType> {
  lastClassificationWarnings = [];
  const result = new Map<string, FlowNodeType>();
  const ellipseNodes = nodes.filter((n) => n.shape === "ellipse");
  const ellipseTypes = resolveEllipseTypes(ellipseNodes, nodes, edges);

  for (const node of nodes) {
    if (node.shape === "unknown") {
      lastClassificationWarnings.push(
        `Shape desconhecido no nó "${node.id}" — classificado como action`
      );
    }

    if (node.shape === "ellipse") {
      result.set(node.id, ellipseTypes.get(node.id) ?? "start");
    } else {
      result.set(node.id, classifyShapeToFlowType(node.shape, node.label));
    }
  }

  return result;
}
