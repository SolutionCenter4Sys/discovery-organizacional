"use client";

import { CheckCircle2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StepOptionalIntroCardProps {
  onAccept: () => void;
  onSkip: () => void;
}

export function StepOptionalIntroCard({
  onAccept,
  onSkip,
}: StepOptionalIntroCardProps) {
  return (
    <div className="flex flex-col items-center text-center py-8 space-y-6">
      <div className="rounded-full border border-foursys-success/30 bg-foursys-success/10 p-4">
        <CheckCircle2 className="h-8 w-8 text-foursys-success" />
      </div>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-foursys-text">
          Pesquisa oficial concluída!
        </h2>
        <p className="text-sm text-foursys-text-muted max-w-sm">
          Todas as 34 perguntas da matriz R005 foram respondidas. O score de
          viabilidade técnica já pode ser calculado.
        </p>
      </div>

      <div className="rounded-xl border border-foursys-accent/20 bg-foursys-accent/5 p-5 max-w-sm w-full text-left space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-foursys-accent shrink-0" />
          <p className="text-sm font-medium text-foursys-accent">
            Ganhos de Negócio — 5 perguntas opcionais
          </p>
        </div>
        <p className="text-xs text-foursys-text-muted leading-relaxed">
          Responda mais 5 perguntas rápidas (clique 1–5) para adicionar uma
          visão de impacto estratégico: time-to-market, redução de erros,
          compliance, experiência do cliente e escalabilidade.
        </p>
        <p className="text-xs text-foursys-text-dim">
          Estimativa: ~1 minuto
        </p>
      </div>

      <div className="flex flex-col gap-3 w-full max-w-sm">
        <Button variant="accent" className="w-full" onClick={onAccept}>
          Sim, responder as 5 perguntas
        </Button>
        <Button variant="ghost" className="w-full text-foursys-text-muted" onClick={onSkip}>
          Encerrar aqui e calcular scores
        </Button>
      </div>
    </div>
  );
}
