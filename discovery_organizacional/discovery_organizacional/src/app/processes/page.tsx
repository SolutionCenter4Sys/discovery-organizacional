"use client";

import { useEffect, useState } from "react";
import { ProcessTable } from "@/components/processes/process-table";
import {
  getProcesses,
  deleteProcess,
  getResponseCounts,
  getFlowchartReviewStats,
  type FlowchartReviewStats,
} from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { Plus, Loader2, Search, Download, ChevronDown } from "lucide-react";
import { exportProcessesToCSV, downloadCSV } from "@/lib/export-csv";
import { exportProcessesToXLSX } from "@/lib/export-xlsx";
import Link from "next/link";
import type { Process, ProcessScore } from "@/types";

export default function ProcessesPage() {
  const [processes, setProcesses] = useState<
    (Process & { scores: ProcessScore | null })[]
  >([]);
  const [responseCounts, setResponseCounts] = useState<Record<string, number>>({});
  const [flowReviewStats, setFlowReviewStats] = useState<
    Record<string, FlowchartReviewStats>
  >({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [unreviewedOnly, setUnreviewedOnly] = useState(false);
  const [exportingXlsx, setExportingXlsx] = useState(false);

  useEffect(() => {
    loadProcesses();
  }, []);

  async function loadProcesses() {
    try {
      const [data, counts, stats] = await Promise.all([
        getProcesses(),
        getResponseCounts(),
        getFlowchartReviewStats().catch(() => ({})),
      ]);
      setProcesses(data);
      setResponseCounts(counts);
      setFlowReviewStats(stats);
    } catch {
      // Handle silently for now
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Tem certeza que deseja excluir este processo?")) return;
    try {
      await deleteProcess(id);
      setProcesses((prev) => prev.filter((p) => p.id !== id));
    } catch {
      alert("Erro ao excluir processo.");
    }
  }

  const filtered = processes.filter((p) => {
    const matchSearch =
      !search ||
      p.process_name?.toLowerCase().includes(search.toLowerCase()) ||
      p.area_name?.toLowerCase().includes(search.toLowerCase()) ||
      p.interviewee_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight gradient-text">Processos</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {processes.length} processo{processes.length !== 1 ? "s" : ""}{" "}
            mapeado{processes.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {processes.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="outline">
                    <Download className="h-4 w-4 mr-1" />
                    Exportar
                    <ChevronDown className="h-4 w-4 ml-1 opacity-70" />
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>CSV (lista simples)</DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => {
                      const csv = exportProcessesToCSV(filtered, ",");
                      downloadCSV(
                        csv,
                        `processos_${new Date().toISOString().slice(0, 10)}.csv`
                      );
                    }}
                  >
                    Separador vírgula (,)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      const csv = exportProcessesToCSV(filtered, ";");
                      downloadCSV(
                        csv,
                        `processos_${new Date().toISOString().slice(0, 10)}.csv`
                      );
                    }}
                  >
                    Separador ponto e vírgula (;)
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Relatório completo (XLSX)</DropdownMenuLabel>
                  <DropdownMenuItem
                    disabled={exportingXlsx || !filtered.length}
                    onClick={() => {
                      setExportingXlsx(true);
                      exportProcessesToXLSX(
                        filtered,
                        `discovery_organizacional_${new Date().toISOString().slice(0, 10)}.xlsx`,
                        {
                          search,
                          status: statusFilter,
                          totalInDatabase: processes.length,
                        }
                      )
                        .catch((err) => {
                          console.error("Falha ao exportar XLSX:", err);
                          alert(
                            "Não foi possível gerar o relatório XLSX. Verifique o console."
                          );
                        })
                        .finally(() => setExportingXlsx(false));
                    }}
                  >
                    {exportingXlsx ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Gerando relatório...
                      </>
                    ) : (
                      "Planilha multi-aba (.xlsx)"
                    )}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Link href="/processes/new">
            <Button>
              <Plus className="h-4 w-4 mr-1" />
              Novo Processo
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, área ou entrevistado..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch((e.target as HTMLInputElement).value)}
          />
        </div>
        <div className="flex gap-1">
          {["all", "pending", "in_progress", "completed"].map((s) => (
            <Button
              key={s}
              variant={statusFilter === s ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter(s)}
            >
              {s === "all"
                ? "Todos"
                : s === "pending"
                  ? "Pendentes"
                  : s === "in_progress"
                    ? "Em andamento"
                    : "Concluídos"}
            </Button>
          ))}
          <Button
            variant={unreviewedOnly ? "accent" : "outline"}
            size="sm"
            onClick={() => setUnreviewedOnly((v) => !v)}
            title="Mostrar só processos com nós IA não revisados"
          >
            IA não revisada
          </Button>
        </div>
      </div>

      <ProcessTable
        processes={filtered}
        onDelete={handleDelete}
        responseCounts={responseCounts}
        flowReviewStats={flowReviewStats}
        filterUnreviewedOnly={unreviewedOnly}
      />
    </div>
  );
}
