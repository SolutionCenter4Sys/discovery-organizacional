"use client";

import { useEffect, useRef } from "react";
import {
  CheckCircle2,
  Copy,
  MessageSquarePlus,
  Pencil,
  Shapes,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { NODE_PALETTE } from "@/lib/flowchart/node-palette";
import type { FlowNodeType, SourceAttribution } from "@/types";

/** Tipos com painel de metadados operacionais (espelha NodeFrame). */
const OPERATIONAL_NODE_TYPES = new Set<FlowNodeType>(["action", "decision"]);

/**
 * Menu de contexto (Feature D.3) exibido ao clicar com o botão direito num nó.
 *
 * É um menu flutuante posicionado absolutamente no viewport, sem dependência
 * de Radix / base-ui. Fecha em click fora, scroll ou Esc.
 */
interface NodeMenuProps {
  x: number;
  y: number;
  nodeId: string;
  nodeType?: FlowNodeType;
  nodeSource?: SourceAttribution;
  onClose: () => void;
  onOpenComments: (nodeId: string) => void;
  onOpenNodeProperties?: (nodeId: string) => void;
  onStartEditing: (nodeId: string) => void;
  onMarkReviewed?: () => void;
  onDuplicate: (nodeId: string) => void;
  onRemove: (nodeId: string) => void;
  onChangeType: (nodeId: string, next: FlowNodeType) => void;
}

/**
 * Tipos de nós oferecidos como destino na ação "Converter em" do menu de
 * contexto e no submenu "Mudar tipo" da NodeToolbar (Feature J).
 * Mantido aqui para evitar duplicação entre os dois pontos de UI.
 */
export const CONVERTIBLE_TYPES: FlowNodeType[] = [
  "start",
  "action",
  "decision",
  "subprocess",
  "system",
  "data",
  "end",
];

export function NodeContextMenu({
  x,
  y,
  nodeId,
  nodeType,
  nodeSource,
  onClose,
  onOpenComments,
  onOpenNodeProperties,
  onStartEditing,
  onMarkReviewed,
  onDuplicate,
  onRemove,
  onChangeType,
}: NodeMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const showOperational =
    nodeType != null &&
    OPERATIONAL_NODE_TYPES.has(nodeType) &&
    onOpenNodeProperties != null;

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) onClose();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      style={{
        position: "fixed",
        top: y,
        left: x,
        zIndex: 60,
        minWidth: 180,
      }}
      className="rounded-md border border-white/10 bg-foursys-surface text-foursys-text shadow-xl py-1 text-xs"
    >
      <MenuItem
        icon={<MessageSquarePlus className="h-3.5 w-3.5" />}
        label="Comentários"
        onClick={() => {
          onOpenComments(nodeId);
          onClose();
        }}
      />
      <MenuItem
        icon={<Pencil className="h-3.5 w-3.5" />}
        label="Editar texto"
        onClick={() => {
          onStartEditing(nodeId);
          onClose();
        }}
      />
      {showOperational && (
        <MenuItem
          icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
          label="Detalhes operacionais"
          onClick={() => {
            onOpenNodeProperties(nodeId);
            onClose();
          }}
        />
      )}
      {nodeSource === "ai-generated" && onMarkReviewed && (
        <MenuItem
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          label="Marcar como revisado"
          onClick={() => {
            onMarkReviewed();
            onClose();
          }}
        />
      )}
      <MenuItem
        icon={<Copy className="h-3.5 w-3.5" />}
        label="Duplicar"
        onClick={() => {
          onDuplicate(nodeId);
          onClose();
        }}
      />
      <Separator />
      <SubLabel icon={<Shapes className="h-3 w-3" />}>Converter em</SubLabel>
      <div className="grid grid-cols-2 gap-0.5 px-1 pb-1">
        {CONVERTIBLE_TYPES.map((t) => {
          const palette = NODE_PALETTE[t];
          const Icon = palette.icon;
          return (
            <button
              key={t}
              type="button"
              onClick={() => {
                onChangeType(nodeId, t);
                onClose();
              }}
              className="flex items-center gap-1 px-1.5 py-1 rounded hover:bg-white/5 text-left"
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
              <span className="text-[11px]">{palette.shortLabel}</span>
            </button>
          );
        })}
      </div>
      <Separator />
      <MenuItem
        icon={<Trash2 className="h-3.5 w-3.5" />}
        label="Excluir"
        destructive
        onClick={() => {
          onRemove(nodeId);
          onClose();
        }}
      />
    </div>
  );
}

interface PaneMenuProps {
  x: number;
  y: number;
  /** Coords no espaço do flow (já passou por screenToFlowPosition). */
  flowPosition: { x: number; y: number };
  onClose: () => void;
  onAddNode: (type: FlowNodeType, position: { x: number; y: number }) => void;
  onAutoLayout: () => void;
}

/**
 * Menu de contexto do pane (Feature D.4) — clicar com botão direito no fundo.
 * Permite adicionar nós no ponto clicado.
 */
export function PaneContextMenu({
  x,
  y,
  flowPosition,
  onClose,
  onAddNode,
  onAutoLayout,
}: PaneMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) onClose();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      style={{
        position: "fixed",
        top: y,
        left: x,
        zIndex: 60,
        minWidth: 200,
      }}
      className="rounded-md border border-white/10 bg-foursys-surface text-foursys-text shadow-xl py-1 text-xs"
    >
      <SubLabel>Adicionar nó</SubLabel>
      <div className="grid grid-cols-2 gap-0.5 px-1 pb-1">
        {CONVERTIBLE_TYPES.map((t) => {
          const palette = NODE_PALETTE[t];
          const Icon = palette.icon;
          return (
            <button
              key={t}
              type="button"
              onClick={() => {
                onAddNode(t, flowPosition);
                onClose();
              }}
              className="flex items-center gap-1 px-1.5 py-1 rounded hover:bg-white/5 text-left"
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
              <span className="text-[11px]">{palette.shortLabel}</span>
            </button>
          );
        })}
      </div>
      <Separator />
      <MenuItem
        icon={<Shapes className="h-3.5 w-3.5" />}
        label="Auto-layout"
        onClick={() => {
          onAutoLayout();
          onClose();
        }}
      />
    </div>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  destructive,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-2 py-1.5 hover:bg-white/5 text-left ${
        destructive ? "text-foursys-danger" : ""
      }`}
    >
      <span className="text-foursys-text-muted">{icon}</span>
      {label}
    </button>
  );
}

function SubLabel({
  icon,
  children,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-1.5 px-2 pt-1 pb-0.5 text-[10px] uppercase tracking-wider text-foursys-text-muted">
      {icon}
      {children}
    </div>
  );
}

function Separator() {
  return <div className="my-1 h-px bg-white/5" />;
}
