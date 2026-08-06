import type {
  FlowEdgeData,
  FlowNodeData,
  FlowNodeType,
  ReactFlowEdge,
  ReactFlowNode,
} from "@/types";
import type { ReactNode } from "react";
import {
  defaultMarkerEnd,
  fromEdgeMarkerJson,
  toEdgeMarkerJson,
} from "./marker-utils";
import { hydrateEdgesWithDefaultHandles } from "./infer-edge-handles";
import { normalizeConnectionHandle } from "./normalize-connection-handle";
import type { Edge, EdgeMarker, Node } from "@xyflow/react";

/** Subconjunto estrutural de Node RF — evita import runtime de @xyflow/react em testes node. */
export interface RfNodeLike {
  id: string;
  type?: string;
  position: { x: number; y: number };
  width?: number;
  height?: number;
  data: Record<string, unknown>;
  parentId?: string;
  extent?: "parent" | [[number, number], [number, number]] | null;
}

/** Node RF do canvas — `data` opcional no tipo do @xyflow/react. */
export type RfNodeInput = Omit<RfNodeLike, "data"> & {
  data?: Record<string, unknown>;
};

/** Subconjunto estrutural de Edge RF — compatível com Connection/onConnect do canvas. */
export interface RfEdgeLike {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  type?: string;
  label?: ReactNode;
  animated?: boolean;
  data: Record<string, unknown>;
  markerEnd?: EdgeMarker;
}

/** Edge RF do canvas — `data` opcional no tipo do @xyflow/react. */
export type RfEdgeInput = Omit<RfEdgeLike, "data" | "markerEnd"> & {
  data?: Record<string, unknown>;
  markerEnd?: EdgeMarker | string | null;
};

/** Remove campos efêmeros de UI (prefixo `__`) antes de persistir no JSON. */
export function stripUiEphemeralFields(
  data: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith("__")) {
      out[key] = value;
    }
  }
  return out;
}

export function toRfNodes(
  src: ReactFlowNode[],
  commentsCountByNode?: Record<string, number>
): Node[] {
  return src.map((n) => ({
    id: n.id,
    type: n.type,
    position: n.position,
    parentId: n.parentNode ?? n.parentId,
    width: n.width,
    height: n.height,
    ...(n.extent !== undefined ? { extent: n.extent } : {}),
    data: {
      ...n.data,
      ...(n.richtextContent !== undefined
        ? { richtextContent: n.richtextContent }
        : {}),
      __commentsCount: commentsCountByNode?.[n.id] ?? 0,
    } as unknown as Record<string, unknown>,
  })) as Node[];
}

export function toRfEdges(
  src: ReactFlowEdge[],
  nodes?: ReactFlowNode[]
): Edge[] {
  const hydrated =
    nodes && nodes.length > 0
      ? hydrateEdgesWithDefaultHandles(nodes, src)
      : src;

  return hydrated.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: normalizeConnectionHandle(e.sourceHandle, "source"),
    targetHandle: normalizeConnectionHandle(e.targetHandle, "target"),
    type: e.type,
    label: e.label,
    animated: e.animated,
    data: {
      ...(e.data as unknown as Record<string, unknown>),
      ...(e.controlPoints !== undefined ? { controlPoints: e.controlPoints } : {}),
      ...(e.edgePathMode !== undefined ? { edgePathMode: e.edgePathMode } : {}),
      ...(e.labelOffset !== undefined ? { labelOffset: e.labelOffset } : {}),
    },
    markerEnd:
      e.markerEnd === null
        ? null
        : fromEdgeMarkerJson(e.markerEnd) ?? defaultMarkerEnd(),
    labelStyle: {
      fontSize: 11,
      fontWeight: 500,
      fill: "rgb(var(--c-text))",
    },
    labelBgStyle: {
      fill: "rgb(var(--c-bg))",
      fillOpacity: 0.85,
    },
    labelBgPadding: [4, 2],
    labelBgBorderRadius: 4,
    style:
      e.data.kind === "exception"
        ? { stroke: "var(--flow-edge-exception)", strokeDasharray: "5 5" }
        : { stroke: "var(--flow-edge-default)" },
  })) as Edge[];
}

export function toFlowNode(n: RfNodeInput): ReactFlowNode {
  const d = (n.data ?? {}) as unknown as FlowNodeData & {
    __commentsCount?: number;
    richtextContent?: string;
  };
  const { __commentsCount, richtextContent, ...rest } = d;
  void __commentsCount;
  const parentId = n.parentId;
  const base: ReactFlowNode = {
    id: n.id,
    type: (n.type ?? "action") as FlowNodeType,
    position: n.position,
    parentNode: parentId,
    ...(parentId ? { parentId } : {}),
    width: typeof n.width === "number" ? n.width : undefined,
    height: typeof n.height === "number" ? n.height : undefined,
    ...(n.extent != null ? { extent: n.extent } : {}),
    data: stripUiEphemeralFields(
      rest as unknown as Record<string, unknown>
    ) as unknown as FlowNodeData,
  };
  if (typeof richtextContent === "string") {
    base.richtextContent = richtextContent;
  }
  return base;
}

export function toFlowEdge(e: RfEdgeInput): ReactFlowEdge {
  const raw = (e.data as unknown as FlowEdgeData) ?? {
    source: "human",
    kind: "default",
  };
  const stripped = stripUiEphemeralFields(
    raw as unknown as Record<string, unknown>
  ) as unknown as FlowEdgeData;
  const controlPoints = stripped.controlPoints;
  const edgePathMode = stripped.edgePathMode;
  const labelOffset = stripped.labelOffset;
  const { labelOffset: _labelOffsetInData, ...data } = stripped;
  void _labelOffsetInData;
  const markerJson =
    e.markerEnd === null
      ? null
      : typeof e.markerEnd === "string"
        ? e.markerEnd
        : toEdgeMarkerJson(e.markerEnd);
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? undefined,
    targetHandle: e.targetHandle ?? undefined,
    type: (e.type ?? "smoothstep") as ReactFlowEdge["type"],
    label: typeof e.label === "string" ? e.label : undefined,
    animated: Boolean(e.animated),
    data,
    ...(controlPoints !== undefined ? { controlPoints } : {}),
    ...(edgePathMode !== undefined && edgePathMode !== "custom"
      ? { edgePathMode }
      : {}),
    ...(labelOffset !== undefined ? { labelOffset } : {}),
    ...(markerJson !== undefined
      ? { markerEnd: markerJson === null ? null : markerJson }
      : {}),
  };
}
