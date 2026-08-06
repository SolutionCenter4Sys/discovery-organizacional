"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  AlertTriangle,
  GitMerge,
  ArrowRight,
  MonitorSmartphone,
  Zap,
} from "lucide-react";
import type { Process, ProcessScore } from "@/types";

interface CrossReferenceProps {
  processes: (Process & {
    scores: ProcessScore | null;
    responses?: Array<{ question_key: string; answer: string }>;
  })[];
}

interface CrossRefAnalysis {
  duplicates: Array<{
    process_ids: string[];
    reason: string;
    confidence: string;
  }>;
  handoffs: Array<{
    from_id: string;
    to_id: string;
    description: string;
  }>;
  inconsistencies: Array<{
    process_ids: string[];
    field: string;
    description: string;
  }>;
  technology_map: {
    systems: Array<{
      name: string;
      process_count: number;
      criticality: string;
    }>;
    integration_opportunities: Array<{
      systems: string[];
      description: string;
      affected_processes: number;
    }>;
  };
  area_summary: Array<{
    area: string;
    process_count: number;
    total_fte: number;
    top_systems: string[];
  }>;
}

export function CrossReference({ processes }: CrossReferenceProps) {
  const [analysis, setAnalysis] = useState<CrossRefAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processNameMap = new Map(
    processes.map((p) => [p.id, p.process_name || "Sem nome"])
  );

  async function runAnalysis() {
    if (processes.length < 2) {
      setError("Necessários pelo menos 2 processos para análise cruzada.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/cross-reference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          processes: processes.map((p) => ({
            id: p.id,
            process_name: p.process_name,
            area_name: p.area_name,
            interviewee_name: p.interviewee_name,
            responses: p.responses || [],
            scores: p.scores
              ? {
                  automation_potential: p.scores.automation_potential,
                  fte_annual: p.scores.fte_annual,
                }
              : null,
          })),
        }),
      });

      if (!res.ok) throw new Error("Erro na análise");

      const { analysis: result } = await res.json();
      setAnalysis(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao executar análise"
      );
    } finally {
      setLoading(false);
    }
  }

  if (!analysis) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <GitMerge className="h-5 w-5" />
            Cross-Reference entre Processos
          </CardTitle>
          <CardDescription>
            Detecta duplicatas, handoffs e inconsistências entre processos mapeados
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <p className="text-sm text-destructive mb-3">{error}</p>
          )}
          <Button onClick={runAnalysis} disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : (
              <Zap className="h-4 w-4 mr-1" />
            )}
            Analisar {processes.length} Processos
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {analysis.duplicates?.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-foursys-warning" />
              Possíveis Duplicatas ({analysis.duplicates.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {analysis.duplicates.map((dup, i) => (
              <div key={i} className="rounded-lg border p-3 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {dup.process_ids.map((id) => (
                    <Badge key={id} variant="secondary" className="text-xs">
                      {processNameMap.get(id) || id}
                    </Badge>
                  ))}
                  <Badge
                    variant="outline"
                    className={`text-xs ${dup.confidence === "high" ? "text-foursys-danger" : ""}`}
                  >
                    {dup.confidence}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{dup.reason}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {analysis.handoffs?.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowRight className="h-4 w-4 text-foursys-info" />
              Handoffs Identificados ({analysis.handoffs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {analysis.handoffs.map((h, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded-lg border p-3 text-sm"
              >
                <Badge variant="secondary" className="text-xs">
                  {processNameMap.get(h.from_id) || h.from_id}
                </Badge>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
                <Badge variant="secondary" className="text-xs">
                  {processNameMap.get(h.to_id) || h.to_id}
                </Badge>
                <span className="text-xs text-muted-foreground ml-2">
                  {h.description}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {analysis.technology_map?.systems?.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4" />
              Mapa de Tecnologia
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {analysis.technology_map.systems
                .sort((a, b) => b.process_count - a.process_count)
                .map((sys) => (
                  <div
                    key={sys.name}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{sys.name}</span>
                      <Badge
                        variant={
                          sys.criticality === "high" ? "default" : "outline"
                        }
                        className="text-xs"
                      >
                        {sys.criticality === "high"
                          ? "Crítico"
                          : sys.criticality === "medium"
                            ? "Médio"
                            : "Baixo"}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {sys.process_count} processo
                      {sys.process_count !== 1 ? "s" : ""}
                    </span>
                  </div>
                ))}
            </div>

            {analysis.technology_map.integration_opportunities?.length > 0 && (
              <div className="mt-4 space-y-2">
                <h4 className="text-sm font-medium">
                  Oportunidades de Integração
                </h4>
                {analysis.technology_map.integration_opportunities.map(
                  (opp, i) => (
                    <div key={i} className="rounded-lg bg-muted/50 p-3">
                      <div className="flex gap-1 mb-1">
                        {opp.systems.map((s) => (
                          <Badge key={s} variant="outline" className="text-xs">
                            {s}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {opp.description} ({opp.affected_processes} processos
                        afetados)
                      </p>
                    </div>
                  )
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Button variant="outline" onClick={() => setAnalysis(null)}>
        Refazer Análise
      </Button>
    </div>
  );
}
