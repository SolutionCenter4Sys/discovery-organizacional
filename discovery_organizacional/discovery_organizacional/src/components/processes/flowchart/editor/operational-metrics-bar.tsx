"use client";

import type { ReactNode } from "react";
import { Eye, EyeOff, Sparkles } from "lucide-react";
import {
  computeProcessOperationalAggregate,
  computeSelectionOperationalAggregate,
} from "@/lib/flowchart/operational-aggregates";
import { formatDurationMinutes } from "@/lib/flowchart/format-duration";
import { cn } from "@/lib/utils";
import type { ReactFlowJson } from "@/types/flowchart";

interface OperationalMetricsBarProps {
  json: ReactFlowJson;
  /** IDs dos nodes selecionados no canvas. ≥2 ativa modo seleção. */
  selectedNodeIds?: string[];
  simpleView?: boolean;
  onToggleSimpleView?: (value: boolean) => void;
  showTransferAnimations?: boolean;
  onToggleTransferAnimations?: (value: boolean) => void;
  /** When true (simple view ON), animations toggle is disabled but preference preserved. */
  animationsDisabled?: boolean;
}

interface ViewToggleButtonProps {
  pressed: boolean;
  onPressedChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
  title: string;
  ariaLabel: string;
  icon: ReactNode;
}

function ViewToggleButton({
  pressed,
  onPressedChange,
  disabled = false,
  label,
  title,
  ariaLabel,
  icon,
}: ViewToggleButtonProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={pressed}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        onPressedChange(!pressed);
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onPressedChange(!pressed);
        }
      }}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px]",
        "transition-colors duration-150 ease-out active:scale-[0.97]",
        pressed
          ? "border-foursys-accent/40 bg-foursys-accent/20 text-foursys-accent"
          : "border-white/10 bg-white/5 text-foursys-text-muted",
        disabled
          ? "cursor-not-allowed opacity-40"
          : "cursor-pointer hover:border-white/20"
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

/** Chip duplo: esforço total + lead time (caminho crítico). Escopo: processo ou seleção. */
export function OperationalMetricsBar({
  json,
  selectedNodeIds = [],
  simpleView = false,
  onToggleSimpleView,
  showTransferAnimations = true,
  onToggleTransferAnimations,
  animationsDisabled = false,
}: OperationalMetricsBarProps) {
  const selectionMode = selectedNodeIds.length >= 2;
  const agg = selectionMode
    ? computeSelectionOperationalAggregate(json, selectedNodeIds)
    : computeProcessOperationalAggregate(json);
  const { coverage } = agg;

  if (coverage.eligibleNodes === 0) return null;

  const showToggles = Boolean(onToggleSimpleView || onToggleTransferAnimations);

  return (
    <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 text-xs border-b border-white/10 bg-foursys-surface/80">
      <span className="text-foursys-text-muted uppercase tracking-wide text-[10px]">
        {selectionMode ? "Tempo operacional · seleção" : "Tempo operacional"}
      </span>
      {selectionMode && (
        <span className="text-foursys-text-muted">(seleção)</span>
      )}
      <span className="rounded-md bg-white/5 px-2 py-0.5">
        Esforço Σ:{" "}
        <strong>{formatDurationMinutes(agg.effort_sum_minutes)}</strong>
      </span>
      <span className="rounded-md bg-white/5 px-2 py-0.5">
        Lead time:{" "}
        <strong>{formatDurationMinutes(agg.critical_path_minutes)}</strong>
      </span>
      <span className="text-foursys-text-muted">
        ({coverage.nodesWithDuration}/{coverage.eligibleNodes} etapas com tempo)
      </span>
      {showToggles && (
        <div className="ml-auto flex items-center gap-2">
          {onToggleSimpleView && (
            <ViewToggleButton
              pressed={simpleView}
              onPressedChange={onToggleSimpleView}
              label="Visualização simples"
              title="Oculta tempo e SLA nos cards e pausa animações de transferência"
              ariaLabel="Visualização simples"
              icon={
                simpleView ? (
                  <EyeOff className="size-3.5 shrink-0" aria-hidden />
                ) : (
                  <Eye className="size-3.5 shrink-0" aria-hidden />
                )
              }
            />
          )}
          {onToggleTransferAnimations && (
            <ViewToggleButton
              pressed={showTransferAnimations}
              onPressedChange={onToggleTransferAnimations}
              disabled={animationsDisabled}
              label="Animações"
              title="Mostra partículas de transferência nas edges com frequência"
              ariaLabel="Animações de transferência"
              icon={<Sparkles className="size-3.5 shrink-0" aria-hidden />}
            />
          )}
        </div>
      )}
    </div>
  );
}
