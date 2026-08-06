"use client";

import { useEffect, useState, useMemo } from "react";
import { getDashboardStats, getCampaigns } from "@/lib/supabase-queries";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, Zap, Users, DollarSign, CheckCircle2 } from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/scoring-engine";
import type { Process, ProcessScore, Campaign, ScoreCategory } from "@/types";

interface ProcessWithScore extends Process {
  scores: ProcessScore | null;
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

function fmt(n: number, d = 0) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: d });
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

export default function ResumoPage() {
  const [processes, setProcesses] = useState<ProcessWithScore[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getDashboardStats(), getCampaigns()])
      .then(([stats, camps]) => {
        setProcesses(stats.processes);
        setCampaigns(camps);
      })
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const scored = processes.filter((p) => p.scores);
    const completed = processes.filter((p) => p.status === "completed");
    const automated = processes.filter((p) => p.pipeline_stage === "automated");
    const totalRoi = scored.reduce((s, p) => s + (p.scores?.roi_annual || 0), 0);
    const realRoi = automated.reduce((s, p) => s + (p.scores?.roi_annual || 0), 0);
    return { scored, completed, automated, totalRoi, realRoi };
  }, [processes]);

  // Top 3 por automation_potential
  const top3 = useMemo(
    () =>
      [...processes]
        .filter((p) => p.scores)
        .sort((a, b) => (b.scores?.automation_potential || 0) - (a.scores?.automation_potential || 0))
        .slice(0, 3),
    [processes]
  );

  // Scores médios por categoria
  const avgCat = useMemo(() => {
    const result = {} as Record<ScoreCategory, number>;
    for (const cat of CATEGORIES) {
      const vals = processes
        .filter((p) => p.scores)
        .map((p) => getCategoryScore(p.scores!, cat))
        .filter((v) => v > 0);
      result[cat] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    }
    return result;
  }, [processes]);

  // Distribuição por área
  const byArea = useMemo(() => {
    const map: Record<string, { total: number; fte: number; roi: number }> = {};
    for (const p of processes) {
      const area = p.area_name || "Sem área";
      if (!map[area]) map[area] = { total: 0, fte: 0, roi: 0 };
      map[area].total++;
      if (p.scores) {
        map[area].fte += p.scores.fte_annual || 0;
        map[area].roi += p.scores.roi_annual || 0;
      }
    }
    return Object.entries(map).sort((a, b) => b[1].roi - a[1].roi);
  }, [processes]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight gradient-text">Resumo</h1>
        <p className="text-sm text-foursys-text-muted mt-1">
          Visão consolidada do programa de automação ·{" "}
          {campaigns.length} área{campaigns.length !== 1 ? "s" : ""} mapeada{campaigns.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Processos", value: processes.length, sub: `${stats.completed.length} concluídos`, icon: Users, color: "text-foursys-info" },
          { label: "Automatizados", value: stats.automated.length, sub: `${processes.filter(p => p.pipeline_stage === "in_development").length} em desenvolvimento`, icon: Zap, color: "text-foursys-success" },
          { label: "ROI Real", value: fmtCurrency(stats.realRoi), sub: "automações em produção", icon: TrendingUp, color: "text-foursys-success" },
          { label: "ROI Potencial", value: fmtCurrency(stats.totalRoi), sub: "saving estimado total", icon: DollarSign, color: "text-foursys-warning" },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-white/8 bg-foursys-surface/60 p-4 space-y-2">
            <div className="flex items-center gap-2">
              <k.icon className={`h-4 w-4 ${k.color}`} />
              <span className="text-xs text-foursys-text-muted">{k.label}</span>
            </div>
            <p className="text-2xl font-bold text-foursys-text">{k.value}</p>
            <p className="text-xs text-foursys-text-dim">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Top 3 processos */}
        <div className="rounded-xl border border-white/8 bg-foursys-surface/60 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-foursys-text">
            Principais Oportunidades
          </h2>
          <div className="space-y-4">
            {top3.map((p, i) => (
              <div key={p.id} className="flex gap-3">
                <span className="text-2xl font-bold text-foursys-text-dim w-6 shrink-0">
                  {i + 1}
                </span>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foursys-text">
                      {p.process_name}
                    </span>
                    <Badge className={`text-[10px] px-1.5 py-0 ${PIPELINE_COLORS[p.pipeline_stage] || ""}`}>
                      {PIPELINE_LABELS[p.pipeline_stage]}
                    </Badge>
                  </div>
                  <p className="text-xs text-foursys-text-muted">{p.area_name}</p>
                  <div className="flex gap-3 text-xs text-foursys-text-dim">
                    <span>PA {p.scores?.automation_potential.toFixed(2)}</span>
                    <span>·</span>
                    <span>FTE {fmt(p.scores?.fte_annual || 0, 1)}/ano</span>
                    {p.scores?.roi_annual && (
                      <>
                        <span>·</span>
                        <span className="text-foursys-success">{fmtCurrency(p.scores.roi_annual)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Por área */}
        <div className="rounded-xl border border-white/8 bg-foursys-surface/60 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-foursys-text">Por Área</h2>
          <div className="space-y-3">
            {byArea.map(([area, data]) => (
              <div key={area} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="h-3.5 w-3.5 text-foursys-accent shrink-0" />
                  <span className="text-sm text-foursys-text truncate">{area}</span>
                </div>
                <div className="flex gap-3 text-xs text-foursys-text-dim shrink-0">
                  <span>{data.total} processo{data.total !== 1 ? "s" : ""}</span>
                  {data.roi > 0 && (
                    <span className="text-foursys-success font-medium">
                      {fmtCurrency(data.roi)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Perfil de viabilidade */}
      <div className="rounded-xl border border-white/8 bg-foursys-surface/60 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-foursys-text">
          Perfil Médio de Viabilidade
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {CATEGORIES.map((cat) => {
            const score = avgCat[cat] || 0;
            const pct = (score / 5) * 100;
            return (
              <div key={cat} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-foursys-text-muted">{CATEGORY_LABELS[cat]}</span>
                  <span className="font-semibold text-foursys-text">{score.toFixed(1)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-foursys-accent transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-foursys-text-dim text-center">
        Para o relatório executivo completo com análise de IA, acesse{" "}
        <a href="/dashboard" className="text-foursys-accent hover:underline">
          Dashboard → Relatório Executivo
        </a>
      </p>
    </div>
  );
}
