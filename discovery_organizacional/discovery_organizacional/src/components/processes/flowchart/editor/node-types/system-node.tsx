"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { NodeFrame } from "./node-frame";

export const SystemNode = memo(function SystemNode(props: NodeProps) {
  return <NodeFrame {...props} type="system" shape="parallelogram" />;
});
