"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { NodeFrame } from "./node-frame";

export const StartNode = memo(function StartNode(props: NodeProps) {
  return <NodeFrame {...props} type="start" shape="circle" />;
});
