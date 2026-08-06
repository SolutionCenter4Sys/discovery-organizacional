"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { ProcessScore } from "@/types";
import { CATEGORY_LABELS } from "@/lib/scoring-engine";
import { classifyDevComplexity } from "@/lib/scoring-engine";
import type { ScoreCategory } from "@/types";

interface ProcessSummaryProps {
  scores: ProcessScore;
}

const CATEGORIES: ScoreCategory[] = [
  "stability",
  "data_complexity",
  "info_quality",
  "bottleneck",
  "technology",
  "frequency",
];

function getCoverageLabel(c: string) {
  return c === "high" ? "Alta" : c === "medium" ? "Média" : "Baixa";
}

export function ProcessSummary({ scores }: ProcessSummaryProps) {
  const pa = Number(scores.automation_potential);
  const complexity = classifyDevComplexity(pa);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Potencial de Automação
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{pa.toFixed(2)}</div>
            <Progress value={(pa / 5) * 100} className="mt-2 h-2" />
            <p className="text-xs text-muted-foreground mt-1">de 5.00</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              FTE Anual
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {Number(scores.fte_annual).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Semanal: {Number(scores.fte_weekly).toFixed(4)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Classificação
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant={pa >= 3.5 ? "default" : "secondary"}>
                Complexidade {complexity}
              </Badge>
              <Badge variant="outline">
                Cobertura {getCoverageLabel(scores.automation_coverage)}
              </Badge>
            </div>
            {scores.roi_annual && (
              <p className="text-sm font-medium mt-2">
                ROI:{" "}
                {new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }).format(Number(scores.roi_annual))}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scores por Categoria</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {CATEGORIES.map((cat) => {
              const key = `${cat}_score` as keyof ProcessScore;
              const val = Number(scores[key]) || 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span>{CATEGORY_LABELS[cat]}</span>
                    <span className="font-mono font-medium">
                      {val.toFixed(2)}
                    </span>
                  </div>
                  <Progress value={(val / 5) * 100} className="h-1.5" />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
