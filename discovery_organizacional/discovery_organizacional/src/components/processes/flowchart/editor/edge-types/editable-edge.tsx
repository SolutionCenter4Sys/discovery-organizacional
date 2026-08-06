"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  useReactFlow,
  type EdgeProps,
} from "@xyflow/react";
import {
  memo,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { getPathFor } from "@/lib/flowchart/edge-path";
import {
  projectPointOntoPath,
  resolveLabelPosition,
  type LabelOffset,
} from "@/lib/flowchart/edge-label-position";
import { mergeEdgeVisualStyle } from "@/lib/flowchart/edge-visual-styles";
import {
  formatTransferFrequency,
  motionDurationSeconds,
  shouldAnimateTransfer,
} from "@/lib/flowchart/edge-frequency";
import {
  buildBezierPathWithControls,
  buildCatmullRomPath,
  buildStepPathWithWaypoints,
  computeDefaultControlPoints,
  type PathPoint,
} from "@/lib/flowchart/edge-paths";
import { useEditorActions } from "../editor-actions-context";
import { EdgeToolbar } from "./edge-toolbar";
import type { FlowEdgeData, FlowNodeData, ReactFlowEdgeType } from "@/types";

type EdgeUiData = Partial<FlowEdgeData> & {
  __toolbarOpen?: boolean;
  __toolbarOffset?: { dx: number; dy: number };
  __setToolbarOffset?: (
    edgeId: string,
    next: { dx: number; dy: number }
  ) => void;
  __globalTransferAnimations?: boolean;
  __simpleView?: boolean;
  __sourceNodeData?: FlowNodeData;
};

function buildEdgePathFromControlPoints(
  pathKind: "bezier" | "step" | "catmullrom" | null,
  controlPoints: PathPoint[],
  useCustomPath: boolean,
  edgeType: ReactFlowEdgeType,
  endpoints: {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
  },
  sourcePosition: EdgeProps["sourcePosition"],
  targetPosition: EdgeProps["targetPosition"]
): [string, number, number] {
  const { sourceX, sourceY, targetX, targetY } = endpoints;
  if (pathKind === "bezier" && controlPoints.length >= 2 && useCustomPath) {
    return buildBezierPathWithControls(endpoints, [
      controlPoints[0]!,
      controlPoints[1]!,
    ]);
  }
  if (pathKind === "step" && controlPoints.length >= 1 && useCustomPath) {
    return buildStepPathWithWaypoints(endpoints, controlPoints);
  }
  if (pathKind === "catmullrom" && controlPoints.length >= 2 && useCustomPath) {
    return buildCatmullRomPath(controlPoints);
  }
  return getPathFor(edgeType, {
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });
}

function EditableEdgeImpl(props: EdgeProps) {
  const {
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    label,
    data,
    style,
    markerEnd,
    markerStart,
    selected,
  } = props;

  const actions = useEditorActions();
  const { screenToFlowPosition } = useReactFlow();
  const edgeData = (data ?? {}) as EdgeUiData;
  const edgeType = ((props.type as ReactFlowEdgeType | undefined) ??
    "smoothstep") as ReactFlowEdgeType;

  const endpoints = { sourceX, sourceY, targetX, targetY };

  const isEditablePathType =
    edgeType === "bezier" ||
    edgeType === "step" ||
    edgeData.edgePathMode === "catmullrom";

  const pathKind: "bezier" | "step" | "catmullrom" | null =
    edgeType === "bezier"
      ? "bezier"
      : edgeType === "step"
        ? "step"
        : edgeData.edgePathMode === "catmullrom"
          ? "catmullrom"
          : null;

  const savedControlPoints = edgeData.controlPoints;
  const hasCustomPath =
    Boolean(savedControlPoints?.length) || edgeData.edgePathMode === "custom";

  const displayControlPoints: PathPoint[] = (() => {
    if (savedControlPoints?.length) return savedControlPoints;
    if (pathKind && (selected || hasCustomPath)) {
      return computeDefaultControlPoints(endpoints, pathKind);
    }
    return [];
  })();

  const [draggingCpIndex, setDraggingCpIndex] = useState<number | null>(null);
  const [draftControlPoints, setDraftControlPoints] = useState<PathPoint[] | null>(
    null
  );
  const dragPointsRef = useRef<PathPoint[]>(displayControlPoints);

  useEffect(() => {
    if (draggingCpIndex === null) {
      dragPointsRef.current = displayControlPoints;
    }
  }, [displayControlPoints, draggingCpIndex]);

  useEffect(() => {
    if (draggingCpIndex === null) return;
    const cpIndex = draggingCpIndex;

    function onMove(ev: PointerEvent) {
      const flowPos = screenToFlowPosition({ x: ev.clientX, y: ev.clientY });
      const next = [...dragPointsRef.current];
      next[cpIndex] = flowPos;
      dragPointsRef.current = next;
      setDraftControlPoints(next);
    }

    function onUp() {
      setDraggingCpIndex(null);
      if (actions) {
        actions.setEdgeControlPoints(id, dragPointsRef.current);
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingCpIndex, actions, id, screenToFlowPosition]);

  const activeControlPoints =
    draftControlPoints ?? displayControlPoints;

  const shouldUseCustomPath = Boolean(
    pathKind &&
      activeControlPoints.length &&
      (Boolean(savedControlPoints?.length) ||
        edgeData.edgePathMode === "custom" ||
        selected)
  );

  const [edgePath] = buildEdgePathFromControlPoints(
    pathKind,
    activeControlPoints,
    shouldUseCustomPath,
    edgeType,
    endpoints,
    sourcePosition,
    targetPosition
  );

  const canonicalControlPoints: PathPoint[] = savedControlPoints?.length
    ? savedControlPoints
    : edgeData.edgePathMode === "custom"
      ? activeControlPoints
      : [];

  const shouldUseCanonicalCustomPath =
    Boolean(pathKind && canonicalControlPoints.length) &&
    (Boolean(savedControlPoints?.length) ||
      edgeData.edgePathMode === "custom");

  const [canonicalPath, canonicalLabelX, canonicalLabelY] =
    buildEdgePathFromControlPoints(
      pathKind,
      canonicalControlPoints,
      shouldUseCanonicalCustomPath,
      edgeType,
      endpoints,
      sourcePosition,
      targetPosition
    );

  const savedLabelOffset = edgeData.labelOffset;
  const resolvedLabel = resolveLabelPosition(
    canonicalLabelX,
    canonicalLabelY,
    savedLabelOffset,
    canonicalPath
  );

  const [editing, setEditing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [labelDragPhase, setLabelDragPhase] = useState<
    "idle" | "pending" | "dragging"
  >("idle");
  const [draftLabelPos, setDraftLabelPos] = useState<LabelOffset | null>(null);
  const labelDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const draftLabelRef = useRef<LabelOffset | null>(null);
  const labelDraggingRef = useRef(false);
  const displayLabelX = draftLabelPos?.x ?? resolvedLabel.x;
  const displayLabelY = draftLabelPos?.y ?? resolvedLabel.y;

  useEffect(() => {
    if (labelDragPhase === "idle") return;

    function onMove(ev: PointerEvent) {
      const start = labelDragStartRef.current;
      if (!labelDraggingRef.current && start) {
        const dx = ev.clientX - start.x;
        const dy = ev.clientY - start.y;
        if (dx * dx + dy * dy < 16) return;
        labelDraggingRef.current = true;
        setLabelDragPhase("dragging");
      }
      const flowPos = screenToFlowPosition({ x: ev.clientX, y: ev.clientY });
      const projected = projectPointOntoPath(canonicalPath, flowPos.x, flowPos.y);
      draftLabelRef.current = projected;
      setDraftLabelPos(projected);
    }

    function onUp() {
      if (labelDraggingRef.current && draftLabelRef.current && actions) {
        actions.setEdgeLabelOffset(id, draftLabelRef.current);
      }
      labelDragStartRef.current = null;
      labelDraggingRef.current = false;
      setDraftLabelPos(null);
      draftLabelRef.current = null;
      setLabelDragPhase("idle");
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [labelDragPhase, canonicalPath, actions, id, screenToFlowPosition]);

  const [draft, setDraft] = useState(
    typeof label === "string" ? label : (edgeData.label ?? "")
  );
  const inputRef = useRef<HTMLInputElement>(null);

  const externalLabel =
    typeof label === "string" ? label : (edgeData.label ?? "");

  useEffect(() => {
    setDraft(externalLabel);
  }, [externalLabel]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const showControlHandles =
    selected && isEditablePathType && activeControlPoints.length > 0;

  const toolbarOpen = Boolean(edgeData.__toolbarOpen);
  const showToolbar = toolbarOpen && !editing;
  const hasLabel = typeof externalLabel === "string" && externalLabel.length > 0;
  const toolbarOffset = edgeData.__toolbarOffset ?? { dx: 0, dy: 0 };
  const setToolbarOffset = edgeData.__setToolbarOffset;

  function commitLabel() {
    const next = draft.trim();
    setEditing(false);
    if (actions && next !== (externalLabel ?? "")) {
      actions.setEdgeLabel(id, next);
    }
  }

  function onLabelKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitLabel();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDraft(externalLabel ?? "");
      setEditing(false);
    }
  }

  const isException = edgeData.kind === "exception";
  const toolbarAnchorY = displayLabelY + 24;
  const transferLabel = formatTransferFrequency(edgeData.transfer_frequency);
  const animateTransfer = shouldAnimateTransfer({
    globalEnabled: edgeData.__globalTransferAnimations !== false,
    edgeData,
    sourceNodeData: edgeData.__sourceNodeData,
    simpleView: edgeData.__simpleView === true,
  });
  const motionDur = motionDurationSeconds(edgeData.transfer_frequency);

  function onLabelPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (editing) return;
    e.stopPropagation();
    labelDragStartRef.current = { x: e.clientX, y: e.clientY };
    labelDraggingRef.current = false;
    setLabelDragPhase("pending");
  }

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={mergeEdgeVisualStyle({
          baseStyle: style,
          isHovered,
          isSelected: Boolean(selected),
          isException,
        })}
        markerEnd={markerEnd}
        markerStart={markerStart}
        interactionWidth={20}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
      />

      {animateTransfer && (
        <circle r={4} fill="var(--flow-edge-transfer-dot, #38bdf8)">
          <animateMotion
            dur={`${motionDur}s`}
            repeatCount="indefinite"
            path={edgePath}
          />
        </circle>
      )}

      {showControlHandles && (
        <EdgeLabelRenderer>
          {activeControlPoints.map((cp, index) => (
            <div
              key={`${id}-cp-${index}`}
              className="nodrag nopan"
              style={{
                position: "absolute",
                transform: `translate(-50%, -50%) translate(${cp.x}px, ${cp.y}px)`,
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: "rgb(var(--c-accent))",
                border: "2px solid rgb(var(--c-bg))",
                pointerEvents: "all",
                cursor: "grab",
                zIndex: 6,
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setDraggingCpIndex(index);
                dragPointsRef.current = [...activeControlPoints];
              }}
            />
          ))}
        </EdgeLabelRenderer>
      )}

      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${displayLabelX}px, ${displayLabelY}px)`,
            pointerEvents: "all",
            zIndex: 5,
          }}
          className="nodrag nopan"
        >
          <div style={{ position: "relative" }}>
            {(hasLabel || editing) && (
            <div
              onPointerDown={onLabelPointerDown}
              onDoubleClick={(e: ReactMouseEvent) => {
                e.stopPropagation();
                setEditing(true);
              }}
              onPointerEnter={(e) => e.stopPropagation()}
              onPointerLeave={(e) => e.stopPropagation()}
              style={{
                background: "rgb(var(--c-bg))",
                color: "rgb(var(--c-text))",
                padding: "2px 6px",
                borderRadius: 4,
                fontSize: 11,
                fontWeight: 500,
                border: isException
                  ? "1px solid var(--flow-edge-exception)"
                  : "1px solid rgba(255,255,255,0.12)",
                whiteSpace: "nowrap",
                maxWidth: 220,
                overflow: "hidden",
                textOverflow: "ellipsis",
                cursor: editing
                  ? "text"
                  : labelDragPhase === "dragging"
                    ? "grabbing"
                    : "grab",
              }}
              title="Clique duplo para editar"
            >
              {editing ? (
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={commitLabel}
                  onKeyDown={onLabelKeyDown}
                  style={{
                    background: "transparent",
                    border: "none",
                    outline: "none",
                    color: "inherit",
                    fontSize: "inherit",
                    fontWeight: "inherit",
                    minWidth: 80,
                    maxWidth: 200,
                  }}
                />
              ) : (
                externalLabel || transferLabel || "\u00a0"
              )}
            </div>
          )}
          </div>
        </div>
      </EdgeLabelRenderer>

      <EdgeLabelRenderer>
        <EdgeToolbar
          edgeId={id}
          edgeType={edgeType}
          edgeData={edgeData}
          markerEnd={markerEnd}
          hasLabel={hasLabel}
          isException={isException}
          show={showToolbar}
          anchor={{ x: displayLabelX, y: toolbarAnchorY }}
          offset={toolbarOffset}
          onOffsetChange={(next) => setToolbarOffset?.(id, next)}
          onEditLabel={() => setEditing(true)}
        />
      </EdgeLabelRenderer>
    </>
  );
}

export const EditableEdge = memo(EditableEdgeImpl);
