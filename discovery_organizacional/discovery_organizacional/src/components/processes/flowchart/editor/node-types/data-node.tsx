"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { NodeFrame } from "./node-frame";

export const DataNode = memo(function DataNode(props: NodeProps) {
  return <NodeFrame {...props} type="data" shape="rect" />;
});
