"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { NodeFrame } from "./node-frame";

export const ActionNode = memo(function ActionNode(props: NodeProps) {
  return <NodeFrame {...props} type="action" shape="rect" />;
});
