"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowRight, Bot, MessageSquare, Trash2 } from "lucide-react";
import Link from "next/link";
import type { Process, ProcessScore } from "@/types";
import type { FlowchartReviewStats } from "@/lib/supabase-queries";

interface ProcessTableProps {
  processes: (Process & { scores: ProcessScore | null })[];
  onDelete: (id: string) => void;
  responseCounts?: Record<string, number>;
  /** Feature 02.07 — contagem de elementos do fluxo ainda IA-puro. */
  flowReviewStats?: Record<string, FlowchartReviewStats>;
  /** Quando true, oculta linhas com 0 elementos IA não revisados. */
  filterUnreviewedOnly?: boolean;
}

const PIPELINE_MAP: Record<string, string> = {
  created: "Criado",
  mapped: "Mapeado",
  assessed: "Avaliado",
  prioritized: "Priorizado",
  approved: "Aprovado",
  in_development: "Em Desenvolvimento",
  automated: "Automatizado",
  // legacy values
  identified: "Identificado",
};

const TOTAL_QUESTIONS = 37; // Q1-Q39 minus Q32 (removed) and Q34 (calculated)

function getCompletenessColor(pct: number) {
  if (pct >= 90) return "bg-foursys-success";
  if (pct >= 60) return "bg-foursys-warning";
  if (pct >= 30) return "bg-foursys-accent";
  return "bg-foursys-danger";
}

export function ProcessTable({
  processes,
  onDelete,
  responseCounts,
  flowReviewStats,
  filterUnreviewedOnly = false,
}: ProcessTableProps) {
  const visible = filterUnreviewedOnly
    ? processes.filter((p) => (flowReviewStats?.[p.id]?.ai_unreviewed ?? 0) > 0)
    : processes;
  if (visible.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Processos</CardTitle>
          <CardDescription>
            Nenhum processo mapeado ainda.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="text-left font-medium p-3">Processo</th>
                <th className="text-left font-medium p-3">Área</th>
                <th className="text-left font-medium p-3">Pipeline</th>
                <th className="text-center font-medium p-3">Dados</th>
                <th className="text-center font-medium p-3">Revisão IA</th>
                <th className="text-right font-medium p-3">PA</th>
                <th className="text-right font-medium p-3">FTE</th>
                <th className="text-right font-medium p-3">ROI</th>
                <th className="text-right font-medium p-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((process) => {
                return (
                  <tr
                    key={process.id}
                    className="border-b last:border-0 hover:bg-muted/20 transition-colors"
                  >
                    <td className="p-3">
                      <div className="font-medium">
                        {process.process_name || "Sem nome"}
                      </div>
                      {process.interviewee_name && (
                        <div className="text-xs text-muted-foreground">
                          {process.interviewee_name}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {process.area_name || "—"}
                    </td>
                    <td className="p-3">
                      <span className="text-xs text-muted-foreground">
                        {PIPELINE_MAP[process.process_stage ?? process.pipeline_stage] || "Criado"}
                      </span>
                    </td>
                    <td className="p-3">
                      {responseCounts && (
                        (() => {
                          const count = responseCounts[process.id] || 0;
                          const pct = Math.min(Math.round((count / TOTAL_QUESTIONS) * 100), 100);
                          return (
                            <div className="flex items-center gap-2 justify-center">
                              <div className="w-12 h-1.5 rounded-full bg-muted overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${getCompletenessColor(pct)}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs font-mono text-muted-foreground">
                                {pct}%
                              </span>
                            </div>
                          );
                        })()
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {flowReviewStats?.[process.id] ? (
                        (() => {
                          const stats = flowReviewStats[process.id];
                          if (stats.total === 0) {
                            return (
                              <span className="text-[10px] text-muted-foreground">
                                —
                              </span>
                            );
                          }
                          if (stats.ai_unreviewed === 0) {
                            return (
                              <span className="text-[10px] text-foursys-success font-medium">
                                100%
                              </span>
                            );
                          }
                          const pct = Math.round(
                            ((stats.total - stats.ai_unreviewed) /
                              stats.total) *
                              100
                          );
                          return (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] text-foursys-text"
                              title={`${stats.ai_unreviewed} elemento(s) IA não revisado(s)`}
                            >
                              <Bot className="h-3 w-3 text-fuchsia-400" />
                              {pct}%
                            </span>
                          );
                        })()
                      ) : (
                        <span className="text-[10px] text-muted-foreground">
                          —
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right font-mono">
                      {process.scores
                        ? Number(process.scores.automation_potential).toFixed(2)
                        : "—"}
                    </td>
                    <td className="p-3 text-right font-mono">
                      {process.scores
                        ? Number(process.scores.fte_annual).toFixed(2)
                        : "—"}
                    </td>
                    <td className="p-3 text-right font-mono">
                      {process.scores?.roi_annual
                        ? new Intl.NumberFormat("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                            maximumFractionDigits: 0,
                          }).format(Number(process.scores.roi_annual))
                        : "—"}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1">
                        {process.status !== "completed" && (
                          <Link href={`/chat/${process.id}`}>
                            <Button variant="ghost" size="icon-sm" title="Continuar chat">
                              <MessageSquare className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        )}
                        <Link href={`/processes/${process.id}`}>
                          <Button variant="ghost" size="icon-sm" title="Ver detalhe">
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Excluir"
                          onClick={() => onDelete(process.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
