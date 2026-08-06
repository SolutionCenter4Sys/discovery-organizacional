"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import type { FlowNodeData } from "@/types";

/**
 * Lane (Feature 02.06) — container horizontal full-width que aceita
 * outros nós como children via `parentNode`.
 * Não usa NodeFrame porque tem layout próprio (label à esquerda + área droppable).
 */
export const LaneNode = memo(function LaneNode(props: NodeProps) {
  const data = props.data as unknown as FlowNodeData;
  return (
    <div
      style={{
        width: props.width ?? 1200,
        height: props.height ?? 160,
        background: "var(--flow-node-lane)",
        border: `1px dashed var(--flow-node-lane-border)`,
        borderRadius: 8,
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 8,
          left: 8,
          padding: "4px 10px",
          background: "rgba(0,0,0,0.35)",
          color: "rgb(var(--c-text))",
          fontSize: 11,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 0.6,
          borderRadius: 6,
          pointerEvents: "none",
        }}
      >
        {data.label}
      </div>
    </div>
  );
});
