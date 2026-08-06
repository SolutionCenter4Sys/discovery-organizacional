"use client";

import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import type { FlowNodeData } from "@/types";
import { NodeFrame } from "./node-frame";

/**
 * Card denso vindo do Miro (Feature 02.08).
 * Mantém label como título e renderiza as seções estruturadas
 * RESPONSÁVEL / RELACIONADAS / ENTREGÁVEIS / OBS abaixo.
 */
export const DenseCardNode = memo(function DenseCardNode(props: NodeProps) {
  const data = props.data as unknown as FlowNodeData;
  return (
    <NodeFrame {...props} type="denseCard" shape="card">
      {(data.responsavel ||
        data.systems?.length ||
        data.raw) && (
        <div
          style={{
            marginTop: 8,
            fontSize: 11,
            fontWeight: 400,
            lineHeight: 1.35,
            opacity: 0.9,
          }}
        >
          {data.responsavel && (
            <div>
              <strong>Responsável:</strong> {data.responsavel}
            </div>
          )}
          {data.systems && data.systems.length > 0 && (
            <div>
              <strong>Sistemas:</strong> {data.systems.join(", ")}
            </div>
          )}
        </div>
      )}
    </NodeFrame>
  );
});
