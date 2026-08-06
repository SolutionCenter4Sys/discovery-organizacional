"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Loader2,
  Download,
  Sparkles,
  TrendingUp,
  DollarSign,
  Zap,
  Users,
} from "lucide-react";
import { CATEGORY_LABELS, calculatePriorityScore } from "@/lib/scoring-engine";
import type { Process, ProcessScore, ScoreCategory } from "@/types";

interface ProcessWithScore extends Process {
  scores: ProcessScore | null;
}

interface ExecutiveSummaryProps {
  processes: ProcessWithScore[];
  stats: {
    totalProcesses: number;
    completedProcesses: number;
    totalRoiAnnual: number;
  };
}

const PIPELINE_LABELS: Record<string, string> = {
  identified: "Identificado",
  assessed: "Avaliado",
  prioritized: "Priorizado",
  approved: "Aprovado",
  in_development: "Em Dev",
  automated: "Automatizado",
};

const PIPELINE_COLORS: Record<string, string> = {
  identified: "bg-white/10 text-foursys-text-muted",
  assessed: "bg-foursys-info/20 text-foursys-info",
  prioritized: "bg-foursys-warning/20 text-foursys-warning",
  approved: "bg-foursys-primary/20 text-foursys-primary",
  in_development: "bg-foursys-accent/20 text-foursys-accent",
  automated: "bg-foursys-success/20 text-foursys-success",
};

const CATEGORIES: ScoreCategory[] = [
  "data_complexity",
  "info_quality",
  "technology",
  "bottleneck",
  "frequency",
  "stability",
];

function fmt(n: number, decimals = 0) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: decimals });
}

function fmtCurrency(n: number) {
  if (n >= 1_000_000) return `R$ ${fmt(n / 1_000_000, 1)}M`;
  if (n >= 1_000) return `R$ ${fmt(n / 1_000, 0)}k`;
  return `R$ ${fmt(n)}`;
}

function getCategoryScore(scores: ProcessScore, cat: ScoreCategory): number {
  const map: Record<ScoreCategory, number> = {
    stability: scores.stability_score,
    data_complexity: scores.data_complexity_score,
    info_quality: scores.info_quality_score,
    bottleneck: scores.bottleneck_score,
    technology: scores.technology_score,
    frequency: scores.frequency_score,
    business_impact: 0,
  };
  return map[cat] || 0;
}

export function ExecutiveSummary({ processes, stats }: ExecutiveSummaryProps) {
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const scoredProcesses = processes.filter((p) => p.scores);
  const automatedCount = processes.filter(
    (p) => p.pipeline_stage === "automated"
  ).length;
  const inDevCount = processes.filter(
    (p) => p.pipeline_stage === "in_development"
  ).length;
  const completionRate = stats.totalProcesses
    ? Math.round((stats.completedProcesses / stats.totalProcesses) * 100)
    : 0;

  // Top 5 by PA × FTE (most impactful to automate)
  const ranked = [...scoredProcesses]
    .filter((p) => p.scores)
    .sort((a, b) => {
      const paA =
        calculatePriorityScore(
          a.scores!.automation_potential,
          a.scores!.fte_annual,
          a.scores!.roi_annual,
          0,
          a.scores!.automation_coverage
        );
      const paB =
        calculatePriorityScore(
          b.scores!.automation_potential,
          b.scores!.fte_annual,
          b.scores!.roi_annual,
          0,
          b.scores!.automation_coverage
        );
      return paB - paA;
    })
    .slice(0, 5);

  // Distribution by pipeline stage
  const stageCounts = processes.reduce<Record<string, number>>((acc, p) => {
    acc[p.pipeline_stage] = (acc[p.pipeline_stage] || 0) + 1;
    return acc;
  }, {});

  // Average category scores across all scored processes
  const avgCategoryScores: Record<ScoreCategory, number> = {} as Record<
    ScoreCategory,
    number
  >;
  for (const cat of CATEGORIES) {
    const vals = scoredProcesses
      .map((p) => (p.scores ? getCategoryScore(p.scores, cat) : 0))
      .filter((v) => v > 0);
    avgCategoryScores[cat] =
      vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  }

  async function generateAiReport() {
    setGenerating(true);
    try {
      const res = await fetch("/api/executive-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          processes,
          stats,
        }),
      });
      if (res.ok) {
        const { report } = await res.json();
        setAiReport(report);
      } else {
        setAiReport(
          "Erro ao gerar relatório com IA. A API pode não estar disponível no momento."
        );
      }
    } catch {
      setAiReport(
        "Não foi possível conectar à API de IA. Verifique a conectividade."
      );
    } finally {
      setGenerating(false);
    }
  }

  function downloadReport() {
    if (!aiReport) return;
    const blob = new Blob([aiReport], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-executivo-${new Date().toISOString().split("T")[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* ─── KPIs headline ─── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Processos Mapeados",
            value: stats.totalProcesses,
            sub: `${stats.completedProcesses} concluídos (${completionRate}%)`,
            icon: Users,
            color: "text-foursys-info",
          },
          {
            label: "Automatizados",
            value: automatedCount,
            sub: `${inDevCount} em desenvolvimento`,
            icon: Zap,
            color: "text-foursys-success",
          },
          {
            label: "ROI Potencial",
            value: fmtCurrency(stats.totalRoiAnnual),
            sub: "economia anual projetada",
            icon: DollarSign,
            color: "text-foursys-warning",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-white/8 bg-foursys-surface/60 p-4 space-y-2"
          >
            <div className="flex items-center gap-2">
              <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
              <span className="text-xs text-foursys-text-muted">{kpi.label}</span>
            </div>
            <p className="text-2xl font-bold text-foursys-text">{kpi.value}</p>
            <p className="text-xs text-foursys-text-dim">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* ─── Top processos ─── */}
        <div className="rounded-xl border border-white/8 bg-foursys-surface/60 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foursys-text">
            Top Processos por Prioridade
          </h3>
          <div className="space-y-3">
            {ranked.map((p, idx) => (
              <div key={p.id} className="flex items-center gap-3">
                <span className="text-xs font-bold text-foursys-text-dim w-4">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foursys-text truncate">
                    {p.process_name}
                  </p>
                  <p className="text-xs text-foursys-text-dim">{p.area_name}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-foursys-accent">
                    PA {p.scores!.automation_potential.toFixed(2)}
                  </span>
                  <Badge
                    className={`text-[10px] px-1.5 py-0 ${
                      PIPELINE_COLORS[p.pipeline_stage] || ""
                    }`}
                  >
                    {PIPELINE_LABELS[p.pipeline_stage] || p.pipeline_stage}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ─── Distribuição pipeline ─── */}
        <div className="rounded-xl border border-white/8 bg-foursys-surface/60 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foursys-text">
            Distribuição no Pipeline
          </h3>
          <div className="space-y-3">
            {Object.entries(PIPELINE_LABELS).map(([key, label]) => {
              const count = stageCounts[key] || 0;
              const pct = stats.totalProcesses
                ? Math.round((count / stats.totalProcesses) * 100)
                : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span
                      className={
                        PIPELINE_COLORS[key]?.split(" ")[1] ||
                        "text-foursys-text-muted"
                      }
                    >
                      {label}
                    </span>
                    <span className="text-foursys-text-dim">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <Progress
                    value={pct}
                    className="h-1.5 bg-white/5"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── Scores médios por categoria ─── */}
      <div className="rounded-xl border border-white/8 bg-foursys-surface/60 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-foursys-text">
          Perfil Médio de Viabilidade do Portfolio
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {CATEGORIES.map((cat) => {
            const score = avgCategoryScores[cat] || 0;
            const pct = (score / 5) * 100;
            return (
              <div key={cat} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-foursys-text-muted">
                    {CATEGORY_LABELS[cat]}
                  </span>
                  <span className="font-semibold text-foursys-text">
                    {score.toFixed(1)}
                  </span>
                </div>
                <Progress value={pct} className="h-1.5 bg-white/5" />
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── Geração com IA ─── */}
      <div className="rounded-xl border border-foursys-accent/20 bg-foursys-accent/5 p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foursys-text flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-foursys-accent" />
              Relatório Executivo com IA
            </h3>
            <p className="text-xs text-foursys-text-muted mt-0.5">
              Gera um relatório narrativo em markdown com insights e recomendações
            </p>
          </div>
          <div className="flex gap-2">
            {aiReport && (
              <Button variant="outline" size="sm" onClick={downloadReport}>
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Baixar .md
              </Button>
            )}
            <Button
              variant="accent"
              size="sm"
              onClick={generateAiReport}
              disabled={generating}
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Gerando…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                  {aiReport ? "Regenerar" : "Gerar Relatório"}
                </>
              )}
            </Button>
          </div>
        </div>

        {aiReport && (
          <div className="rounded-lg bg-foursys-bg/80 border border-white/5 p-4 max-h-96 overflow-y-auto">
            <pre className="text-xs text-foursys-text-muted whitespace-pre-wrap font-mono leading-relaxed">
              {aiReport}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
