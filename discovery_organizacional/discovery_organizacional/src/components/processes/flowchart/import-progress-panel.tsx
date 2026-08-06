"use client";

import { AlertCircle, CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  importProgressBarColor,
  importStagesForProgress,
  importStagesForUi,
  type ImportStageId,
} from "@/lib/import/import-progress";
import type { ImportProgressUiState } from "@/hooks/use-import-progress-ui";
import { cn } from "@/lib/utils";

interface Props {
  state: ImportProgressUiState;
  /** Inclui etapa "Salvando no processo" (from-import). */
  includePersist?: boolean;
  title?: string;
  className?: string;
  onDismiss?: () => void;
}

function stageStatus(
  stageId: ImportStageId,
  current: ImportStageId | null,
  percent: number,
  failed: boolean,
  stages: ReturnType<typeof importStagesForProgress>
): "done" | "current" | "pending" | "failed" {
  if (percent >= 100 && !failed) return "done";
  if (!current) return "pending";
  const currentIdx = stages.findIndex((s) => s.id === current);
  const stageIdx = stages.findIndex((s) => s.id === stageId);
  if (stageIdx < 0) return "pending";
  if (failed && stageId === current) return "failed";
  if (stageIdx < currentIdx) return "done";
  if (stageId === current) return percent >= 100 ? "done" : "current";
  return "pending";
}

export function ImportProgressPanel({
  state,
  includePersist = false,
  title = "Importando fluxograma",
  className,
  onDismiss,
}: Props) {
  if (!state.active) return null;

  const stages = importStagesForUi(includePersist);
  const listStages = importStagesForProgress(includePersist);
  const barColor = importProgressBarColor(state.percent, state.failed);
  const roundedPercent = Math.min(100, Math.round(state.percent));

  return (
    <Card
      className={cn(
        "border-white/10 bg-foursys-surface/95 shadow-xl",
        state.failed && "border-foursys-danger/40",
        className
      )}
      role="status"
      aria-live="polite"
      aria-busy={!state.failed && state.percent < 100}
    >
      <CardContent className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foursys-text">{title}</p>
            <p className="text-xs text-foursys-text-muted mt-0.5">
              {state.failed
                ? "A importação não foi concluída"
                : state.stageLabel || "Processando…"}
            </p>
          </div>
          <span
            className="text-lg font-bold tabular-nums shrink-0"
            style={{ color: barColor }}
          >
            {roundedPercent}%
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full transition-[width] duration-150 ease-out"
            style={{
              width: `${state.percent}%`,
              backgroundColor: barColor,
            }}
          />
        </div>

        <ul className="space-y-2">
          {stages
            .filter((s) => s.id !== "complete")
            .map((stage) => {
              const status = stageStatus(
                stage.id,
                state.stage,
                state.percent,
                state.failed,
                listStages
              );
              return (
                <li
                  key={stage.id}
                  className={cn(
                    "flex items-center gap-2.5 text-xs transition-colors",
                    status === "done" && "text-foursys-success",
                    status === "current" && "text-foursys-text font-medium",
                    status === "pending" && "text-foursys-text-dim",
                    status === "failed" && "text-foursys-danger font-medium"
                  )}
                >
                  <StageIcon status={status} />
                  <span>{stage.label}</span>
                </li>
              );
            })}
        </ul>

        {state.failed && state.error && (
          <div
            role="alert"
            className="rounded-lg border border-foursys-danger/30 bg-foursys-danger/10 p-3 space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-foursys-danger shrink-0 mt-0.5" />
              <p className="text-sm text-foursys-danger">{state.error}</p>
            </div>
            {state.errorDetails.length > 0 && (
              <ul className="list-disc pl-8 space-y-1">
                {state.errorDetails.map((d, idx) => (
                  <li key={`${idx}-${d.nodeId ?? ""}`} className="text-xs text-foursys-danger/90">
                    {d.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {(state.failed || state.percent >= 100) && onDismiss && (
          <div className="flex justify-end pt-1">
            <Button variant="outline" size="sm" onClick={onDismiss}>
              {state.failed ? "Fechar" : "Continuar"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StageIcon({
  status,
}: {
  status: "done" | "current" | "pending" | "failed";
}) {
  switch (status) {
    case "done":
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />;
    case "current":
      return <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />;
    case "failed":
      return <XCircle className="h-3.5 w-3.5 shrink-0" />;
    case "pending":
      return <Circle className="h-3.5 w-3.5 shrink-0 opacity-40" />;
    default: {
      const _exhaustive: never = status;
      return <Circle className="h-3.5 w-3.5 shrink-0 opacity-40" aria-hidden />;
    }
  }
}

/** Overlay fullscreen para bloquear interação durante importação. */
export function ImportProgressOverlay({
  onDismiss,
  ...props
}: Props) {
  if (!props.state.active) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <ImportProgressPanel
        {...props}
        onDismiss={onDismiss}
        className={cn("w-full max-w-md", props.className)}
      />
    </div>
  );
}
