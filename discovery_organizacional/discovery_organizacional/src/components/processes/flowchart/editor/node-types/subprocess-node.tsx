"use client";

import {
  NodeResizer,
  NodeToolbar,
  Position,
  useReactFlow,
  useStore,
  type NodeProps,
} from "@xyflow/react";
import { canEditNodeLabel } from "@/lib/flowchart/flow-edit-guard";
import { Layers, Link2, Pencil } from "lucide-react";
import { NODE_PALETTE } from "@/lib/flowchart/node-palette";
import {
  SUBPROCESS_ACCENT_PRESETS,
  normalizeAccentColor,
  resolveSubprocessBoxStyle,
} from "@/lib/flowchart/subprocess-visual-style";
import { SubflowRichtextEditor } from "./subflow-richtext-editor";
import { useEditorActions } from "../editor-actions-context";
import type { FlowNodeData } from "@/types";
import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

const DEFAULT_WIDTH = 420;
const DEFAULT_HEIGHT = 300;

export const SubprocessNode = memo(function SubprocessNode(props: NodeProps) {
  const { id, data, selected, width, height } = props;
  const { setNodes } = useReactFlow();
  const actions = useEditorActions();
  const selectedNodeCount = useStore(
    (s) => s.nodes.filter((n) => n.selected && n.type !== "lane").length
  );
  const childCount = useStore(
    (s) =>
      s.nodes.filter((n) => (n as { parentId?: string }).parentId === id).length
  );
  const showSingleNodeChrome = canEditNodeLabel(selectedNodeCount, !!selected);
  const palette = NODE_PALETTE.subprocess;
  const nodeData = data as unknown as FlowNodeData & {
    richtextContent?: string;
  };

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(nodeData.label);
  const [lastLabel, setLastLabel] = useState(nodeData.label);
  const inputRef = useRef<HTMLInputElement>(null);

  if (lastLabel !== nodeData.label) {
    setLastLabel(nodeData.label);
    setDraft(nodeData.label);
  }

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commitTitle = useCallback(() => {
    const next = (inputRef.current?.value ?? draft).trim() || palette.defaultLabel;
    setEditing(false);
    if (next === nodeData.label) return;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const existing = n.data as unknown as FlowNodeData;
        return {
          ...n,
          data: {
            ...existing,
            label: next,
            source:
              existing.source === "ai-generated" ? "human" : existing.source,
          } as unknown as Record<string, unknown>,
        };
      })
    );
  }, [draft, id, nodeData.label, palette.defaultLabel, setNodes]);

  const handleRichtextChange = useCallback(
    (html: string) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          const existing = n.data as unknown as FlowNodeData & {
            richtextContent?: string;
          };
          return {
            ...n,
            data: {
              ...existing,
              richtextContent: html,
              source:
                existing.source === "ai-generated" ? "human" : existing.source,
            } as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [id, setNodes]
  );

  const setAccentColor = useCallback(
    (accentColor: string | undefined) => {
      const isAllowedPreset =
        accentColor === undefined ||
        SUBPROCESS_ACCENT_PRESETS.some((preset) => preset.hex === accentColor);
      if (!isAllowedPreset) return;

      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          const existing = n.data as unknown as FlowNodeData;
          const nextData: FlowNodeData = {
            ...existing,
            source:
              existing.source === "ai-generated" ? "human" : existing.source,
          };

          if (accentColor) {
            nextData.accent_color = accentColor;
          } else {
            delete nextData.accent_color;
          }

          return {
            ...n,
            data: nextData as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [id, setNodes]
  );

  function onTitleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitTitle();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDraft(nodeData.label);
      setEditing(false);
    }
  }

  const w = width ?? DEFAULT_WIDTH;
  const h = height ?? DEFAULT_HEIGHT;
  const activeAccent = normalizeAccentColor(nodeData.accent_color);
  const boxStyle = resolveSubprocessBoxStyle({
    accentColor: activeAccent,
    selected: !!selected,
  });
  const accentStripColor = activeAccent ?? "var(--flow-subflow-border)";

  return (
    <>
      <NodeResizer
        isVisible={showSingleNodeChrome}
        minWidth={280}
        minHeight={180}
        handleStyle={{
          width: 6,
          height: 6,
          borderRadius: 2,
          background: "rgb(var(--c-accent))",
        }}
      />
      <NodeToolbar
        isVisible={showSingleNodeChrome && !editing}
        position={Position.Top}
        offset={12}
      >
        <div className="flex items-center gap-1 rounded-md border border-white/10 bg-foursys-surface/95 px-1.5 py-1 shadow-md">
          <button
            type="button"
            title="Editar texto"
            className="flex h-9 w-9 items-center justify-center rounded text-foursys-text-muted hover:bg-white/5 hover:text-foursys-text"
            onClick={() => setEditing(true)}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Grupo de automação"
            className="flex h-9 w-9 items-center justify-center rounded text-foursys-text-muted hover:bg-white/5 hover:text-foursys-accent"
            onClick={() => actions?.openSubprocessProperties(id)}
          >
            <Link2 className="h-4 w-4" />
          </button>
          <div className="mx-1 h-5 w-px bg-white/10" aria-hidden="true" />
          <div className="flex items-center gap-0.5" aria-label="Cor do bloco">
            {SUBPROCESS_ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={`Cor ${preset.label}`}
                aria-label={`Aplicar cor ${preset.label}`}
                className="h-4 w-4 rounded-sm border border-white/20 hover:scale-110"
                style={{
                  background: preset.hex,
                  boxShadow:
                    activeAccent === preset.hex
                      ? "0 0 0 2px rgb(var(--c-accent))"
                      : undefined,
                }}
                onClick={() => setAccentColor(preset.hex)}
              />
            ))}
            <button
              type="button"
              title="Cor padrão"
              aria-label="Restaurar cor padrão"
              className="ml-1 rounded px-1.5 py-0.5 text-[10px] text-foursys-text-muted hover:bg-white/5 hover:text-foursys-text"
              onClick={() => setAccentColor(undefined)}
            >
              Padrão
            </button>
          </div>
        </div>
      </NodeToolbar>

      <div
        style={{
          width: w,
          height: h,
          position: "relative",
          display: "flex",
          flexDirection: "column",
          ...boxStyle,
          overflow: "hidden",
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: "0 auto 0 0",
            width: 3,
            background: accentStripColor,
            zIndex: 1,
          }}
        />
        <div
          className="flex items-center gap-2 px-3 pl-4"
          style={{
            height: 36,
            flexShrink: 0,
            background: "transparent",
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (showSingleNodeChrome) setEditing(true);
          }}
        >
          <Layers
            className="h-4 w-4 shrink-0"
            style={{ color: accentStripColor }}
          />
          {editing ? (
            <input
              ref={inputRef}
              className="nodrag min-w-0 flex-1 text-sm font-semibold"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={onTitleKeyDown}
              style={{
                background: "transparent",
                border: "none",
                outline: "none",
                color: "rgb(var(--c-text))",
              }}
            />
          ) : (
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foursys-text">
              {nodeData.label || palette.defaultLabel}
            </span>
          )}
        </div>

        <div
          className="subflow-richtext relative flex min-h-0 flex-1 flex-col"
          style={{
            background: "transparent",
            padding: "8px 16px",
          }}
        >
          <SubflowRichtextEditor
            content={nodeData.richtextContent ?? ""}
            editable={Boolean(selected)}
            onChange={handleRichtextChange}
          />
          {selected && childCount === 0 && (
            <div
              className="pointer-events-none absolute inset-x-4 bottom-2 flex items-center justify-center rounded border border-dashed text-[10px]"
              style={{
                top: "50%",
                borderColor: "var(--flow-subflow-drop-hint)",
                color: "var(--flow-subflow-richtext-placeholder)",
                opacity: 0.5,
              }}
            >
              Arraste nós para cá
            </div>
          )}
        </div>
      </div>
    </>
  );
});
