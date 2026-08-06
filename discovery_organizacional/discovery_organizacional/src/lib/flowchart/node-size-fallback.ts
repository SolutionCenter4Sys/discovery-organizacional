import type { FlowNodeType } from "@/types";

/**
 * Dimensões estimadas por tipo quando width/height ainda não foram medidos.
 * Alinhado ao `node-frame.tsx` (minWidth/minHeight) e ao dagre layout.
 */
export const FALLBACK_SIZE_BY_TYPE: Record<
  FlowNodeType,
  { width: number; height: number }
> = {
  start: { width: 110, height: 110 },
  end: { width: 110, height: 110 },
  decision: { width: 200, height: 130 },
  system: { width: 220, height: 80 },
  data: { width: 180, height: 70 },
  subprocess: { width: 200, height: 70 },
  denseCard: { width: 280, height: 160 },
  action: { width: 180, height: 64 },
  lane: { width: 1400, height: 200 },
};

export function nodeSizeFallback(
  type?: FlowNodeType | string
): { width: number; height: number } {
  if (type && type in FALLBACK_SIZE_BY_TYPE) {
    return FALLBACK_SIZE_BY_TYPE[type as FlowNodeType];
  }
  return { width: 180, height: 64 };
}
