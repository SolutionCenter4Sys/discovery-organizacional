"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { NodeFrame } from "./node-frame";

export const EndNode = memo(function EndNode(props: NodeProps) {
  return <NodeFrame {...props} type="end" shape="circle" />;
});
