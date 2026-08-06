"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Building2, User, DollarSign } from "lucide-react";
import type { Process, ProcessScore } from "@/types";
import type { StageConfig } from "./kanban-column";

interface KanbanCardProps {
  process: Process & { scores: ProcessScore | null };
  stage: StageConfig;
  onClick: () => void;
  isDragOverlay?: boolean;
  tilt?: number;
}

function PaBar({ pa, color }: { pa: number; color: string }) {
  const pct = (pa / 5) * 100;
  return (
    <div className="flex items-center gap-1.5 w-full">
      <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${color.replace("text-", "bg-")}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`text-[10px] font-bold tabular-nums ${color}`}>
        {pa.toFixed(1)}
      </span>
    </div>
  );
}

export function KanbanCard({
  process,
  stage,
  onClick,
  isDragOverlay = false,
  tilt = 0,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: process.id, data: { stage: stage.key } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: isDragOverlay ? undefined : transition,
  };

  const pa = Number(process.scores?.automation_potential) || 0;
  const roi = Number(process.scores?.roi_annual) || 0;
  const coverage = process.scores?.automation_coverage;

  const cardContent = (
    <>
      <p className="text-sm font-semibold text-foursys-text leading-snug line-clamp-3 group-hover:text-white transition-colors">
        {process.process_name || "Sem nome"}
      </p>

      <div className="flex items-center gap-1 text-[10px] text-foursys-text-dim">
        <Building2 className="h-2.5 w-2.5 shrink-0" />
        <span className="truncate">{process.area_name || "—"}</span>
      </div>

      {process.interviewee_name && (
        <div className="flex items-center gap-1 text-[10px] text-foursys-text-dim">
          <User className="h-2.5 w-2.5 shrink-0" />
          <span className="truncate">{process.interviewee_name}</span>
        </div>
      )}

      <div className="border-t border-white/5" />

      {process.scores && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-foursys-text-dim">
            <span>PA Score</span>
            {coverage && (
              <span
                className={`text-[9px] font-medium ${
                  coverage === "high"
                    ? "text-foursys-success"
                    : coverage === "medium"
                    ? "text-foursys-warning"
                    : "text-foursys-text-dim"
                }`}
              >
                {coverage === "high"
                  ? "Alta"
                  : coverage === "medium"
                  ? "Média"
                  : "Baixa"}{" "}
                cobertura
              </span>
            )}
          </div>
          <PaBar pa={pa} color={stage.paColor} />
        </div>
      )}

      {roi > 0 && (
        <div
          className={`flex items-center gap-1 rounded-md px-2 py-1 ${stage.cardAccent}`}
        >
          <DollarSign className={`h-3 w-3 ${stage.paColor}`} />
          <span className={`text-[10px] font-bold ${stage.paColor}`}>
            {new Intl.NumberFormat("pt-BR", {
              style: "currency",
              currency: "BRL",
              maximumFractionDigits: 0,
            }).format(roi)}
            /ano
          </span>
        </div>
      )}
    </>
  );

  if (isDragOverlay) {
    return (
      <div
        className={`rounded-lg border ${stage.cardBorder} ${stage.cardBg} p-3.5 space-y-3 group
          scale-[1.04]
          shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)]
          ring-2 ring-foursys-accent/50
          cursor-grabbing`}
        style={{
          transform: `scale(1.04) rotate(${tilt}deg)`,
          transformOrigin: "top center",
          transition: "transform 0.25s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
        }}
      >
        {cardContent}
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`rounded-lg border ${stage.cardBorder} ${stage.cardBg} p-3.5 space-y-3
        hover:brightness-110 transition-all duration-200 ease-out
        cursor-grab active:cursor-grabbing group
        ${isDragging ? "opacity-40 scale-95 ring-1 ring-foursys-accent/30" : ""}`}
    >
      {cardContent}
    </div>
  );
}
