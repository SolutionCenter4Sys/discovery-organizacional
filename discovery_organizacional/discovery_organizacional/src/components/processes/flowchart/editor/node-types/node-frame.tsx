"use client";

import {
  Handle,
  NodeResizer,
  NodeToolbar,
  Position,
  useStore,
  type NodeProps,
  useReactFlow,
} from "@xyflow/react";
import {
  memo,
  useState,
  useRef,
  useEffect,
  useMemo,
  type CSSProperties,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Copy,
  MessageSquare,
  MessageSquarePlus,
  Pencil,
  Shapes,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { NODE_PALETTE } from "@/lib/flowchart/node-palette";
import { canEditNodeLabel } from "@/lib/flowchart/flow-edit-guard";
import {
  getHandlePlacement,
  type HandleSide,
} from "@/lib/flowchart/node-handle-positions";
import { cn } from "@/lib/utils";
import { AiSourceBadge } from "../ai-source-badge";
import {
  START_EDITING_EVENT,
  useEditorActions,
} from "../editor-actions-context";
import { useNodeHandleVisibilityBinding } from "../handle-visibility-context";
import { CONVERTIBLE_TYPES } from "../node-context-menu";
import { NodeOperationalBadges } from "../node-operational-badges";
import type { FlowNodeData, FlowNodeType } from "@/types";

const OPERATIONAL_NODE_TYPES = new Set<FlowNodeType>(["action", "decision"]);

type Shape = "rect" | "circle" | "diamond" | "parallelogram" | "card";

interface NodeFrameProps extends NodeProps {
  /** Forma do contorno do nó. */
  shape?: Shape;
  /** Tipo do nó — controla cor via NODE_PALETTE. */
  type: FlowNodeType;
  /** Render adicional dentro do frame (ex.: campos do denseCard). */
  children?: ReactNode;
  /** Mostra handles de conexão (source/target). */
  showHandles?: boolean;
}

interface ShapeMeta {
  /** Estilo aplicado ao container interno (com background + borda). */
  inner: CSSProperties;
  /** Padding interno aplicado ao bloco de texto. */
  textPadding: string;
  /** Alinhamento horizontal do texto. */
  align: "center" | "left";
  /** Limite máximo de largura do texto (útil para diamond). */
  textMaxWidth: string | number;
  /** Tamanho mínimo do nó (NodeResizer). */
  minWidth: number;
  minHeight: number;
  /** Forçar aspect-ratio no resize. */
  keepAspectRatio: boolean;
}

function shapeMetaFor(shape: Shape): ShapeMeta {
  switch (shape) {
    case "circle":
      return {
        inner: { borderRadius: 9999 },
        textPadding: "0.5rem 0.75rem",
        align: "center",
        textMaxWidth: "85%",
        minWidth: 90,
        minHeight: 90,
        keepAspectRatio: true,
      };
    case "diamond":
      return {
        inner: { clipPath: "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)" },
        textPadding: "0.5rem 1.25rem",
        align: "center",
        textMaxWidth: "65%",
        minWidth: 160,
        minHeight: 100,
        keepAspectRatio: false,
      };
    case "parallelogram":
      return {
        inner: { clipPath: "polygon(10% 0, 100% 0, 90% 100%, 0 100%)" },
        textPadding: "0.5rem 1.75rem",
        align: "center",
        textMaxWidth: "80%",
        minWidth: 160,
        minHeight: 60,
        keepAspectRatio: false,
      };
    case "card":
      return {
        inner: { borderRadius: 12 },
        textPadding: "0.75rem 0.875rem",
        align: "left",
        textMaxWidth: "100%",
        minWidth: 200,
        minHeight: 100,
        keepAspectRatio: false,
      };
    case "rect":
    default:
      return {
        inner: { borderRadius: 8 },
        textPadding: "0.5rem 0.875rem",
        align: "center",
        textMaxWidth: "92%",
        minWidth: 140,
        minHeight: 52,
        keepAspectRatio: false,
      };
  }
}

function mapSideToPosition(side: HandleSide): Position {
  switch (side) {
    case "top":
      return Position.Top;
    case "right":
      return Position.Right;
    case "bottom":
      return Position.Bottom;
    case "left":
      return Position.Left;
    default: {
      const _exhaustive: never = side;
      return _exhaustive;
    }
  }
}

/**
 * Frame compartilhado por todos os node-types do React Flow.
 *
 * Responsabilidades:
 *  - Renderiza forma e cor pelo `type` (consulta `NODE_PALETTE`).
 *  - Edição inline do label (clique duplo → input).
 *  - Texto centralizado e responsivo (Feature A.1).
 *  - Resize manual via `NodeResizer` (Feature A.2).
 *  - Overlay de atribuição IA/humano (Feature 02.07).
 *  - Badge de comentários (Feature 02.03).
 *  - Handles de conexão (`Handle source / target`).
 */
export const NodeFrame = memo(function NodeFrame({
  id,
  data,
  selected,
  shape = "rect",
  type,
  children,
  showHandles: showHandlesOverride,
}: NodeFrameProps) {
  const { showHandles: contextShowHandles, events: handleEvents } =
    useNodeHandleVisibilityBinding(id);
  const handlesVisible = showHandlesOverride ?? contextShowHandles;
  const selectedNodeCount = useStore(
    (s) => s.nodes.filter((n) => n.selected && n.type !== "lane").length
  );
  const { setNodes } = useReactFlow();
  const actions = useEditorActions();
  const palette = NODE_PALETTE[type];
  const nodeData = data as unknown as FlowNodeData;
  const showOperational = OPERATIONAL_NODE_TYPES.has(type);
  const commentsCount =
    ((data as Record<string, unknown>).__commentsCount as number | undefined) ??
    0;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(nodeData.label);
  const [lastLabel, setLastLabel] = useState(nodeData.label);
  const [showTypeSwitcher, setShowTypeSwitcher] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const typeSwitcherRef = useRef<HTMLDivElement>(null);

  // Resincroniza `draft` quando o label do nó muda externamente
  // (chat IA, undo, etc.). Pattern "state during render" do React
  // (https://react.dev/reference/react/useState#storing-information-from-previous-renders).
  if (lastLabel !== nodeData.label) {
    setLastLabel(nodeData.label);
    setDraft(nodeData.label);
  }

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  // Permite que comandos externos (context menu, toolbar) iniciem edição.
  useEffect(() => {
    function onStart(e: Event) {
      const detail = (e as CustomEvent<{ nodeId: string }>).detail;
      if (detail?.nodeId === id) setEditing(true);
    }
    window.addEventListener(START_EDITING_EVENT, onStart);
    return () => window.removeEventListener(START_EDITING_EVENT, onStart);
  }, [id]);

  // Submenu "Mudar tipo" (Feature J): fecha em click fora ou Esc.
  useEffect(() => {
    if (!showTypeSwitcher) return;
    function onDocClick(e: MouseEvent) {
      if (!typeSwitcherRef.current?.contains(e.target as Node)) {
        setShowTypeSwitcher(false);
      }
    }
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") setShowTypeSwitcher(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [showTypeSwitcher]);

  // Fecha o submenu de "Mudar tipo" assim que o nó deixa de estar
  // selecionado — pattern "state during render" do React.
  if (!selected && showTypeSwitcher) {
    setShowTypeSwitcher(false);
  }

  function commit() {
    const next =
      (inputRef.current?.value ?? "").trim() || palette.defaultLabel;
    setEditing(false);
    if (next === nodeData.label) return;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const existing = n.data as unknown as FlowNodeData;
        const merged: FlowNodeData = {
          ...existing,
          label: next,
          source:
            existing.source === "ai-generated" ? "human" : existing.source,
        };
        return {
          ...n,
          data: merged as unknown as Record<string, unknown>,
        };
      })
    );
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const plain = e.clipboardData.getData("text/plain");
    const input = inputRef.current;
    if (!input) return;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const next = draft.slice(0, start) + plain + draft.slice(end);
    setDraft(next);
    input.value = next;
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDraft(nodeData.label);
      setEditing(false);
    }
  }

  const meta = useMemo(() => shapeMetaFor(shape), [shape]);
  const isAiGenerated = nodeData.source === "ai-generated";

  const innerStyle = useMemo<CSSProperties>(
    () => ({
      position: "relative",
      width: "100%",
      height: "100%",
      minWidth: meta.minWidth,
      minHeight: meta.minHeight,
      background: palette.colorVar,
      border: `1px solid ${
        selected ? "rgb(var(--c-accent))" : palette.borderVar
      }`,
      color: "rgb(var(--c-text))",
      fontWeight: 500,
      boxShadow: selected
        ? "0 0 0 3px rgba(var(--c-accent), 0.25)"
        : "0 1px 4px rgba(0,0,0,0.35)",
      display: "flex",
      alignItems: "center",
      justifyContent: meta.align === "center" ? "center" : "flex-start",
      overflow: "hidden",
      containerType: "inline-size" as CSSProperties["containerType"],
      ...meta.inner,
    }),
    [palette.colorVar, palette.borderVar, selected, meta]
  );

  const textBlockStyle = useMemo<CSSProperties>(
    () => ({
      position: "relative",
      zIndex: 1,
      width: meta.textMaxWidth,
      maxWidth: meta.textMaxWidth,
      padding: meta.textPadding,
      textAlign: meta.align,
      fontSize: "clamp(11px, calc(0.9cqi + 10px), 15px)",
      lineHeight: 1.3,
      wordBreak: "break-word",
      overflowWrap: "anywhere",
      hyphens: "auto",
    }),
    [meta]
  );

  const renderHandle = (
    handleId: string,
    handleType: "source" | "target",
    side: HandleSide
  ) => {
    const placement = getHandlePlacement(shape, side);
    const position = mapSideToPosition(side);
    const background =
      handleType === "target"
        ? "rgb(var(--c-primary))"
        : "rgb(var(--c-accent))";

    if (!placement) {
      return (
        <Handle
          id={handleId}
          type={handleType}
          position={position}
          onMouseEnter={handleEvents.onHandleMouseEnter}
          style={{ background }}
        />
      );
    }

    return (
      <Handle
        id={handleId}
        type={handleType}
        position={position}
        onMouseEnter={handleEvents.onHandleMouseEnter}
        style={{
          left: placement.left,
          top: placement.top,
          transform: "translate(-50%, -50%)",
          background,
        }}
      />
    );
  };

  return (
    <>
      <NodeResizer
        isVisible={canEditNodeLabel(selectedNodeCount, selected)}
        minWidth={meta.minWidth}
        minHeight={meta.minHeight}
        keepAspectRatio={meta.keepAspectRatio}
        handleClassName="flow-node-resizer-handle"
        lineStyle={{
          borderColor: "rgba(255, 255, 255, 0.2)",
          borderWidth: 1,
        }}
        handleStyle={{
          width: 6,
          height: 6,
          borderRadius: 2,
          background: "rgba(255, 255, 255, 0.45)",
          border: "1px solid rgba(0, 0, 0, 0.4)",
        }}
      />

      {actions && (
        <NodeToolbar
          isVisible={canEditNodeLabel(selectedNodeCount, selected) && !editing}
          position={Position.Top}
          offset={8}
        >
          <div
            ref={typeSwitcherRef}
            className="relative flex flex-col items-center"
          >
            <div className="flex items-center gap-0.5 rounded-md border border-white/10 bg-foursys-surface/95 px-1 py-0.5 shadow-md">
              <button
                type="button"
                title="Editar texto"
                onClick={() => setEditing(true)}
                className="h-6 w-6 inline-flex items-center justify-center rounded text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Comentários"
                onClick={() => actions.openComments(id)}
                className="h-6 w-6 inline-flex items-center justify-center rounded text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
              >
                <MessageSquarePlus className="h-3 w-3" />
              </button>
              {showOperational && (
                <button
                  type="button"
                  title="Detalhes operacionais"
                  onClick={() => actions.openNodeProperties(id)}
                  className="h-6 w-6 inline-flex items-center justify-center rounded text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                title="Mudar tipo"
                aria-expanded={showTypeSwitcher}
                onClick={() => setShowTypeSwitcher((v) => !v)}
                className={`h-6 w-6 inline-flex items-center justify-center rounded hover:text-foursys-text hover:bg-white/5 ${
                  showTypeSwitcher
                    ? "text-foursys-accent"
                    : "text-foursys-text-muted"
                }`}
              >
                <Shapes className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Duplicar"
                onClick={() => actions.duplicateNode(id)}
                className="h-6 w-6 inline-flex items-center justify-center rounded text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
              >
                <Copy className="h-3 w-3" />
              </button>
              <span className="mx-0.5 h-3 w-px bg-white/10" />
              <button
                type="button"
                title="Excluir"
                onClick={() => actions.removeNode(id)}
                className="h-6 w-6 inline-flex items-center justify-center rounded text-foursys-text-muted hover:text-foursys-danger hover:bg-white/5"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>

            {showTypeSwitcher && (
              <div
                role="menu"
                className="absolute top-[calc(100%+6px)] left-1/2 -translate-x-1/2 z-30 rounded-md border border-white/10 bg-foursys-surface shadow-lg p-1 min-w-[180px]"
              >
                <div className="px-1.5 pt-0.5 pb-1 text-[10px] uppercase tracking-wider text-foursys-text-muted">
                  Converter em
                </div>
                <div className="grid grid-cols-2 gap-0.5">
                  {CONVERTIBLE_TYPES.map((t) => {
                    const palette = NODE_PALETTE[t];
                    const Icon = palette.icon;
                    const isCurrent = t === type;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={isCurrent}
                        onClick={() => {
                          actions.changeNodeType(id, t);
                          setShowTypeSwitcher(false);
                        }}
                        className={`flex items-center gap-1 px-1.5 py-1 rounded text-left text-[11px] ${
                          isCurrent
                            ? "bg-white/5 text-foursys-text-muted cursor-default"
                            : "hover:bg-white/5 text-foursys-text"
                        }`}
                      >
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 2,
                            background: palette.borderVar,
                            display: "inline-block",
                          }}
                        />
                        <Icon className="h-3 w-3 text-foursys-text-muted" />
                        <span>{palette.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </NodeToolbar>
      )}

      {/*
        Wrapper externo sem overflow/clip: serve como contexto de
        posicionamento para badges (que ficam fora do recorte do clip-path)
        e para os handles do React Flow. O inner abaixo concentra
        background/borda/clipPath e o overflow:hidden necessário para a
        forma visual.
      */}
      <div
        className={cn(
          "flow-node-hover-zone",
          handlesVisible && "flow-node--handles-visible"
        )}
        onMouseEnter={handleEvents.onMouseEnter}
        onMouseLeave={handleEvents.onMouseLeave}
        style={{ position: "relative", width: "100%", height: "100%" }}
      >
        <div
          onDoubleClick={() => {
            if (canEditNodeLabel(selectedNodeCount, selected)) {
              setEditing(true);
            }
          }}
          style={innerStyle}
        >
          {isAiGenerated && (
            <div
              aria-hidden
              style={{
                position: "absolute",
                inset: 0,
                background: "var(--flow-ai-overlay)",
                pointerEvents: "none",
                clipPath: meta.inner.clipPath as string | undefined,
                borderRadius: meta.inner.borderRadius as
                  | string
                  | number
                  | undefined,
              }}
            />
          )}

          <div style={textBlockStyle}>
            {editing ? (
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                style={{
                  width: "100%",
                  outline: "none",
                  border: "none",
                  background: "transparent",
                  cursor: "text",
                  fontWeight: 500,
                  color: "inherit",
                  fontSize: "inherit",
                  lineHeight: "inherit",
                  textAlign: "inherit",
                }}
              />
            ) : (
              <div>{nodeData.label}</div>
            )}
            {showOperational && (
              <NodeOperationalBadges
                data={nodeData}
                simpleView={Boolean(
                  (nodeData as FlowNodeData & { __simpleView?: boolean })
                    .__simpleView
                )}
              />
            )}
            {children}
          </div>
        </div>

        <AiSourceBadge
          source={nodeData.source}
          aiModel={nodeData.ai_model}
          className="absolute -top-2 -right-2"
        />

        {commentsCount > 0 && (
          <span
            title={`${commentsCount} comentário(s)`}
            style={{
              position: "absolute",
              bottom: -8,
              right: -8,
              minWidth: 18,
              height: 18,
              padding: "0 5px",
              borderRadius: 9,
              background: "rgb(var(--c-accent))",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 10,
              gap: 2,
              zIndex: 3,
              border: "2px solid rgb(var(--c-surface))",
              pointerEvents: "none",
            }}
          >
            <MessageSquare size={9} />
            {commentsCount}
          </span>
        )}

        <>
          {renderHandle("top-t", "target", "top")}
          {renderHandle("top-s", "source", "top")}
          {renderHandle("right-t", "target", "right")}
          {renderHandle("right-s", "source", "right")}
          {renderHandle("bottom-t", "target", "bottom")}
          {renderHandle("bottom-s", "source", "bottom")}
          {renderHandle("left-t", "target", "left")}
          {renderHandle("left-s", "source", "left")}
        </>
      </div>
    </>
  );
});
