"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Process, ProcessScore, ProcessStage } from "@/types";
import { KanbanCard } from "./kanban-card";

export interface StageConfig {
  key: ProcessStage;
  label: string;
  icon: React.ElementType;
  colBg: string;
  colBorder: string;
  colHeader: string;
  cardBg: string;
  cardBorder: string;
  cardAccent: string;
  badgeCls: string;
  paColor: string;
}

interface KanbanColumnProps {
  stage: StageConfig;
  items: (Process & { scores: ProcessScore | null })[];
  stageSaving: number;
  onCardClick: (id: string) => void;
}

export function KanbanColumn({
  stage,
  items,
  stageSaving,
  onCardClick,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.key });
  const ids = items.map((p) => p.id);
  const Icon = stage.icon;

  return (
    <div className="flex flex-col gap-2">
      {/* Column header */}
      <div
        className={`rounded-lg border ${stage.colBorder} ${stage.colBg} px-3 py-2 flex items-center justify-between`}
      >
        <div className="flex items-center gap-1.5">
          <Icon className={`h-3.5 w-3.5 ${stage.colHeader}`} />
          <span className={`text-xs font-semibold ${stage.colHeader}`}>
            {stage.label}
          </span>
        </div>
        <span
          className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 border ${stage.badgeCls}`}
        >
          {items.length}
        </span>
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={`space-y-2 min-h-[200px] rounded-lg p-1 -m-1 transition-all duration-200 ease-out
          ${isOver ? "ring-2 ring-white/20 bg-white/[0.03]" : ""}`}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {items.map((process) => (
            <KanbanCard
              key={process.id}
              process={process}
              stage={stage}
              onClick={() => onCardClick(process.id)}
            />
          ))}
        </SortableContext>

        {items.length === 0 && (
          <div
            className={`rounded-lg border border-dashed ${stage.colBorder} flex items-center justify-center h-20 text-[10px] ${stage.colHeader} opacity-40
              ${isOver ? "opacity-70 bg-white/[0.02]" : ""}`}
          >
            Solte aqui
          </div>
        )}
      </div>

      {/* Stage total */}
      {stageSaving > 0 && (
        <div
          className={`rounded-md border ${stage.colBorder} ${stage.colBg} px-2 py-1 text-center`}
        >
          <p className={`text-[10px] font-semibold ${stage.colHeader}`}>
            {new Intl.NumberFormat("pt-BR", {
              style: "currency",
              currency: "BRL",
              maximumFractionDigits: 0,
            }).format(stageSaving)}
          </p>
        </div>
      )}
    </div>
  );
}
