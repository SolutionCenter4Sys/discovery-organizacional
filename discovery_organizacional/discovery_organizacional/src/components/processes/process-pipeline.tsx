"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  updateProcess,
  updateProcessStageHttp,
  getProcessStageHistory,
} from "@/lib/supabase-queries";
import { Loader2, ChevronRight } from "lucide-react";
import type {
  Process,
  ProcessScore,
  ProcessStage,
  ProcessStageHistoryEntry,
} from "@/types";
import { PROCESS_STAGE_LABELS } from "@/types";

interface ProcessPipelineProps {
  process: Process & { scores: ProcessScore | null };
  onUpdate: (
    p: (Process & { scores: ProcessScore | null }) | null
  ) => void;
  /** Sincroniza histórico/resumo no header do pai após mudança de stage. */
  onHistoryChanged?: () => void;
}

const PIPELINE_STAGES: {
  key: ProcessStage;
  label: string;
  description: string;
}[] = [
  {
    key: "created",
    label: "Criado",
    description: "Processo cadastrado, sem fluxo ainda",
  },
  {
    key: "mapped",
    label: "Mapeado",
    description: "Fluxo criado e validado",
  },
  {
    key: "assessed",
    label: "Avaliado",
    description: "Score de automação calculado",
  },
  {
    key: "prioritized",
    label: "Priorizado",
    description: "Marcado para automação pela equipe",
  },
  {
    key: "approved",
    label: "Aprovado",
    description: "Budget aprovado pela diretoria",
  },
  {
    key: "in_development",
    label: "Em Desenvolvimento",
    description: "Automação sendo construída",
  },
  {
    key: "automated",
    label: "Automatizado",
    description: "Robô em produção",
  },
];

function formatPtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}

function formatHistoryAuthor(entry: ProcessStageHistoryEntry): string {
  const author =
    entry.changed_by_email ??
    (entry.changed_by && !/^[0-9a-f-]{36}$/i.test(entry.changed_by)
      ? entry.changed_by
      : null) ??
    "usuário desconhecido";
  if (entry.note?.startsWith("IA")) {
    return `IA · em colaboração com ${author}`;
  }
  return author;
}

function isCreationEntry(entry: ProcessStageHistoryEntry): boolean {
  return entry.note === "Processo criado" && entry.from_stage === null;
}

function stageTransitionLabel(entry: ProcessStageHistoryEntry): string {
  const from =
    entry.from_stage != null
      ? (PROCESS_STAGE_LABELS[entry.from_stage] ?? entry.from_stage)
      : "—";
  const to = PROCESS_STAGE_LABELS[entry.to_stage] ?? entry.to_stage;
  return `${from} → ${to}`;
}

export function ProcessPipeline({
  process,
  onUpdate,
  onHistoryChanged,
}: ProcessPipelineProps) {
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState(process.reviewer_notes || "");
  const [history, setHistory] = useState<ProcessStageHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const currentStage = (process.process_stage ??
    process.pipeline_stage ??
    "created") as ProcessStage;

  const currentIndex = PIPELINE_STAGES.findIndex(
    (s) => s.key === currentStage
  );

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const entries = await getProcessStageHistory(process.id);
      setHistory(entries);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [process.id]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const historyDescending = [...history].sort(
    (a, b) =>
      new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime()
  );

  async function moveToStage(stage: ProcessStage) {
    setSaving(true);
    try {
      await updateProcessStageHttp(process.id, stage, notes || undefined, true);
      if (notes) {
        await updateProcess(process.id, {
          reviewer_notes: notes,
        } as Partial<Process>);
      }
      onUpdate({ ...process, process_stage: stage });
      await loadHistory();
      onHistoryChanged?.();
    } catch {
      // handle silently
    } finally {
      setSaving(false);
    }
  }

  async function saveNotes() {
    setSaving(true);
    try {
      const updated = await updateProcess(process.id, {
        reviewer_notes: notes,
      } as Partial<Process>);
      onUpdate({ ...process, ...updated });
    } catch {
      // handle silently
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pipeline de Processo</CardTitle>
          <CardDescription>
            Acompanhe o progresso deste processo no pipeline
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-1 overflow-x-auto pb-2">
            {PIPELINE_STAGES.map((stage, index) => {
              const isCurrent = stage.key === currentStage;
              const isPast = index < currentIndex;

              return (
                <div key={stage.key} className="flex items-center">
                  <button
                    onClick={() => moveToStage(stage.key as ProcessStage)}
                    disabled={saving}
                    className={`rounded-lg px-3 py-2 text-xs whitespace-nowrap transition-colors ${
                      isCurrent
                        ? "bg-primary text-primary-foreground font-medium"
                        : isPast
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {stage.label}
                  </button>
                  {index < PIPELINE_STAGES.length - 1 && (
                    <ChevronRight className="h-3 w-3 text-muted-foreground mx-0.5 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 rounded-lg bg-muted/50 p-3">
            <p className="text-sm font-medium">
              {PIPELINE_STAGES[currentIndex]?.label}
            </p>
            <p className="text-xs text-muted-foreground">
              {PIPELINE_STAGES[currentIndex]?.description}
            </p>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4">
            <p className="text-sm font-medium mb-3">Histórico de transições</p>
            {historyLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando histórico…
              </div>
            ) : historyDescending.length === 0 ? (
              <ul className="border-l-2 border-foursys-primary/30 pl-4 space-y-3">
                <li>
                  <p className="text-sm">
                    Processo criado por{" "}
                    {process.interviewee_name || "analista"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatPtDateTime(process.created_at)}
                  </p>
                </li>
              </ul>
            ) : (
              <ul className="border-l-2 border-foursys-primary/30 pl-4 space-y-4">
                {historyDescending.map((entry) => (
                  <li key={entry.id}>
                    <p className="text-sm font-medium">
                      {isCreationEntry(entry)
                        ? `Processo criado por ${formatHistoryAuthor(entry)}`
                        : stageTransitionLabel(entry)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatPtDateTime(entry.changed_at)}
                      {!isCreationEntry(entry) && (
                        <> · {formatHistoryAuthor(entry)}</>
                      )}
                    </p>
                    {entry.note && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {entry.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notas de Revisão</CardTitle>
          <CardDescription>
            Adicione observações sobre este processo
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={notes}
            onChange={(e) =>
              setNotes((e.target as HTMLTextAreaElement).value)
            }
            placeholder="Notas, observações, decisões..."
            rows={3}
          />
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={saveNotes} disabled={saving}>
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                "Salvar Notas"
              )}
            </Button>
            <Badge variant="outline" className="text-xs">
              {process.review_status === "approved"
                ? "Aprovado"
                : process.review_status === "manager_reviewed"
                  ? "Revisado pelo Gestor"
                  : process.review_status === "needs_revision"
                    ? "Precisa Revisão"
                    : "Pendente de Revisão"}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
