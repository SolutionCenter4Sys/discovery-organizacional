"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Loader2,
  Brain,
  ArrowRight,
  Package,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { getResponses } from "@/lib/supabase-queries";
import type { Process, ProcessScore } from "@/types";

interface Dependency {
  from_process: string;
  to_process: string;
  type: string;
  description: string;
}

interface AutomationPackage {
  name: string;
  process_names: string[];
  shared_systems: string[];
  rationale: string;
  combined_fte_saving: number;
  estimated_roi_annual: number;
  complexity: "low" | "medium" | "high";
  priority: number;
}

interface AreaAnalysis {
  dependencies: Dependency[];
  automation_packages: AutomationPackage[];
  executive_summary: string;
  total_fte_saving: number;
  total_roi_annual: number;
}

interface AreaIntelligenceProps {
  processes: (Process & { scores: ProcessScore | null })[];
}

const COMPLEXITY_CONFIG = {
  low: {
    label: "Baixa",
    className:
      "bg-foursys-success/15 text-foursys-success border-foursys-success/30",
  },
  medium: {
    label: "Média",
    className:
      "bg-foursys-warning/15 text-foursys-warning border-foursys-warning/30",
  },
  high: {
    label: "Alta",
    className:
      "bg-foursys-danger/15 text-foursys-danger border-foursys-danger/30",
  },
};

export function AreaIntelligence({ processes }: AreaIntelligenceProps) {
  const [analysis, setAnalysis] = useState<AreaAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyze() {
    setLoading(true);
    setError(null);

    try {
      const processesWithResponses = await Promise.all(
        processes.map(async (p) => {
          let responses: Array<{ question_key: string; answer: string }> = [];
          try {
            const r = await getResponses(p.id);
            responses = r.map((resp) => ({
              question_key: resp.question_key,
              answer: resp.answer,
            }));
          } catch {
            // ignore
          }
          return {
            process_name: p.process_name,
            status: p.status,
            responses,
            scores: p.scores,
          };
        })
      );

      const res = await fetch("/api/area-intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ processes: processesWithResponses }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro na análise");
      }

      const { analysis: result } = await res.json();
      setAnalysis(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao analisar área"
      );
    } finally {
      setLoading(false);
    }
  }

  if (processes.length < 2) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Adicione ao menos 2 processos para gerar a análise de inteligência da
        área.
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-lg border p-6 text-center space-y-3">
        <Brain className="h-10 w-10 mx-auto text-muted-foreground/50" />
        <div>
          <p className="font-medium">Inteligência de Área</p>
          <p className="text-sm text-muted-foreground mt-1">
            A IA analisa as dependências entre os {processes.length} processos,
            sugere oportunidades de melhoria e calcula o ROI agregado.
          </p>
        </div>
        {error && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}
        <Button onClick={handleAnalyze} disabled={loading} size="lg">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Analisando {processes.length} processos...
            </>
          ) : (
            <>
              <Brain className="h-4 w-4 mr-2" />
              Analisar Área
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Brain className="h-4 w-4" />
            Resumo Executivo
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">{analysis.executive_summary}</p>
          <div className="flex items-center gap-6 pt-2">
            <div className="text-center">
              <p className="text-2xl font-bold text-primary">
                {analysis.total_fte_saving?.toFixed(1) || "—"}
              </p>
              <p className="text-xs text-muted-foreground">FTEs/ano economizados</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foursys-accent tabular-nums">
                {analysis.total_roi_annual
                  ? `R$ ${analysis.total_roi_annual >= 1000 ? `${(analysis.total_roi_annual / 1000).toFixed(0)}K` : analysis.total_roi_annual.toFixed(0)}`
                  : "—"}
              </p>
              <p className="text-xs text-muted-foreground">ROI anual estimado</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold">
                {analysis.automation_packages?.length || 0}
              </p>
              <p className="text-xs text-muted-foreground">Pacotes sugeridos</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Automation packages */}
      {analysis.automation_packages && analysis.automation_packages.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Package className="h-4 w-4" />
            Pacotes de Automação Sugeridos
          </h3>
          {analysis.automation_packages
            .sort((a, b) => a.priority - b.priority)
            .map((pkg, idx) => {
              const complexity = COMPLEXITY_CONFIG[pkg.complexity] || COMPLEXITY_CONFIG.medium;
              return (
                <Card key={idx}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="flex items-center justify-center h-5 w-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                            {pkg.priority}
                          </span>
                          <p className="font-medium text-sm">{pkg.name}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {pkg.rationale}
                        </p>
                      </div>
                      <Badge variant="outline" className={complexity.className}>
                        Complexidade {complexity.label}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {pkg.process_names.map((name) => (
                        <Badge key={name} variant="secondary" className="text-xs">
                          {name}
                        </Badge>
                      ))}
                    </div>

                    {pkg.shared_systems && pkg.shared_systems.length > 0 && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>Sistemas:</span>
                        {pkg.shared_systems.map((s) => (
                          <Badge
                            key={s}
                            variant="outline"
                            className="text-xs px-1.5 py-0"
                          >
                            {s}
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-4 text-xs pt-1 border-t">
                      <span className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3 text-foursys-success" />
                        {pkg.combined_fte_saving?.toFixed(1) || "?"} FTEs/ano
                      </span>
                      {pkg.estimated_roi_annual > 0 && (
                        <span className="text-foursys-accent font-medium">
                          ROI R${" "}
                          {pkg.estimated_roi_annual >= 1000
                            ? `${(pkg.estimated_roi_annual / 1000).toFixed(0)}K`
                            : pkg.estimated_roi_annual.toFixed(0)}
                          /ano
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
        </div>
      )}

      {/* Dependencies */}
      {analysis.dependencies && analysis.dependencies.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Dependências Identificadas
          </h3>
          <div className="space-y-2">
            {analysis.dependencies.map((dep, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
              >
                <Badge variant="outline" className="text-xs shrink-0">
                  {dep.type}
                </Badge>
                <span className="font-medium shrink-0">
                  {dep.from_process}
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="font-medium shrink-0">
                  {dep.to_process}
                </span>
                <span className="text-muted-foreground text-xs truncate">
                  — {dep.description}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <Button variant="outline" onClick={handleAnalyze} disabled={loading}>
          {loading ? (
            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
          ) : (
            <Brain className="h-4 w-4 mr-1" />
          )}
          Reanalisar
        </Button>
      </div>
    </div>
  );
}
