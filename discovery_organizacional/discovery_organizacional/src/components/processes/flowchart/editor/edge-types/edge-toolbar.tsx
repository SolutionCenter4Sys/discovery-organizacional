"use client";

import { MarkerType, useReactFlow, type EdgeMarker } from "@xyflow/react";
import {
  AlertTriangle,
  ArrowRight,
  GripHorizontal,
  Minus,
  Trash2,
  Type as TypeIcon,
} from "lucide-react";
import {
  memo,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { MarkAsReviewedButton } from "@/components/ui/mark-as-reviewed-button";
import type { FlowMarkerPreset } from "@/lib/flowchart/marker-utils";
import { useEditorActions } from "../editor-actions-context";
import type {
  FlowEdgeData,
  ReactFlowEdgeType,
  SourceAttribution,
} from "@/types";

const EDGE_TYPE_OPTIONS: Array<{
  type: ReactFlowEdgeType;
  label: string;
  title: string;
}> = [
  { type: "bezier", label: "Curva", title: "Traçado Bézier" },
  { type: "straight", label: "Reta", title: "Linha reta" },
  { type: "step", label: "Degrau", title: "Traçado em degraus ortogonais" },
  { type: "smoothstep", label: "Suave", title: "Passo suave (padrão)" },
];

const MARKER_SIZE_OPTIONS = [
  { size: 12, label: "Pequeno" },
  { size: 16, label: "Médio" },
  { size: 20, label: "Grande" },
] as const;

export interface EdgeToolbarOffset {
  dx: number;
  dy: number;
}

export interface EdgeToolbarProps {
  edgeId: string;
  edgeType: ReactFlowEdgeType;
  edgeData: Partial<FlowEdgeData>;
  markerEnd?: EdgeMarker | string;
  hasLabel: boolean;
  isException: boolean;
  show: boolean;
  anchor: { x: number; y: number };
  offset: EdgeToolbarOffset;
  onOffsetChange: (next: EdgeToolbarOffset) => void;
  onEditLabel: () => void;
}

function EdgeToolbarImpl({
  edgeId,
  edgeType,
  edgeData,
  markerEnd,
  hasLabel,
  isException,
  show,
  anchor,
  offset,
  onOffsetChange,
  onEditLabel,
}: EdgeToolbarProps) {
  const actions = useEditorActions();
  const { screenToFlowPosition } = useReactFlow();
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{
    startFlow: { x: number; y: number };
    startOffset: EdgeToolbarOffset;
  } | null>(null);

  useEffect(() => {
    if (!dragging) return;

    function onMove(ev: PointerEvent) {
      const drag = dragStartRef.current;
      if (!drag) return;
      const curFlow = screenToFlowPosition({ x: ev.clientX, y: ev.clientY });
      onOffsetChange({
        dx: drag.startOffset.dx + (curFlow.x - drag.startFlow.x),
        dy: drag.startOffset.dy + (curFlow.y - drag.startFlow.y),
      });
    }

    function onUp() {
      setDragging(false);
      dragStartRef.current = null;
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragging, onOffsetChange, screenToFlowPosition]);

  if (!show || !actions) return null;

  const edgeActions = actions;

  const currentMarkerType = resolveMarkerPreset(markerEnd);
  const currentMarkerSize = resolveMarkerSize(markerEnd);

  function applyMarkerPreset(preset: FlowMarkerPreset) {
    edgeActions.setEdgeMarker(
      edgeId,
      preset,
      currentMarkerSize,
      markerColorMode()
    );
  }

  function applyMarkerSize(size: number) {
    edgeActions.setEdgeMarker(
      edgeId,
      currentMarkerType,
      size,
      markerColorMode()
    );
  }

  function applyMarkerColor(mode: "inherit" | "neutral") {
    edgeActions.setEdgeMarker(
      edgeId,
      currentMarkerType,
      currentMarkerSize,
      mode
    );
  }

  function markerColorMode(): "inherit" | "neutral" {
    const m = markerEnd as EdgeMarker | undefined;
    if (m?.color === "#8b95a8") return "neutral";
    return "inherit";
  }

  function onDragHandlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    e.preventDefault();
    dragStartRef.current = {
      startFlow: screenToFlowPosition({ x: e.clientX, y: e.clientY }),
      startOffset: { ...offset },
    };
    setDragging(true);
  }

  const x = anchor.x + offset.dx;
  const y = anchor.y + offset.dy;

  return (
    <div
      className="nodrag nopan flex flex-col items-center gap-0.5 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md max-w-[320px]"
      style={{
        position: "absolute",
        transform: `translate(-50%, 0) translate(${x}px, ${y}px)`,
        pointerEvents: "all",
        zIndex: 6,
      }}
      data-testid={`edge-toolbar-${edgeId}`}
      title="Duplo-clique na conexão para editar"
    >
      <div
        className="flex w-full cursor-grab items-center justify-center rounded py-0.5 text-foursys-text-muted hover:bg-white/5 active:cursor-grabbing"
        data-testid="edge-toolbar-drag-handle"
        onPointerDown={onDragHandlePointerDown}
      >
        <GripHorizontal className="h-3 w-3" />
      </div>
      <div className="flex flex-wrap items-center gap-0.5">
        <ToolbarButton
          title={hasLabel ? "Editar rótulo" : "Adicionar label"}
          onClick={onEditLabel}
        >
          <TypeIcon className="h-3 w-3" />
        </ToolbarButton>
        <span className="mx-0.5 h-3 w-px bg-white/10" />
        <span className="text-[10px] uppercase tracking-wide text-foursys-text-muted px-0.5">
          Traçado
        </span>
        {EDGE_TYPE_OPTIONS.map((opt) => (
          <ToolbarButton
            key={opt.type}
            title={opt.title}
            active={edgeType === opt.type}
            onClick={() => edgeActions.changeEdgeType(edgeId, opt.type)}
          >
            <span className="text-[10px] font-medium">{opt.label}</span>
          </ToolbarButton>
        ))}
        <span className="mx-0.5 h-3 w-px bg-white/10" />
        <span className="text-[10px] uppercase tracking-wide text-foursys-text-muted px-0.5">
          Seta final
        </span>
        <ToolbarButton
          title="Seta preenchida"
          active={currentMarkerType === "arrowclosed"}
          onClick={() => applyMarkerPreset("arrowclosed")}
        >
          <ArrowRight className="h-3 w-3" />
        </ToolbarButton>
        <ToolbarButton
          title="Seta em V"
          active={currentMarkerType === "arrow"}
          onClick={() => applyMarkerPreset("arrow")}
        >
          <Minus className="h-3 w-3 rotate-45" />
        </ToolbarButton>
        <ToolbarButton
          title="Sem seta"
          active={currentMarkerType === "none"}
          onClick={() => applyMarkerPreset("none")}
        >
          <span className="text-[10px]">∅</span>
        </ToolbarButton>
        <select
          className="h-6 rounded border border-white/10 bg-foursys-surface px-1 text-[10px] text-foursys-text"
          title="Tamanho"
          value={currentMarkerSize}
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => applyMarkerSize(Number(e.target.value))}
        >
          {MARKER_SIZE_OPTIONS.map((opt) => (
            <option key={opt.size} value={opt.size}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          className="h-6 rounded border border-white/10 bg-foursys-surface px-1 text-[10px] text-foursys-text"
          title="Herda da linha (padrão)"
          value={markerColorMode()}
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) =>
            applyMarkerColor(e.target.value as "inherit" | "neutral")
          }
        >
          <option value="inherit">Herda linha</option>
          <option value="neutral">Neutro #8b95a8</option>
        </select>
        <ToolbarButton
          title={
            isException ? "Remover marca de exceção" : "Marcar como exceção"
          }
          active={isException}
          onClick={() => edgeActions.toggleEdgeKind(edgeId)}
        >
          <AlertTriangle className="h-3 w-3" />
        </ToolbarButton>
        <span className="mx-0.5 h-3 w-px bg-white/10" />
        <span className="text-[10px] uppercase tracking-wide text-foursys-text-muted px-0.5">
          Frequência
        </span>
        <input
          type="number"
          min={0}
          className="h-6 w-12 rounded border border-white/10 bg-foursys-surface px-1 text-[10px]"
          title="Volume"
          value={edgeData.transfer_frequency?.count ?? ""}
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => {
            const count = Number(e.target.value);
            const period = edgeData.transfer_frequency?.period ?? "day";
            if (!Number.isFinite(count) || count <= 0) {
              edgeActions.setEdgeTransferFrequency(edgeId, null);
              return;
            }
            edgeActions.setEdgeTransferFrequency(edgeId, { count, period });
          }}
        />
        <select
          className="h-6 rounded border border-white/10 bg-foursys-surface px-1 text-[10px] text-foursys-text"
          title="Período"
          value={edgeData.transfer_frequency?.period ?? "day"}
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => {
            const count = edgeData.transfer_frequency?.count ?? 1;
            edgeActions.setEdgeTransferFrequency(edgeId, {
              count,
              period: e.target.value as "hour" | "day" | "week",
            });
          }}
        >
          <option value="hour">/hora</option>
          <option value="day">/dia</option>
          <option value="week">/sem</option>
        </select>
        {(edgeData.source as SourceAttribution | undefined) ===
          "ai-generated" && (
          <MarkAsReviewedButton
            source="ai-generated"
            size="xs"
            onMarkReviewed={() => edgeActions.markEdgeReviewed(edgeId)}
          />
        )}
        <span className="mx-0.5 h-3 w-px bg-white/10" />
        <ToolbarButton
          title="Excluir"
          destructive
          onClick={() => edgeActions.removeEdge(edgeId)}
        >
          <Trash2 className="h-3 w-3" />
        </ToolbarButton>
      </div>
    </div>
  );
}

export const EdgeToolbar = memo(EdgeToolbarImpl);

function resolveMarkerPreset(
  marker: EdgeMarker | string | undefined
): FlowMarkerPreset {
  if (!marker) return "none";
  const type =
    typeof marker === "string"
      ? marker.toLowerCase()
      : String(marker.type ?? "").toLowerCase();
  if (type.includes("arrowclosed") || type === MarkerType.ArrowClosed) {
    return "arrowclosed";
  }
  if (type.includes("arrow") || type === MarkerType.Arrow) {
    return "arrow";
  }
  return "none";
}

function resolveMarkerSize(marker: EdgeMarker | string | undefined): number {
  if (!marker || typeof marker === "string") return 16;
  return marker.width ?? marker.height ?? 16;
}

interface ToolbarButtonProps {
  title: string;
  onClick: () => void;
  children: ReactNode;
  active?: boolean;
  destructive?: boolean;
}

function ToolbarButton({
  title,
  onClick,
  children,
  active,
  destructive,
}: ToolbarButtonProps) {
  const baseStyle: CSSProperties = { pointerEvents: "all" };
  const klass = destructive
    ? "text-foursys-text-muted hover:text-foursys-danger"
    : active
      ? "text-foursys-accent bg-white/5"
      : "text-foursys-text-muted hover:text-foursys-text";
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e: ReactMouseEvent) => e.stopPropagation()}
      onClick={(e: ReactMouseEvent) => {
        e.stopPropagation();
        onClick();
      }}
      style={baseStyle}
      className={`h-6 min-w-6 inline-flex items-center justify-center rounded hover:bg-white/5 px-0.5 ${klass}`}
    >
      {children}
    </button>
  );
}
