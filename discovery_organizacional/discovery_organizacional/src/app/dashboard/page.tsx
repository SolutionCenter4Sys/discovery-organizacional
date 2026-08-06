"use client";

import { useEffect, useState, useMemo } from "react";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { PriorityRanking } from "@/components/dashboard/priority-ranking";
import { DashboardCharts } from "@/components/dashboard/charts";
import { CrossReference } from "@/components/dashboard/cross-reference";
import { ExecutiveSummary } from "@/components/dashboard/executive-summary";
import { CatalogAnalyticsPanel } from "@/components/dashboard/catalog-analytics-panel";
import { getDashboardStats, getCampaigns } from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Loader2, Filter, X } from "lucide-react";
import Link from "next/link";
import type { Process, ProcessScore, Campaign, ProcessStage } from "@/types";
import { AmbientBackground } from "@/components/layout/ambient-background";

interface DashboardData {
  totalProcesses: number;
  completedProcesses: number;
  totalRoiAnnual: number;
  processes: (Process & { scores: ProcessScore | null })[];
}

const PIPELINE_LABELS: Record<ProcessStage, string> = {
  created: "Criado",
  mapped: "Mapeado",
  assessed: "Avaliado",
  prioritized: "Priorizado",
  approved: "Aprovado",
  in_development: "Em Desenvolvimento",
  automated: "Automatizado",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterArea, setFilterArea] = useState<string>("all");
  const [filterCampaign, setFilterCampaign] = useState<string>("all");
  const [filterPipeline, setFilterPipeline] = useState<string>("all");

  useEffect(() => {
    Promise.all([getDashboardStats(), getCampaigns()])
      .then(([stats, camps]) => {
        setData(stats);
        setCampaigns(camps);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const areas = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    data.processes.forEach((p) => {
      if (p.area_name) set.add(p.area_name);
    });
    return Array.from(set).sort();
  }, [data]);

  const filteredProcesses = useMemo(() => {
    if (!data) return [];
    return data.processes.filter((p) => {
      if (filterArea !== "all" && p.area_name !== filterArea) return false;
      if (filterCampaign !== "all" && p.campaign_id !== filterCampaign) return false;
      if (filterPipeline !== "all" && p.process_stage !== filterPipeline) return false;
      return true;
    });
  }, [data, filterArea, filterCampaign, filterPipeline]);

  const filteredStats = useMemo(() => {
    const completed = filteredProcesses.filter((p) => p.status === "completed");
    let totalRoi = 0;
    let realRoi = 0;
    for (const p of filteredProcesses) {
      if (p.scores) {
        totalRoi += Number(p.scores.roi_annual) || 0;
        if (p.pipeline_stage === "automated" || p.process_stage === "automated") {
          realRoi += Number(p.scores.roi_annual) || 0;
        }
      }
    }
    return {
      totalProcesses: filteredProcesses.length,
      completedProcesses: completed.length,
      totalRoiAnnual: totalRoi,
      realRoiAnnual: realRoi,
    };
  }, [filteredProcesses]);

  const hasFilters = filterArea !== "all" || filterCampaign !== "all" || filterPipeline !== "all";

  function clearFilters() {
    setFilterArea("all");
    setFilterCampaign("all");
    setFilterPipeline("all");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          Erro ao carregar dados: {error}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const isEmpty = data.totalProcesses === 0;

  return (
    <div className="relative p-6 space-y-6">
      <AmbientBackground variant="dashboard" />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight gradient-text">
            Dashboard
          </h1>
          <p className="text-sm text-foursys-text-muted mt-1">
            Visão consolidada de todos os processos mapeados
          </p>
        </div>
        <Link href="/campaigns">
          <Button variant="accent">
            <Plus className="h-4 w-4 mr-1" />
            Nova Área
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="relative z-10">
        <Tabs defaultValue="overview">
          <TabsList className="mb-6">
            <TabsTrigger value="overview">Visão Geral</TabsTrigger>
            <TabsTrigger value="report">Relatório Executivo</TabsTrigger>
          </TabsList>

          {/* ─── Visão Geral ─── */}
          <TabsContent value="overview">
            <div className="space-y-6">
              {!isEmpty && (
                <div className="flex items-center gap-2 flex-wrap">
                  <Filter className="h-4 w-4 text-foursys-text-muted" />
                  <select
                    value={filterArea}
                    onChange={(e) => setFilterArea(e.target.value)}
                    className="rounded-md border border-white/10 bg-foursys-surface/40 px-2 py-1 text-sm text-foursys-text"
                  >
                    <option value="all">Todas as áreas</option>
                    {areas.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>

                  <select
                    value={filterCampaign}
                    onChange={(e) => setFilterCampaign(e.target.value)}
                    className="rounded-md border border-white/10 bg-foursys-surface/40 px-2 py-1 text-sm text-foursys-text"
                  >
                    <option value="all">Todos os processos</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>

                  <select
                    value={filterPipeline}
                    onChange={(e) => setFilterPipeline(e.target.value)}
                    className="rounded-md border border-white/10 bg-foursys-surface/40 px-2 py-1 text-sm text-foursys-text"
                  >
                    <option value="all">Todos os estágios</option>
                    {(Object.entries(PIPELINE_LABELS) as [ProcessStage, string][]).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>

                  {hasFilters && (
                    <Button variant="ghost" size="sm" onClick={clearFilters}>
                      <X className="h-3.5 w-3.5 mr-1" />
                      Limpar
                    </Button>
                  )}

                  {hasFilters && (
                    <Badge variant="secondary" className="text-xs">
                      {filteredProcesses.length} de {data.totalProcesses} processos
                    </Badge>
                  )}
                </div>
              )}

              <KpiCards
                totalProcesses={filteredStats.totalProcesses}
                completedProcesses={filteredStats.completedProcesses}
                totalRoiAnnual={filteredStats.totalRoiAnnual}
                realRoiAnnual={filteredStats.realRoiAnnual}
              />

              <CatalogAnalyticsPanel />

              {isEmpty ? (
                <div className="rounded-xl border border-dashed border-white/10 bg-foursys-surface/40 p-12 text-center">
                  <h3 className="text-lg font-medium text-foursys-text">
                    Nenhum processo mapeado
                  </h3>
                  <p className="text-sm text-foursys-text-muted mt-2 mb-4">
                    Inicie um mapeamento para cadastrar o primeiro processo e visualizar fluxos e métricas.
                  </p>
                  <Link href="/campaigns">
                    <Button variant="accent">
                      <Plus className="h-4 w-4 mr-1" />
                      Criar Área
                    </Button>
                  </Link>
                </div>
              ) : (
                <>
                  <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
                    <DashboardCharts processes={filteredProcesses} />
                    <PriorityRanking processes={filteredProcesses} />
                  </div>

                  {filteredProcesses.length >= 2 && (
                    <CrossReference processes={filteredProcesses} />
                  )}
                </>
              )}
            </div>
          </TabsContent>

          {/* ─── Relatório Executivo ─── */}
          <TabsContent value="report">
            <ExecutiveSummary
              processes={data.processes}
              stats={{
                totalProcesses: data.totalProcesses,
                completedProcesses: data.completedProcesses,
                totalRoiAnnual: data.totalRoiAnnual,
              }}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
