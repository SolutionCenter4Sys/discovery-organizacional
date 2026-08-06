"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { getProcesses, updateProcessStageHttp } from "@/lib/supabase-queries";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  defaultDropAnimation,
  type DragStartEvent,
  type DragEndEvent,
  type DragMoveEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import {
  Loader2,
  DollarSign,
  TrendingUp,
  CircleDot,
  Clock,
  ThumbsUp,
  Wrench,
  Rocket,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import { KanbanColumn, type StageConfig } from "@/components/processes/kanban-column";
import { KanbanCard } from "@/components/processes/kanban-card";
import type { Process, ProcessScore, ProcessStage } from "@/types";

const STAGES: StageConfig[] = [
  {
    key: "created",
    label: "Criado",
    icon: CircleDot,
    colBg: "bg-white/[0.02]",
    colBorder: "border-white/8",
    colHeader: "text-foursys-text-muted",
    cardBg: "bg-foursys-surface/60",
    cardBorder: "border-white/10",
    cardAccent: "bg-white/10",
    badgeCls: "bg-white/10 text-foursys-text-muted border-white/10",
    paColor: "text-foursys-text-muted",
  },
  {
    key: "mapped",
    label: "Mapeado",
    icon: MapPin,
    colBg: "bg-foursys-primary/5",
    colBorder: "border-foursys-primary/20",
    colHeader: "text-foursys-primary",
    cardBg: "bg-foursys-surface/70",
    cardBorder: "border-foursys-primary/25",
    cardAccent: "bg-foursys-primary/15",
    badgeCls: "bg-foursys-primary/15 text-foursys-primary border-foursys-primary/20",
    paColor: "text-foursys-primary",
  },
  {
    key: "assessed",
    label: "Avaliado",
    icon: Clock,
    colBg: "bg-foursys-info/5",
    colBorder: "border-foursys-info/20",
    colHeader: "text-foursys-info",
    cardBg: "bg-foursys-surface/70",
    cardBorder: "border-foursys-info/25",
    cardAccent: "bg-foursys-info/15",
    badgeCls: "bg-foursys-info/15 text-foursys-info border-foursys-info/20",
    paColor: "text-foursys-info",
  },
  {
    key: "prioritized",
    label: "Priorizado",
    icon: TrendingUp,
    colBg: "bg-foursys-warning/5",
    colBorder: "border-foursys-warning/20",
    colHeader: "text-foursys-warning",
    cardBg: "bg-foursys-surface/70",
    cardBorder: "border-foursys-warning/25",
    cardAccent: "bg-foursys-warning/15",
    badgeCls: "bg-foursys-warning/15 text-foursys-warning border-foursys-warning/20",
    paColor: "text-foursys-warning",
  },
  {
    key: "approved",
    label: "Aprovado",
    icon: ThumbsUp,
    colBg: "bg-foursys-primary/5",
    colBorder: "border-foursys-primary/20",
    colHeader: "text-foursys-primary",
    cardBg: "bg-foursys-surface/70",
    cardBorder: "border-foursys-primary/25",
    cardAccent: "bg-foursys-primary/15",
    badgeCls: "bg-foursys-primary/15 text-foursys-primary border-foursys-primary/20",
    paColor: "text-foursys-primary",
  },
  {
    key: "in_development",
    label: "Em Desenvolvimento",
    icon: Wrench,
    colBg: "bg-foursys-accent/5",
    colBorder: "border-foursys-accent/20",
    colHeader: "text-foursys-accent",
    cardBg: "bg-foursys-surface/80",
    cardBorder: "border-foursys-accent/30",
    cardAccent: "bg-foursys-accent/15",
    badgeCls: "bg-foursys-accent/20 text-foursys-accent border-foursys-accent/25",
    paColor: "text-foursys-accent",
  },
  {
    key: "automated",
    label: "Automatizado",
    icon: Rocket,
    colBg: "bg-foursys-success/5",
    colBorder: "border-foursys-success/20",
    colHeader: "text-foursys-success",
    cardBg: "bg-foursys-surface/80",
    cardBorder: "border-foursys-success/30",
    cardAccent: "bg-foursys-success/15",
    badgeCls: "bg-foursys-success/15 text-foursys-success border-foursys-success/20",
    paColor: "text-foursys-success",
  },
];

const STAGE_KEYS = new Set<string>(STAGES.map((s) => s.key));

export default function PipelinePage() {
  const router = useRouter();
  const [processes, setProcesses] = useState<
    (Process & { scores: ProcessScore | null })[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragTilt, setDragTilt] = useState(0);
  const prevDeltaXRef = useRef(0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    getProcesses()
      .then(setProcesses)
      .finally(() => setLoading(false));
  }, []);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    prevDeltaXRef.current = 0;
    setDragTilt(0);
  }, []);

  const handleDragMove = useCallback((event: DragMoveEvent) => {
    const currentX = event.delta.x;
    const velocity = currentX - prevDeltaXRef.current;
    prevDeltaXRef.current = currentX;
    // clamp tilt to ±14deg, scale velocity so fast moves feel snappy
    const tilt = Math.max(-14, Math.min(14, velocity * 1.1));
    setDragTilt(tilt);
  }, []);

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveId(null);
      setDragTilt(0);
      prevDeltaXRef.current = 0;

      if (!over) return;

      const activeProcess = processes.find((p) => p.id === active.id);
      if (!activeProcess) return;

      const targetStage = over.id as ProcessStage;
      if (!STAGE_KEYS.has(targetStage)) return;
      if ((activeProcess.process_stage ?? "created") === targetStage) return;

      // optimistic update
      const previousProcesses = processes;
      setProcesses((prev) =>
        prev.map((p) =>
          p.id === active.id ? { ...p, process_stage: targetStage } : p
        )
      );

      try {
        await updateProcessStageHttp(active.id as string, targetStage, undefined, true);
      } catch (err) {
        console.error("Falha ao mover card:", err);
        setProcesses(previousProcesses);
      }
    },
    [processes]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const grouped = new Map<ProcessStage, typeof processes>();
  for (const stage of STAGES) {
    grouped.set(stage.key, []);
  }
  for (const p of processes) {
    const stage = (p.process_stage ?? "created") as ProcessStage;
    grouped.get(stage)?.push(p);
  }

  const totalSaving = processes.reduce(
    (sum, p) => sum + (Number(p.scores?.roi_annual) || 0),
    0
  );
  const automatedCount = grouped.get("automated")?.length ?? 0;
  const mappedCount = grouped.get("mapped")?.length ?? 0;

  const activeProcess = activeId
    ? processes.find((p) => p.id === activeId) ?? null
    : null;
  const activeStage = activeProcess
    ? (STAGES.find((s) => s.key === (activeProcess.process_stage ?? "created")) ?? STAGES[0])
    : STAGES[0];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight gradient-text">
            Pipeline de Processos
          </h1>
          <p className="text-sm text-foursys-text-muted mt-1">
            Acompanhe o ciclo de vida dos processos mapeados
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-4 gap-4">
        <div className="rounded-xl border border-white/8 bg-foursys-surface/50 p-4">
          <p className="text-xs text-foursys-text-muted uppercase tracking-wider mb-1">
            Total no Pipeline
          </p>
          <p className="text-3xl font-black text-foursys-text">{processes.length}</p>
          <p className="text-xs text-foursys-text-dim mt-0.5">processos acompanhados</p>
        </div>
        <div className="rounded-xl border border-foursys-primary/20 bg-foursys-primary/5 p-4">
          <p className="text-xs text-foursys-primary uppercase tracking-wider mb-1">
            Mapeados
          </p>
          <p className="text-3xl font-black text-foursys-primary">{mappedCount}</p>
          <p className="text-xs text-foursys-text-dim mt-0.5">fluxos finalizados</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-foursys-surface/50 p-4">
          <p className="text-xs text-foursys-text-muted uppercase tracking-wider mb-1">
            Saving Potencial
          </p>
          <p className="text-3xl font-black text-foursys-accent">
            {new Intl.NumberFormat("pt-BR", {
              style: "currency",
              currency: "BRL",
              maximumFractionDigits: 0,
            }).format(totalSaving)}
          </p>
          <p className="text-xs text-foursys-text-dim mt-0.5">economia anual estimada</p>
        </div>
        <div className="rounded-xl border border-foursys-success/20 bg-foursys-success/5 p-4">
          <p className="text-xs text-foursys-success uppercase tracking-wider mb-1">
            Automatizados
          </p>
          <p className="text-3xl font-black text-foursys-success">{automatedCount}</p>
          <p className="text-xs text-foursys-text-dim mt-0.5">processos em produção</p>
        </div>
      </div>

      {/* Kanban */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-7 gap-3 items-start">
          {STAGES.map((stage) => {
            const items = grouped.get(stage.key) || [];
            const stageSaving = items.reduce(
              (sum, p) => sum + (Number(p.scores?.roi_annual) || 0),
              0
            );
            return (
              <KanbanColumn
                key={stage.key}
                stage={stage}
                items={items}
                stageSaving={stageSaving}
                onCardClick={(id) => router.push(`/processes/${id}`)}
              />
            );
          })}
        </div>

        <DragOverlay dropAnimation={defaultDropAnimation}>
          {activeProcess ? (
            <KanbanCard
              process={activeProcess}
              stage={activeStage}
              onClick={() => {}}
              isDragOverlay
              tilt={dragTilt}
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
