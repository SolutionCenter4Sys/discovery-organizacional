/**
 * Registry de nodeTypes para o `<ReactFlow nodeTypes={...} />`.
 * As chaves DEVEM bater com os `FlowNodeType` definidos em src/types/flowchart.ts.
 */
import type { NodeTypes } from "@xyflow/react";
import { StartNode } from "./start-node";
import { EndNode } from "./end-node";
import { ActionNode } from "./action-node";
import { DecisionNode } from "./decision-node";
import { SubprocessNode } from "./subprocess-node";
import { SystemNode } from "./system-node";
import { DataNode } from "./data-node";
import { DenseCardNode } from "./dense-card-node";
import { LaneNode } from "./lane-node";

export const NODE_TYPES: NodeTypes = {
  start: StartNode,
  end: EndNode,
  action: ActionNode,
  decision: DecisionNode,
  subprocess: SubprocessNode,
  system: SystemNode,
  data: DataNode,
  denseCard: DenseCardNode,
  lane: LaneNode,
};
