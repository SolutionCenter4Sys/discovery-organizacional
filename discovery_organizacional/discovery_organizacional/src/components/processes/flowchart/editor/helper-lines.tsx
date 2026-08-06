"use client";

import { useStore, ViewportPortal } from "@xyflow/react";
import type { HelperLinesState } from "@/lib/flowchart/helper-lines";

interface HelperLinesOverlayProps {
  helperLines: HelperLinesState | null;
}

/** Extensão das linhas no espaço flow (cobre o canvas em qualquer zoom). */
const LINE_EXTENT = 1_000_000;

/**
 * Overlay SVG das linhas-guia de alinhamento (INTR-01).
 * Renderiza dentro do ViewportPortal para usar o mesmo sistema de
 * coordenadas dos nós — evita deslocamento por conversão manual de transform.
 */
export function HelperLinesOverlay({ helperLines }: HelperLinesOverlayProps) {
  const zoom = useStore((s) => s.transform[2]);

  if (!helperLines?.horizontal && !helperLines?.vertical) {
    return null;
  }

  const hY = helperLines.horizontal?.position ?? null;
  const vX = helperLines.vertical?.position ?? null;

  const lineStyle = {
    stroke: "var(--flow-helper-line)",
    strokeWidth: 1 / zoom,
    strokeDasharray: `${4 / zoom} ${4 / zoom}`,
    opacity: 0.85,
  };

  return (
    <ViewportPortal>
      <svg
        aria-hidden
        className="pointer-events-none overflow-visible"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 1,
          height: 1,
          zIndex: 2,
        }}
      >
        {hY !== null && (
          <line
            x1={-LINE_EXTENT}
            y1={hY}
            x2={LINE_EXTENT}
            y2={hY}
            {...lineStyle}
          />
        )}
        {vX !== null && (
          <line
            x1={vX}
            y1={-LINE_EXTENT}
            x2={vX}
            y2={LINE_EXTENT}
            {...lineStyle}
          />
        )}
        {hY !== null && vX !== null && (
          <circle
            cx={vX}
            cy={hY}
            r={4 / zoom}
            fill="var(--flow-helper-line-snap)"
            opacity={1}
          />
        )}
      </svg>
    </ViewportPortal>
  );
}
