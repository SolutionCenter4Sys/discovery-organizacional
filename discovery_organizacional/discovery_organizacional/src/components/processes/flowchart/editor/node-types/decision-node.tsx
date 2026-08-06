"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { NodeFrame } from "./node-frame";

export const DecisionNode = memo(function DecisionNode(props: NodeProps) {
  return <NodeFrame {...props} type="decision" shape="diamond" />;
});
