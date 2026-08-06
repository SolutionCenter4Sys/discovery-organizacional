import type {
  FlowEdgeData,
  FlowNodeData,
  FlowNodeType,
  ReactFlowEdge,
  ReactFlowEdgeType,
  ReactFlowJson,
  ReactFlowNode,
  SourceAttribution,
} from "@/types/flowchart";

export const CURRENT_REACTFLOW_JSON_VERSION = 2 as const;

const VALID_NODE_TYPES = new Set<FlowNodeType>([
  "start",
  "end",
  "action",
  "decision",
  "subprocess",
  "system",
  "data",
  "denseCard",
  "lane",
]);

const VALID_EDGE_TYPES = new Set<ReactFlowEdgeType>([
  "smoothstep",
  "default",
  "bezier",
  "straight",
  "step",
]);

const DEFAULT_MARKER_END = {
  type: "arrowclosed",
  width: 16,
  height: 16,
} as const;

const VALID_SOURCES = new Set<SourceAttribution>([
  "human",
  "ai-generated",
  "ai-reviewed",
]);

const ACCENT_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asPositiveNumber(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value.filter((s): s is string => typeof s === "string" && s.trim() !== "");
  return out.length > 0 ? out : undefined;
}

function migrateAutomationGroup(raw: unknown): FlowNodeData["automation_group"] {
  if (!isRecord(raw)) return undefined;
  const result: NonNullable<FlowNodeData["automation_group"]> = {};
  const suggested = raw.suggested_pa;
  if (typeof suggested === "number" && Number.isFinite(suggested)) {
    result.suggested_pa = suggested;
  } else if (suggested === null) {
    result.suggested_pa = null;
  }
  if (raw.scope === "partial" || raw.scope === "full_block") {
    result.scope = raw.scope;
  }
  if (typeof raw.notes === "string") result.notes = raw.notes;
  if (raw.linked_process_id === null) {
    result.linked_process_id = null;
  } else if (typeof raw.linked_process_id === "string") {
    result.linked_process_id = raw.linked_process_id;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function migrateTransferFrequency(
  raw: unknown
): FlowEdgeData["transfer_frequency"] {
  if (!isRecord(raw)) return undefined;
  const period = raw.period;
  const count = asPositiveNumber(raw.count);
  if (
    count === undefined ||
    (period !== "hour" && period !== "day" && period !== "week")
  ) {
    return undefined;
  }
  return { count, period };
}

function migrateNodeData(data: unknown): FlowNodeData {
  const d = isRecord(data) ? data : {};
  const source = VALID_SOURCES.has(d.source as SourceAttribution)
    ? (d.source as SourceAttribution)
    : "human";

  const result: FlowNodeData = {
    label: asString(d.label),
    source,
  };

  if (typeof d.ai_run_id === "string") result.ai_run_id = d.ai_run_id;
  if (typeof d.ai_model === "string") result.ai_model = d.ai_model;
  if (typeof d.responsavel === "string") result.responsavel = d.responsavel;
  const responsibleIds = asStringArray(d.responsible_ids);
  if (responsibleIds) result.responsible_ids = responsibleIds;
  if (d.area_id === null || typeof d.area_id === "string") {
    result.area_id = d.area_id as string | null;
  }
  if (Array.isArray(d.systems)) {
    result.systems = d.systems.filter((s): s is string => typeof s === "string");
  }
  const systemIds = asStringArray(d.system_ids);
  if (systemIds) result.system_ids = systemIds;
  if (typeof d.raw === "string") result.raw = d.raw;

  const duration = asPositiveNumber(d.duration_minutes);
  if (duration !== undefined) result.duration_minutes = duration;
  const sla = asPositiveNumber(d.sla_minutes);
  if (sla !== undefined) result.sla_minutes = sla;

  const automationGroup = migrateAutomationGroup(d.automation_group);
  if (automationGroup) result.automation_group = automationGroup;

  if (
    typeof d.accent_color === "string" &&
    ACCENT_COLOR_PATTERN.test(d.accent_color)
  ) {
    result.accent_color = d.accent_color;
  }

  if (typeof d.show_transfer_animations === "boolean") {
    result.show_transfer_animations = d.show_transfer_animations;
  }

  return result;
}

function migrateNode(raw: unknown): ReactFlowNode {
  const n = isRecord(raw) ? raw : {};
  const type = VALID_NODE_TYPES.has(n.type as FlowNodeType)
    ? (n.type as FlowNodeType)
    : "action";

  const pos = isRecord(n.position) ? n.position : {};
  const parentNode =
    asString(n.parentNode) || asString(n.parentId) || undefined;

  const result: ReactFlowNode = {
    id: asString(n.id),
    type,
    position: {
      x: typeof pos.x === "number" ? pos.x : 0,
      y: typeof pos.y === "number" ? pos.y : 0,
    },
    data: migrateNodeData(n.data),
  };

  if (parentNode) result.parentNode = parentNode;
  if (typeof n.richtextContent === "string") {
    result.richtextContent = n.richtextContent;
  }
  if (typeof n.width === "number") result.width = n.width;
  if (typeof n.height === "number") result.height = n.height;
  if (typeof n.draggable === "boolean") result.draggable = n.draggable;
  if (typeof n.selectable === "boolean") result.selectable = n.selectable;
  if (n.extent === "parent") {
    result.extent = "parent";
  } else if (
    Array.isArray(n.extent) &&
    n.extent.length === 2 &&
    Array.isArray(n.extent[0]) &&
    Array.isArray(n.extent[1])
  ) {
    const [[x0, y0], [x1, y1]] = n.extent as [
      [unknown, unknown],
      [unknown, unknown],
    ];
    if (
      typeof x0 === "number" &&
      typeof y0 === "number" &&
      typeof x1 === "number" &&
      typeof y1 === "number"
    ) {
      result.extent = [
        [x0, y0],
        [x1, y1],
      ];
    }
  }

  return result;
}

function migrateEdgeData(data: unknown): FlowEdgeData {
  if (!isRecord(data)) {
    return { source: "human", kind: "default" };
  }

  const source = VALID_SOURCES.has(data.source as SourceAttribution)
    ? (data.source as SourceAttribution)
    : "human";
  const kind = data.kind === "exception" ? "exception" : "default";

  const result: FlowEdgeData = { source, kind };
  if (typeof data.label === "string") result.label = data.label;
  if (typeof data.ai_run_id === "string") result.ai_run_id = data.ai_run_id;

  const transferFrequency = migrateTransferFrequency(data.transfer_frequency);
  if (transferFrequency) result.transfer_frequency = transferFrequency;
  if (typeof data.show_transfer_animation === "boolean") {
    result.show_transfer_animation = data.show_transfer_animation;
  }

  return result;
}

function migrateEdge(raw: unknown): ReactFlowEdge {
  const e = isRecord(raw) ? raw : {};
  const type = VALID_EDGE_TYPES.has(e.type as ReactFlowEdgeType)
    ? (e.type as ReactFlowEdgeType)
    : "smoothstep";

  const result: ReactFlowEdge = {
    id: asString(e.id),
    source: asString(e.source),
    target: asString(e.target),
    type,
    data: migrateEdgeData(e.data),
  };

  if (typeof e.label === "string") result.label = e.label;
  if (typeof e.animated === "boolean") result.animated = e.animated;
  if (typeof e.sourceHandle === "string") result.sourceHandle = e.sourceHandle;
  if (typeof e.targetHandle === "string") result.targetHandle = e.targetHandle;
  if (e.markerEnd === null) {
    result.markerEnd = null;
  } else if (e.markerEnd !== undefined) {
    const raw = e.markerEnd;
    if (typeof raw === "object" && !Array.isArray(raw)) {
      const m = raw as Record<string, unknown>;
      const type = asString(m.type, "arrowclosed").toLowerCase();
      if (type === "arrow" || type === "arrowclosed") {
        const marker: NonNullable<ReactFlowEdge["markerEnd"]> = {
          type,
          width:
            typeof m.width === "number"
              ? Math.min(32, Math.max(8, m.width))
              : DEFAULT_MARKER_END.width,
          height:
            typeof m.height === "number"
              ? Math.min(32, Math.max(8, m.height))
              : DEFAULT_MARKER_END.height,
        };
        if (typeof m.color === "string") {
          (marker as { color?: string }).color = m.color;
        }
        result.markerEnd = marker;
      } else {
        result.markerEnd = { ...DEFAULT_MARKER_END };
      }
    } else {
      result.markerEnd = { ...DEFAULT_MARKER_END };
    }
  } else {
    result.markerEnd = { ...DEFAULT_MARKER_END };
  }
  if (e.markerStart !== undefined) {
    result.markerStart = e.markerStart as ReactFlowEdge["markerStart"];
  }
  const edgeData = isRecord(e.data) ? e.data : {};
  const rawControlPoints =
    e.controlPoints ?? edgeData.controlPoints;
  if (Array.isArray(rawControlPoints)) {
    result.controlPoints = rawControlPoints.filter(
      (p): p is { x: number; y: number } =>
        isRecord(p) && typeof p.x === "number" && typeof p.y === "number"
    );
  }
  const rawEdgePathMode = e.edgePathMode ?? edgeData.edgePathMode;
  if (typeof rawEdgePathMode === "string") {
    result.edgePathMode = rawEdgePathMode as ReactFlowEdge["edgePathMode"];
  }
  const rawLabelOffset = e.labelOffset ?? edgeData.labelOffset;
  if (
    isRecord(rawLabelOffset) &&
    typeof rawLabelOffset.x === "number" &&
    typeof rawLabelOffset.y === "number" &&
    Number.isFinite(rawLabelOffset.x) &&
    Number.isFinite(rawLabelOffset.y)
  ) {
    result.labelOffset = { x: rawLabelOffset.x, y: rawLabelOffset.y };
  }

  return result;
}

/**
 * Normaliza JSON legado ou malformado para o schema v2 atual.
 * Nunca lança exceção — input inválido vira fluxo vazio.
 */
export function migrateReactFlowJson(input: unknown): ReactFlowJson {
  const raw = isRecord(input) ? input : {};

  const nodes = Array.isArray(raw.nodes)
    ? raw.nodes.map(migrateNode)
    : [];
  const edges = Array.isArray(raw.edges)
    ? raw.edges.map(migrateEdge)
    : [];

  const result: ReactFlowJson = {
    version: CURRENT_REACTFLOW_JSON_VERSION,
    nodes,
    edges,
  };

  if (isRecord(raw.viewport)) {
    const vp = raw.viewport;
    if (
      typeof vp.x === "number" &&
      typeof vp.y === "number" &&
      typeof vp.zoom === "number"
    ) {
      result.viewport = { x: vp.x, y: vp.y, zoom: vp.zoom };
    }
  }

  return result;
}
