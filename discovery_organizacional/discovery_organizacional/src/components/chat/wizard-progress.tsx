"use client";

import { REQUIRED_STEPS } from "@/lib/chat-steps";

type WizardPhase = "steps" | "optional-intro" | "optional-steps";

interface WizardProgressProps {
  currentStepIdx: number;
  phase: WizardPhase;
  stepTitle: string;
  stepSubtitle: string;
}

export function WizardProgress({
  currentStepIdx,
  phase,
  stepTitle,
  stepSubtitle,
}: WizardProgressProps) {
  const total = REQUIRED_STEPS.length;
  const current =
    phase === "steps" ? currentStepIdx + 1 : total;
  const pct = Math.round((current / total) * 100);

  return (
    <div className="border-b border-white/5 bg-foursys-surface/50 px-4 py-3 shrink-0">
      <div className="max-w-2xl mx-auto space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-foursys-text">
              {phase === "optional-intro" || phase === "optional-steps"
                ? "Ganhos de Negócio"
                : stepTitle}
            </p>
            <p className="text-xs text-foursys-text-muted">
              {phase === "optional-intro" || phase === "optional-steps"
                ? "Indicadores de impacto estratégico — opcional"
                : stepSubtitle}
            </p>
          </div>
          <span className="text-xs text-foursys-text-dim tabular-nums">
            {phase === "optional-intro" || phase === "optional-steps" ? (
              <span className="text-foursys-accent font-medium">Opcional</span>
            ) : (
              `Etapa ${current} de ${total}`
            )}
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-1 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full rounded-full bg-foursys-accent transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Step dots */}
        <div className="flex items-center gap-1">
          {REQUIRED_STEPS.map((step, idx) => {
            const done =
              phase !== "steps" || idx < currentStepIdx;
            const active = phase === "steps" && idx === currentStepIdx;
            return (
              <div
                key={step.id}
                title={step.title}
                className={`flex-1 h-0.5 rounded-full transition-all duration-300 ${
                  done
                    ? "bg-foursys-accent"
                    : active
                    ? "bg-foursys-accent/50"
                    : "bg-white/10"
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
