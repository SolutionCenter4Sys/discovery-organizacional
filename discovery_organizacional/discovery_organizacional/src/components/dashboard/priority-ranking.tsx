"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Process, ProcessScore } from "@/types";

interface PriorityRankingProps {
  processes: (Process & { scores: ProcessScore | null })[];
}

function getCoverageLabel(coverage: string): string {
  switch (coverage) {
    case "high":
      return "Alta";
    case "medium":
      return "Média";
    default:
      return "Baixa";
  }
}

function getCoverageVariant(
  coverage: string
): "default" | "secondary" | "outline" {
  switch (coverage) {
    case "high":
      return "default";
    case "medium":
      return "secondary";
    default:
      return "outline";
  }
}

export function PriorityRanking({ processes }: PriorityRankingProps) {
  const scored = processes
    .filter((p) => p.scores)
    .sort(
      (a, b) =>
        (b.scores?.automation_potential || 0) -
        (a.scores?.automation_potential || 0)
    );

  if (scored.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ranking de Priorização</CardTitle>
          <CardDescription>
            Nenhum processo com score calculado ainda. Inicie um Discovery para
            começar.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Ranking de Priorização</CardTitle>
        <CardDescription>
          Processos ordenados por relevância e potencial
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {scored.map((process, index) => (
            <div
              key={process.id}
              className="flex items-center gap-4 rounded-lg border p-3"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-bold">
                {index + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm truncate">
                    {process.process_name || "Sem nome"}
                  </span>
                  <Badge
                    variant={getCoverageVariant(
                      process.scores!.automation_coverage
                    )}
                    className="text-xs"
                  >
                    {getCoverageLabel(process.scores!.automation_coverage)}
                  </Badge>
                </div>
                <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                  <span>PA: {Number(process.scores!.automation_potential).toFixed(2)}</span>
                  <span>
                    FTE: {Number(process.scores!.fte_annual).toFixed(2)}
                  </span>
                  {process.scores!.roi_annual && (
                    <span>
                      ROI:{" "}
                      {new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                        maximumFractionDigits: 0,
                      }).format(Number(process.scores!.roi_annual))}
                    </span>
                  )}
                </div>
              </div>
              <Link href={`/processes/${process.id}`}>
                <Button variant="ghost" size="icon-sm">
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
