"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { FlowNodeData } from "@/types";
import {
  getCatalogResponsibles,
  getCatalogSystems,
} from "@/lib/supabase-queries";
import type { CatalogResponsibleRow } from "@/lib/supabase-queries";
import type { CatalogSystem } from "@/types/catalog";
import {
  buildOperationalPatch,
  type OperationalNodePatch,
} from "@/lib/flowchart/build-operational-patch";

export type { OperationalNodePatch };

const POPOVER_WIDTH = 360;
const POPOVER_MIN_VISIBLE = 48;

function formStateFromData(data: FlowNodeData | null) {
  return {
    duration:
      data?.duration_minutes != null ? String(data.duration_minutes) : "",
    sla: data?.sla_minutes != null ? String(data.sla_minutes) : "",
    showAnimations: data?.show_transfer_animations !== false,
    selectedResponsibleIds: data?.responsible_ids ?? [],
    selectedSystemIds: data?.system_ids ?? [],
  };
}

interface ActionPropertyPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodeId: string | null;
  nodeLabel: string;
  data: FlowNodeData | null;
  onSave: (nodeId: string, patch: OperationalNodePatch) => void;
  /** Coords no viewport onde o popover ancora (canto sup-esq relativo ao nó). */
  anchor?: { x: number; y: number } | null;
}

/**
 * Popover NÃO-modal de detalhes operacionais (Phase 49).
 *
 * Paridade com `NodeCommentPopover`:
 *  - Sem backdrop — canvas permanece interagível
 *  - Esc / X fecham; clique fora NÃO fecha
 *  - Drag pelo header; âncora viewport
 *  - Salvar mantém o painel aberto
 *  - Troca de nó: auto-salva o anterior e troca o formulário
 */
export function ActionPropertyPanel({
  open,
  onOpenChange,
  nodeId,
  nodeLabel,
  data,
  onSave,
  anchor = null,
}: ActionPropertyPanelProps) {
  const initial = formStateFromData(data);
  const [duration, setDuration] = useState(initial.duration);
  const [sla, setSla] = useState(initial.sla);
  const [showAnimations, setShowAnimations] = useState(initial.showAnimations);
  const [selectedResponsibleIds, setSelectedResponsibleIds] = useState(
    initial.selectedResponsibleIds
  );
  const [selectedSystemIds, setSelectedSystemIds] = useState(
    initial.selectedSystemIds
  );
  const [responsibles, setResponsibles] = useState<CatalogResponsibleRow[]>([]);
  const [systems, setSystems] = useState<CatalogSystem[]>([]);
  const [respFilter, setRespFilter] = useState("");
  const [sysFilter, setSysFilter] = useState("");
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 });
  const [dragging, setDragging] = useState(false);
  const [boundNodeId, setBoundNodeId] = useState<string | null>(nodeId);

  const catalogRef = useRef({ responsibles, systems });
  const onSaveRef = useRef(onSave);
  const queuedFlushRef = useRef<{
    nodeId: string;
    form: ReturnType<typeof formStateFromData>;
  } | null>(null);

  useEffect(() => {
    catalogRef.current = { responsibles, systems };
  }, [responsibles, systems]);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Troca de nó: pattern "state during render" (paridade NodeCommentPopover).
  if (!open || !nodeId) {
    if (boundNodeId !== null) setBoundNodeId(null);
  } else if (boundNodeId !== nodeId) {
    if (boundNodeId) {
      // eslint-disable-next-line react-hooks/refs -- queue flush do nó anterior no pattern state-during-render
      queuedFlushRef.current = {
        nodeId: boundNodeId,
        form: {
          duration,
          sla,
          showAnimations,
          selectedResponsibleIds,
          selectedSystemIds,
        },
      };
    }
    setBoundNodeId(nodeId);
    const next = formStateFromData(data);
    setDuration(next.duration);
    setSla(next.sla);
    setShowAnimations(next.showAnimations);
    setSelectedResponsibleIds(next.selectedResponsibleIds);
    setSelectedSystemIds(next.selectedSystemIds);
    setRespFilter("");
    setSysFilter("");
    setDragOffset({ dx: 0, dy: 0 });
  }

  // Flush do nó anterior após a troca (sem setState).
  useEffect(() => {
    const queued = queuedFlushRef.current;
    if (!queued) return;
    queuedFlushRef.current = null;
    const patch = buildOperationalPatch(
      queued.form,
      catalogRef.current.responsibles,
      catalogRef.current.systems
    );
    onSaveRef.current(queued.nodeId, patch);
  });

  useEffect(() => {
    if (!open) return;
    void Promise.all([getCatalogResponsibles(), getCatalogSystems()])
      .then(([r, s]) => {
        setResponsibles(r);
        setSystems(s);
      })
      .catch(console.error);
  }, [open]);

  // Esc fecha.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const filteredResponsibles = useMemo(() => {
    const q = respFilter.trim().toLowerCase();
    if (!q) return responsibles.slice(0, 20);
    return responsibles
      .filter((r) => r.name.toLowerCase().includes(q))
      .slice(0, 20);
  }, [responsibles, respFilter]);

  const filteredSystems = useMemo(() => {
    const q = sysFilter.trim().toLowerCase();
    if (!q) return systems.slice(0, 20);
    return systems.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 20);
  }, [systems, sysFilter]);

  function toggleId(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  function handleSave() {
    if (!nodeId) return;
    onSave(
      nodeId,
      buildOperationalPatch(
        {
          duration,
          sla,
          showAnimations,
          selectedResponsibleIds,
          selectedSystemIds,
        },
        responsibles,
        systems
      )
    );
  }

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
        const nextTop = position.top + startOffset.dy + (ev.clientY - startY);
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

  if (!open || !nodeId) return null;

  const finalLeft = position.left + dragOffset.dx;
  const finalTop = position.top + dragOffset.dy;

  return (
    <div
      role="dialog"
      aria-label="Detalhes operacionais do nó"
      data-testid="action-property-popover"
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
        boxShadow: dragging ? "0 25px 50px rgba(0,0,0,0.7)" : undefined,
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
        className="flex items-start gap-2 px-3 py-2 border-b border-white/5 shrink-0"
      >
        <GripHorizontal
          className="mt-0.5 h-3.5 w-3.5 text-foursys-text-muted shrink-0"
          aria-hidden
        />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted">
            Detalhes da etapa
          </p>
          <p className="text-sm truncate" title={nodeLabel || "Ação"}>
            {nodeLabel || "Ação"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          title="Fechar"
          data-no-drag="true"
          className="h-7 w-7 inline-flex items-center justify-center rounded text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="duration">Duração (min)</Label>
            <Input
              id="duration"
              type="number"
              min={0}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="ex.: 15"
            />
          </div>
          <div>
            <Label htmlFor="sla">SLA meta (min)</Label>
            <Input
              id="sla"
              type="number"
              min={0}
              value={sla}
              onChange={(e) => setSla(e.target.value)}
              placeholder="ex.: 30"
            />
          </div>
        </div>

        <div>
          <Label>Responsáveis</Label>
          <Input
            className="mt-1 mb-2"
            placeholder="Buscar no catálogo…"
            value={respFilter}
            onChange={(e) => setRespFilter(e.target.value)}
          />
          <div className="flex flex-wrap gap-1 mb-2">
            {selectedResponsibleIds.map((id) => {
              const name =
                responsibles.find((r) => r.id === id)?.name ?? id.slice(0, 8);
              return (
                <Badge
                  key={id}
                  variant="secondary"
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedResponsibleIds((prev) =>
                      prev.filter((x) => x !== id)
                    )
                  }
                >
                  {name} ×
                </Badge>
              );
            })}
          </div>
          <div className="max-h-32 overflow-y-auto rounded border border-white/10 p-1 space-y-0.5">
            {filteredResponsibles.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`w-full text-left text-xs px-2 py-1 rounded hover:bg-white/5 ${
                  selectedResponsibleIds.includes(r.id)
                    ? "bg-foursys-accent/20 text-foursys-accent"
                    : ""
                }`}
                onClick={() =>
                  setSelectedResponsibleIds((prev) => toggleId(prev, r.id))
                }
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label>Sistemas</Label>
          <Input
            className="mt-1 mb-2"
            placeholder="Buscar no catálogo…"
            value={sysFilter}
            onChange={(e) => setSysFilter(e.target.value)}
          />
          <div className="flex flex-wrap gap-1 mb-2">
            {selectedSystemIds.map((id) => {
              const name =
                systems.find((s) => s.id === id)?.name ?? id.slice(0, 8);
              return (
                <Badge
                  key={id}
                  variant="secondary"
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedSystemIds((prev) =>
                      prev.filter((x) => x !== id)
                    )
                  }
                >
                  {name} ×
                </Badge>
              );
            })}
          </div>
          <div className="max-h-32 overflow-y-auto rounded border border-white/10 p-1 space-y-0.5">
            {filteredSystems.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`w-full text-left text-xs px-2 py-1 rounded hover:bg-white/5 ${
                  selectedSystemIds.includes(s.id)
                    ? "bg-foursys-accent/20 text-foursys-accent"
                    : ""
                }`}
                onClick={() =>
                  setSelectedSystemIds((prev) => toggleId(prev, s.id))
                }
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showAnimations}
            onChange={(e) => setShowAnimations(e.target.checked)}
          />
          Animar transferências nesta etapa
        </label>

        <Button onClick={handleSave} className="w-full">
          Salvar detalhes
        </Button>
      </div>
    </div>
  );
}
