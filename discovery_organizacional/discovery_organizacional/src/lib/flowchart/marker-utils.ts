import { MarkerType, type EdgeMarker } from "@xyflow/react";
import type { EdgeMarkerConfig } from "@/types/flowchart";

export type FlowMarkerPreset = "arrow" | "arrowclosed" | "none";

const VALID_MARKER_TYPES = new Set(["arrow", "arrowclosed"]);

const MIN_MARKER_SIZE = 8;
const MAX_MARKER_SIZE = 32;

export function defaultMarkerEnd(size = 16): EdgeMarker {
  return {
    type: MarkerType.ArrowClosed,
    width: size,
    height: size,
    color: "var(--flow-edge-marker)",
  };
}

export function toEdgeMarkerJson(
  marker: EdgeMarker | undefined | null
): EdgeMarkerConfig | undefined {
  if (!marker) return undefined;
  const type =
    typeof marker.type === "string"
      ? marker.type.toLowerCase()
      : String(marker.type).toLowerCase();
  if (!VALID_MARKER_TYPES.has(type)) return undefined;

  const result: EdgeMarkerConfig = { type };
  if (typeof marker.width === "number") {
    result.width = Math.min(MAX_MARKER_SIZE, Math.max(MIN_MARKER_SIZE, marker.width));
  }
  if (typeof marker.height === "number") {
    result.height = Math.min(
      MAX_MARKER_SIZE,
      Math.max(MIN_MARKER_SIZE, marker.height)
    );
  }
  if (typeof marker.color === "string" && marker.color.length > 0) {
    result.color = marker.color;
  }
  return result;
}

export function fromEdgeMarkerJson(
  json: EdgeMarkerConfig | string | undefined
): EdgeMarker | undefined {
  if (json === undefined) return undefined;
  if (typeof json === "string") {
    return { type: json as EdgeMarker["type"] };
  }
  const typeRaw = (json.type ?? "arrowclosed").toLowerCase();
  if (!VALID_MARKER_TYPES.has(typeRaw)) return undefined;

  const marker: EdgeMarker = {
    type:
      typeRaw === "arrow" ? MarkerType.Arrow : MarkerType.ArrowClosed,
    width: json.width ?? 16,
    height: json.height ?? 16,
  };
  if (typeof json.color === "string") {
    marker.color = json.color;
  }
  return marker;
}

export function markerFromPreset(
  preset: FlowMarkerPreset,
  size = 16
): EdgeMarker | undefined {
  if (preset === "none") return undefined;
  if (preset === "arrow") {
    return {
      type: MarkerType.Arrow,
      width: size,
      height: size,
    };
  }
  return defaultMarkerEnd(size);
}
