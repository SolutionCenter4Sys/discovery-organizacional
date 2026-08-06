import {
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  type EdgeProps,
} from "@xyflow/react";
import type { ReactFlowEdgeType } from "@/types";

export interface PathArgs {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  sourcePosition: EdgeProps["sourcePosition"];
  targetPosition: EdgeProps["targetPosition"];
}

export function getPathFor(
  type: ReactFlowEdgeType,
  args: PathArgs
): [string, number, number] {
  let result: readonly [string, number, number, number, number];
  switch (type) {
    case "bezier":
      result = getBezierPath(args);
      break;
    case "straight":
      result = getStraightPath(args);
      break;
    case "step":
      result = getSmoothStepPath({ ...args, borderRadius: 0 });
      break;
    case "smoothstep":
    case "default":
      result = getSmoothStepPath(args);
      break;
    default: {
      const _exhaustive: never = type;
      void _exhaustive;
      result = getSmoothStepPath(args);
    }
  }
  return [result[0], result[1], result[2]];
}
