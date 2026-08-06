"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Database,
  Edit3,
  Eye,
  GripHorizontal,
  Loader2,
  MessageSquarePlus,
  Trash2,
  X,
} from "lucide-react";
import { SourceBadge } from "@/components/ui/source-badge";
import type {
  CommentType,
  FlowNodeComment,
  FlowReference,
} from "@/types";

const COMMENT_TYPES: { value: CommentType; label: string; color: string }[] = [
  { value: "nota", label: "Nota", color: "bg-blue-500/30 border-blue-300/40" },
  {
    value: "regra_de_negocio",
    label: "Regra de negócio",
    color: "bg-purple-500/30 border-purple-300/40",
  },
  { value: "sla", label: "SLA", color: "bg-amber-500/30 border-amber-300/40" },
  {
    value: "excecao",
    label: "Exceção",
    color: "bg-rose-500/30 border-rose-300/40",
  },
  {
    value: "pergunta",
    label: "Pergunta",
    color: "bg-cyan-500/30 border-cyan-300/40",
  },
];

interface Props {
  open: boolean;
  onClose: () => void;
  /** Coords no viewport onde o popover deve ancorar (canto sup-esq). */
  anchor?: { x: number; y: number } | null;
  selectedNodeId: string | null;
  selectedNodeLabel: string | null;
  comments: FlowNodeComment[];
  knownSystems?: string[];
  onCreate: (input: {
    node_id: string | null;
    text: string;
    type?: CommentType | null;
    references_jsonb?: FlowReference[];
  }) => Promise<FlowNodeComment>;
  onUpdate: (
    commentId: string,
    patch: {
      text?: string;
      type?: CommentType | null;
      references_jsonb?: FlowReference[];
    }
  ) => Promise<FlowNodeComment>;
  onDelete: (commentId: string) => Promise<void>;
}

/**
 * Popover NÃO-modal de comentários do nó selecionado (Feature B).
 *
 * Diferenças vs. `NodeCommentPanel` (Sheet):
 *  - Não bloqueia interação com o canvas (sem backdrop).
 *  - Ancora ao nó via prop `anchor` (clientX/Y no viewport).
 *  - Anima entrada/saída com CSS leve.
 *  - Fecha em Esc; clique fora NÃO fecha (para permitir interagir com canvas
 *    sem perder o popover). Botão X explícito.
 */
const POPOVER_WIDTH = 360;
const POPOVER_MIN_VISIBLE = 48;

export function NodeCommentPopover({
  open,
  onClose,
  anchor,
  selectedNodeId,
  selectedNodeLabel,
  comments,
  knownSystems = [],
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const filtered = useMemo(
    () => comments.filter((c) => c.node_id === selectedNodeId),
    [comments, selectedNodeId]
  );

  // Esc fecha.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Calcula posição final mantendo o popover dentro do viewport.
  const position = useMemo(() => {
    if (!anchor) return { left: 24, top: 80 };
    const margin = 12;
    const maxLeft =
      typeof window !== "undefined"
        ? window.innerWidth - POPOVER_WIDTH - margin
        : 0;
    const maxTop =
      typeof window !== "undefined" ? window.innerHeight - 360 : 0;
    return {
      left: Math.min(Math.max(margin, anchor.x + 16), Math.max(margin, maxLeft)),
      top: Math.min(Math.max(margin, anchor.y - 24), Math.max(margin, maxTop)),
    };
  }, [anchor]);

  // Feature H: drag interno do popover.
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 });
  const [dragging, setDragging] = useState(false);
  const [lastNodeId, setLastNodeId] = useState<string | null>(selectedNodeId);

  // Reseta o deslocamento quando o popover passa a apontar para outro nó —
  // pattern "state during render" do React.
  if (lastNodeId !== selectedNodeId) {
    setLastNodeId(selectedNodeId);
    setDragOffset({ dx: 0, dy: 0 });
  }

  const clamp = useCallback((left: number, top: number) => {
    if (typeof window === "undefined") return { left, top };
    const maxLeft = window.innerWidth - POPOVER_MIN_VISIBLE;
    const minLeft = -(POPOVER_WIDTH - POPOVER_MIN_VISIBLE);
    const maxTop = window.innerHeight - POPOVER_MIN_VISIBLE;
    return {
      left: Math.min(Math.max(minLeft, left), maxLeft),
      top: Math.min(Math.max(0, top), maxTop),
    };
  }, []);

  const startDrag = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      if (
        target.closest("button") ||
        target.closest("input") ||
        target.closest("textarea") ||
        target.closest('[data-no-drag="true"]')
      ) {
        return;
      }
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const startOffset = { ...dragOffset };
      setDragging(true);

      function onMove(ev: MouseEvent) {
        const nextLeft =
          position.left + startOffset.dx + (ev.clientX - startX);
        const nextTop =
          position.top + startOffset.dy + (ev.clientY - startY);
        const clamped = clamp(nextLeft, nextTop);
        setDragOffset({
          dx: clamped.left - position.left,
          dy: clamped.top - position.top,
        });
      }
      function onUp() {
        setDragging(false);
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      }
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [dragOffset, position.left, position.top, clamp]
  );

  if (!open || !selectedNodeId) return null;

  const finalLeft = position.left + dragOffset.dx;
  const finalTop = position.top + dragOffset.dy;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Comentários do nó"
      data-state={open ? "open" : "closed"}
      style={{
        position: "fixed",
        left: finalLeft,
        top: finalTop,
        width: POPOVER_WIDTH,
        maxHeight: "60vh",
        zIndex: 55,
        transformOrigin: "left center",
        animation: dragging
          ? undefined
          : "flowComment-in 160ms cubic-bezier(0.16, 1, 0.3, 1) both",
        boxShadow: dragging
          ? "0 25px 50px rgba(0,0,0,0.7)"
          : undefined,
      }}
      className="flex flex-col rounded-lg border border-white/10 bg-foursys-surface text-foursys-text shadow-2xl overflow-hidden"
    >
      <style>{`
        @keyframes flowComment-in {
          from {
            opacity: 0;
            transform: scale(0.96) translateX(-8px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateX(0);
          }
        }
      `}</style>

      <div
        onMouseDown={startDrag}
        title="Arraste para mover"
        style={{
          cursor: dragging ? "grabbing" : "grab",
          userSelect: "none",
        }}
        className="flex items-start gap-2 px-3 py-2 border-b border-white/5"
      >
        <GripHorizontal
          className="mt-0.5 h-3.5 w-3.5 text-foursys-text-muted shrink-0"
          aria-hidden
        />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted">
            Comentários
          </p>
          {selectedNodeLabel && (
            <p className="text-sm truncate" title={selectedNodeLabel}>
              {selectedNodeLabel}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Fechar"
          data-no-drag="true"
          className="h-7 w-7 inline-flex items-center justify-center rounded text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-2">
        {filtered.length === 0 ? (
          <p className="text-xs text-foursys-text-muted italic">
            Nenhum comentário neste nó ainda.
          </p>
        ) : (
          filtered.map((c) => (
            <CommentCard
              key={c.id}
              comment={c}
              knownSystems={knownSystems}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))
        )}
      </div>

      <div className="border-t border-white/5 p-2">
        <NewCommentForm
          nodeId={selectedNodeId}
          knownSystems={knownSystems}
          onCreate={onCreate}
        />
      </div>
    </div>
  );
}

interface CardProps {
  comment: FlowNodeComment;
  knownSystems: string[];
  onUpdate: Props["onUpdate"];
  onDelete: Props["onDelete"];
}

function CommentCard({ comment, knownSystems, onUpdate, onDelete }: CardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text);
  const [type, setType] = useState<CommentType | null>(comment.type);
  const [busy, setBusy] = useState(false);
  const [refs, setRefs] = useState<FlowReference[]>(comment.references_jsonb);

  async function save() {
    setBusy(true);
    try {
      await onUpdate(comment.id, {
        text: draft.trim(),
        type,
        references_jsonb: refs,
      });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Excluir este comentário?")) return;
    setBusy(true);
    try {
      await onDelete(comment.id);
    } finally {
      setBusy(false);
    }
  }

  function toggleRef(system: string) {
    setRefs((prev) => {
      const idx = prev.findIndex(
        (r) => r.type === "system" && r.label === system
      );
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      return [...prev, { type: "system", id: system, label: system }];
    });
  }

  const typeMeta = COMMENT_TYPES.find((t) => t.value === comment.type);

  return (
    <Card>
      <CardContent className="p-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          {typeMeta ? (
            <Badge
              className={`text-[10px] ${typeMeta.color}`}
              variant="outline"
            >
              {typeMeta.label}
            </Badge>
          ) : (
            <span className="text-[10px] text-foursys-text-muted">
              Sem tipo
            </span>
          )}
          <div className="flex items-center gap-1">
            <SourceBadge
              source={comment.source}
              at={comment.updated_at}
              size="xs"
            />
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => setEditing((v) => !v)}
              disabled={busy}
              title={editing ? "Visualizar" : "Editar"}
            >
              {editing ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <Edit3 className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={remove}
              disabled={busy}
              title="Excluir"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5 text-foursys-danger" />
              )}
            </Button>
          </div>
        </div>

        {editing ? (
          <div className="space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              className="w-full text-sm bg-foursys-surface border border-white/15 rounded px-2 py-1.5 outline-none focus:border-foursys-accent resize-y"
            />
            <TypeSelector value={type} onChange={setType} />
            <SystemRefSelector
              systems={knownSystems}
              selected={refs}
              onToggle={toggleRef}
            />
            <div className="flex justify-end gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDraft(comment.text);
                  setType(comment.type);
                  setRefs(comment.references_jsonb);
                  setEditing(false);
                }}
                disabled={busy}
              >
                Cancelar
              </Button>
              <Button size="sm" onClick={save} disabled={busy}>
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Salvar"
                )}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="prose prose-invert prose-sm max-w-none text-sm leading-relaxed">
              <ReactMarkdown>{comment.text}</ReactMarkdown>
            </div>
            {comment.references_jsonb.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {comment.references_jsonb.map((r, i) => (
                  <Badge
                    key={`${r.type}-${r.id}-${i}`}
                    variant="secondary"
                    className="text-[10px] inline-flex items-center gap-1"
                  >
                    <Database className="h-2.5 w-2.5" />
                    {r.label}
                  </Badge>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

interface NewProps {
  nodeId: string;
  knownSystems: string[];
  onCreate: Props["onCreate"];
}

function NewCommentForm({ nodeId, knownSystems, onCreate }: NewProps) {
  const [text, setText] = useState("");
  const [type, setType] = useState<CommentType | null>(null);
  const [refs, setRefs] = useState<FlowReference[]>([]);
  const [busy, setBusy] = useState(false);

  function toggleRef(system: string) {
    setRefs((prev) => {
      const idx = prev.findIndex(
        (r) => r.type === "system" && r.label === system
      );
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      return [...prev, { type: "system", id: system, label: system }];
    });
  }

  async function submit() {
    const trimmed = text.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await onCreate({
        node_id: nodeId,
        text: trimmed,
        type,
        references_jsonb: refs,
      });
      setText("");
      setType(null);
      setRefs([]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        placeholder="Novo comentário (suporta Markdown)…"
        className="w-full text-sm bg-foursys-surface border border-white/15 rounded px-2 py-1.5 outline-none focus:border-foursys-accent resize-y"
      />
      <TypeSelector value={type} onChange={setType} />
      <SystemRefSelector
        systems={knownSystems}
        selected={refs}
        onToggle={toggleRef}
      />
      <div className="flex justify-end">
        <Button size="sm" onClick={submit} disabled={busy || !text.trim()}>
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
          ) : (
            <MessageSquarePlus className="h-3.5 w-3.5 mr-1" />
          )}
          Adicionar
        </Button>
      </div>
    </div>
  );
}

function TypeSelector({
  value,
  onChange,
}: {
  value: CommentType | null;
  onChange: (next: CommentType | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {COMMENT_TYPES.map((t) => (
        <button
          key={t.value}
          type="button"
          className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
            value === t.value
              ? `${t.color} text-foursys-text`
              : "border-white/10 text-foursys-text-muted hover:text-foursys-text"
          }`}
          onClick={() => onChange(value === t.value ? null : t.value)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function SystemRefSelector({
  systems,
  selected,
  onToggle,
}: {
  systems: string[];
  selected: FlowReference[];
  onToggle: (system: string) => void;
}) {
  if (systems.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {systems.map((s) => {
        const active = selected.some(
          (r) => r.type === "system" && r.label === s
        );
        return (
          <button
            key={s}
            type="button"
            className={`text-[10px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1 transition-colors ${
              active
                ? "border-foursys-accent text-foursys-accent bg-foursys-accent/10"
                : "border-white/10 text-foursys-text-muted hover:text-foursys-text"
            }`}
            onClick={() => onToggle(s)}
          >
            <Database className="h-2.5 w-2.5" />
            {s}
          </button>
        );
      })}
    </div>
  );
}
