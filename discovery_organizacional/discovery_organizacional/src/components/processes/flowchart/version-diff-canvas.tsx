"use client";

import { useMemo } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { NODE_TYPES } from "./editor/node-types";
import { EDGE_TYPES } from "./editor/edge-types";
import type { ReactFlowJson } from "@/types";

export type DiffHighlightKind = "added" | "removed" | "changed";

interface Props {
  json: ReactFlowJson;
  diffHighlight?: Map<string, DiffHighlightKind>;
  label: string;
}

const DIFF_CLASS: Record<DiffHighlightKind, string> = {
  added: "flow-diff-added",
  removed: "flow-diff-removed",
  changed: "flow-diff-changed",
};

function DiffCanvasInner({ json, diffHighlight, label }: Props) {
  const nodes = useMemo<Node[]>(
    () =>
      json.nodes.map((node) => {
        const kind = diffHighlight?.get(node.id);
        const diffClass = kind ? DIFF_CLASS[kind] : undefined;

        return {
          id: node.id,
          type: node.type,
          position: node.position,
          parentId: node.parentNode,
          width: node.width,
          height: node.height,
          draggable: false,
          selectable: false,
          connectable: false,
          className: diffClass,
          data: node.data as unknown as Record<string, unknown>,
        };
      }),
    [json.nodes, diffHighlight]
  );

  const edges = useMemo<Edge[]>(
    () =>
      json.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: edge.type,
        label: edge.label,
        animated: edge.animated,
        selectable: false,
        data: edge.data as unknown as Record<string, unknown>,
      })),
    [json.edges]
  );

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <p className="truncate text-xs font-medium text-foursys-text-muted">
        {label}
      </p>
      <div
        className="h-[400px] overflow-hidden rounded-md border border-white/10"
        style={{
          backgroundColor: "#0d1b2a",
          backgroundImage:
            "radial-gradient(circle, rgba(59, 130, 246, 0.22) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          zoomOnScroll
          panOnDrag
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={16}
            size={1}
            color="rgba(255,255,255,0.06)"
          />
          <Controls />
        </ReactFlow>
      </div>
    </div>
  );
}

/** Canvas React Flow read-only com destaque de diff por nó. */
export function VersionDiffCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <DiffCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
