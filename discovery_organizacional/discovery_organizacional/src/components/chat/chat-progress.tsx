"use client";

import { useMemo } from "react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { CATEGORY_LABELS } from "@/lib/scoring-engine";
import { ScoreCategory } from "@/types";
import { CheckCircle2, Circle, Sparkles, Trophy, Rocket } from "lucide-react";

interface ChatProgressProps {
  currentQuestion: number;
  totalQuestions: number;
  progress: number;
  answeredCategories: ScoreCategory[];
}

const CATEGORY_ORDER: ScoreCategory[] = [
  "stability",
  "data_complexity",
  "info_quality",
  "bottleneck",
  "technology",
  "frequency",
];

const MILESTONES = [
  { threshold: 25, icon: Rocket, message: "Bom progresso!" },
  { threshold: 50, icon: Sparkles, message: "Metade do caminho!" },
  { threshold: 75, icon: Sparkles, message: "Quase lá!" },
  { threshold: 100, icon: Trophy, message: "Completo!" },
] as const;

export function ChatProgress({
  currentQuestion,
  totalQuestions,
  progress,
  answeredCategories,
}: ChatProgressProps) {
  const activeMilestone = useMemo(() => {
    for (let i = MILESTONES.length - 1; i >= 0; i--) {
      if (progress >= MILESTONES[i].threshold) {
        return MILESTONES[i];
      }
    }
    return null;
  }, [progress]);

  return (
    <div className="border-b bg-background px-4 py-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Progresso da Entrevista</span>
          {activeMilestone && (
            <Badge
              variant="default"
              className="text-xs gap-1 bg-foursys-success text-white border-foursys-success animate-in fade-in slide-in-from-left-2 duration-300"
            >
              <activeMilestone.icon className="h-3 w-3" />
              {activeMilestone.message}
            </Badge>
          )}
        </div>
        <span className="text-sm text-muted-foreground">
          Pergunta {currentQuestion} de {totalQuestions} ({Math.round(progress)}
          %)
        </span>
      </div>
      <div className="relative">
        <Progress value={progress} className="h-2" />
        <div className="absolute top-0 left-0 w-full h-2 flex">
          {MILESTONES.slice(0, -1).map((m) => (
            <div
              key={m.threshold}
              className="absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full border border-background bg-muted-foreground/30"
              style={{ left: `${m.threshold}%` }}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CATEGORY_ORDER.map((cat) => {
          const done = answeredCategories.includes(cat);
          return (
            <Badge
              key={cat}
              variant={done ? "default" : "outline"}
              className="text-xs gap-1"
            >
              {done ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <Circle className="h-3 w-3" />
              )}
              {CATEGORY_LABELS[cat]}
            </Badge>
          );
        })}
      </div>
    </div>
  );
}
