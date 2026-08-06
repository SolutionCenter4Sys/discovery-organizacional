"use client";

import { useEffect, useState, useMemo } from "react";
import { getProcesses } from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CATEGORY_LABELS } from "@/lib/scoring-engine";
import {
  Loader2,
  GitCompareArrows,
  X,
  Check,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import type { Process, ProcessScore, ScoreCategory } from "@/types";

const CATEGORIES: ScoreCategory[] = [
  "stability",
  "data_complexity",
  "info_quality",
  "bottleneck",
  "technology",
  "frequency",
];

const PIPELINE_LABELS: Record<string, string> = {
  identified: "Identificado",
  assessed: "Avaliado",
  prioritized: "Priorizado",
  approved: "Aprovado",
  in_development: "Em Dev",
  automated: "Automatizado",
};

export default function ComparePage() {
  const [allProcesses, setAllProcesses] = useState<
    (Process & { scores: ProcessScore | null })[]
  >([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProcesses()
      .then(setAllProcesses)
      .finally(() => setLoading(false));
  }, []);

  const scoredProcesses = useMemo(
    () => allProcesses.filter((p) => p.scores),
    [allProcesses]
  );

  const selectedProcesses = useMemo(
    () => scoredProcesses.filter((p) => selected.includes(p.id)),
    [scoredProcesses, selected]
  );

  function toggleProcess(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  function getBestValue(
    getter: (p: Process & { scores: ProcessScore | null }) => number
  ): number {
    return Math.max(...selectedProcesses.map(getter));
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight gradient-text flex items-center gap-2">
          <GitCompareArrows className="h-6 w-6" />
          Comparar Processos
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Selecione 2 a 4 processos com score calculado para comparar
          lado a lado
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Selecionar Processos ({selected.length}/4)
          </CardTitle>
          <CardDescription>
            Clique nos processos para selecionar
          </CardDescription>
        </CardHeader>
        <CardContent>
          {scoredProcesses.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum processo com score calculado.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {scoredProcesses.map((p) => {
                const isSelected = selected.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProcess(p.id)}
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5 text-primary"
                        : "hover:bg-muted/50"
                    } ${!isSelected && selected.length >= 4 ? "opacity-40 cursor-not-allowed" : ""}`}
                    disabled={!isSelected && selected.length >= 4}
                  >
                    {isSelected ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <div className="h-3.5 w-3.5 rounded-sm border" />
                    )}
                    <span className="font-medium">
                      {p.process_name || "Sem nome"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      PA {Number(p.scores!.automation_potential).toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedProcesses.length >= 2 && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Visão Geral
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="text-left font-medium p-3 w-40">
                        Métrica
                      </th>
                      {selectedProcesses.map((p) => (
                        <th
                          key={p.id}
                          className="text-center font-medium p-3 min-w-[140px]"
                        >
                          <div className="truncate max-w-[140px]">
                            {p.process_name || "Sem nome"}
                          </div>
                          <div className="text-xs font-normal text-muted-foreground">
                            {p.area_name || "—"}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="p-3 font-medium">Pipeline</td>
                      {selectedProcesses.map((p) => (
                        <td key={p.id} className="p-3 text-center">
                          <Badge variant="outline" className="text-xs">
                            {PIPELINE_LABELS[p.pipeline_stage] || p.pipeline_stage}
                          </Badge>
                        </td>
                      ))}
                    </tr>

                    <tr className="border-b bg-muted/20">
                      <td className="p-3 font-medium">
                        Potencial de Automação
                      </td>
                      {selectedProcesses.map((p) => {
                        const pa = Number(p.scores!.automation_potential);
                        const best = getBestValue((x) =>
                          Number(x.scores!.automation_potential)
                        );
                        return (
                          <td key={p.id} className="p-3 text-center">
                            <span
                              className={`text-lg font-bold ${pa === best ? "text-primary" : ""}`}
                            >
                              {pa.toFixed(2)}
                            </span>
                            {pa === best && (
                              <Badge className="ml-1 text-[10px]" variant="default">
                                melhor
                              </Badge>
                            )}
                          </td>
                        );
                      })}
                    </tr>

                    <tr className="border-b">
                      <td className="p-3 font-medium">FTE Anual</td>
                      {selectedProcesses.map((p) => (
                        <td
                          key={p.id}
                          className="p-3 text-center font-mono"
                        >
                          {Number(p.scores!.fte_annual).toFixed(3)}
                        </td>
                      ))}
                    </tr>

                    <tr className="border-b bg-muted/20">
                      <td className="p-3 font-medium">ROI Anual</td>
                      {selectedProcesses.map((p) => (
                        <td key={p.id} className="p-3 text-center">
                          {p.scores!.roi_annual
                            ? new Intl.NumberFormat("pt-BR", {
                                style: "currency",
                                currency: "BRL",
                                maximumFractionDigits: 0,
                              }).format(Number(p.scores!.roi_annual))
                            : "—"}
                        </td>
                      ))}
                    </tr>

                    <tr className="border-b">
                      <td className="p-3 font-medium">Cobertura</td>
                      {selectedProcesses.map((p) => (
                        <td key={p.id} className="p-3 text-center">
                          <Badge
                            variant={
                              p.scores!.automation_coverage === "high"
                                ? "default"
                                : "secondary"
                            }
                            className="text-xs"
                          >
                            {p.scores!.automation_coverage === "high"
                              ? "Alta"
                              : p.scores!.automation_coverage === "medium"
                                ? "Média"
                                : "Baixa"}
                          </Badge>
                        </td>
                      ))}
                    </tr>

                    <tr className="border-b bg-muted/20">
                      <td className="p-3 font-medium">Modo</td>
                      {selectedProcesses.map((p) => (
                        <td key={p.id} className="p-3 text-center text-xs text-muted-foreground">
                          {p.discovery_mode === "import"
                            ? "Importado"
                            : p.discovery_mode === "quick"
                              ? "Quick Scan"
                              : "Deep Discovery"}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Scores por Categoria
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {CATEGORIES.map((cat) => {
                  const key = `${cat}_score` as keyof ProcessScore;
                  const values = selectedProcesses.map((p) =>
                    Number(p.scores![key]) || 0
                  );
                  const best = Math.max(...values);

                  return (
                    <div key={cat} className="space-y-2">
                      <p className="text-sm font-medium">
                        {CATEGORY_LABELS[cat]}
                      </p>
                      <div className="space-y-1.5">
                        {selectedProcesses.map((p, i) => {
                          const val = values[i];
                          return (
                            <div
                              key={p.id}
                              className="flex items-center gap-3"
                            >
                              <span className="text-xs text-muted-foreground w-28 truncate">
                                {p.process_name || "Sem nome"}
                              </span>
                              <Progress
                                value={(val / 5) * 100}
                                className="h-2 flex-1"
                              />
                              <span
                                className={`text-xs font-mono w-10 text-right ${val === best && best > 0 ? "font-bold text-primary" : ""}`}
                              >
                                {val.toFixed(2)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            {selectedProcesses.map((p) => (
              <Link key={p.id} href={`/processes/${p.id}`}>
                <Button variant="outline" size="sm">
                  {(p.process_name || "Sem nome").substring(0, 20)}
                  <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </Link>
            ))}
          </div>
        </>
      )}

      {selectedProcesses.length === 1 && (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Selecione pelo menos mais 1 processo para comparar.
        </div>
      )}
    </div>
  );
}
