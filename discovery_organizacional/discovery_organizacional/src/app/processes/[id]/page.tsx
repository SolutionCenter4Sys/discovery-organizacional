"use client";

import { useEffect, useState, useCallback } from "react";
import { use } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  getProcess,
  getResponses,
  getChatMessages,
  getProcessStageHistory,
  triggerAutomationPrefill,
} from "@/lib/supabase-queries";
import type { PrefillAnswer } from "@/lib/agents/automation-prefill";
import { AutomationPrefillPanel } from "@/components/processes/automation-prefill-panel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { calculateCompleteness, type CompletenessResult } from "@/lib/completeness";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ProcessSummary } from "@/components/processes/process-summary";
import { ProcessROIConfig } from "@/components/processes/process-roi-config";
import { ProcessMetadataEditor } from "@/components/processes/process-metadata-editor";
import { ProcessResponses } from "@/components/processes/process-responses";
import { ProcessFlowchart } from "@/components/processes/flowchart";
import { DocumentUploader } from "@/components/processes/document-uploader";
import { DocumentLibrary } from "@/components/processes/document-library";
import { GenerateFlowchartFromDocsButton } from "@/components/processes/generate-flowchart-from-docs";
import { DocumentCompletenessCard } from "@/components/processes/document-completeness-card";
import { InterviewCompletenessCard } from "@/components/processes/interview-completeness-card";
import {
  Loader2,
  ArrowLeft,
  FileText,
  Zap,
  BarChart3,
  ChevronRight,
  FlameKindling,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import type {
  Process,
  ProcessScore,
  ProcessStage,
  ProcessStageHistoryEntry,
  ProcessDocumentListItem,
  QuestionResponse,
} from "@/types";
import { PROCESS_STAGE_LABELS, PROCESS_STAGE_ORDER } from "@/types";
import { coerceScoreNumber, normalizeProcessScore } from "@/lib/scoring-engine";

type StepId = "docs" | "fluxo" | "avaliacao" | "potencial";

const TAB_ALIASES: Record<string, StepId> = {
  docs: "docs",
  fluxo: "fluxo",
  avaliacao: "avaliacao",
  potencial: "potencial",
  results: "fluxo",
  quick: "avaliacao",
  deep: "avaliacao",
};

function resolveTabToStep(tab: string | null): StepId | null {
  if (tab === null) return null;
  return TAB_ALIASES[tab] ?? null;
}

function isAssessmentTabAlias(tab: string | null): boolean {
  return tab === "quick" || tab === "deep" || tab === "avaliacao";
}

function resolveInitialStep(
  tab: string | null,
  importMode: string | null
): { step: StepId; deepLink: boolean } {
  if (importMode === "miro") return { step: "fluxo", deepLink: false };
  const mapped = resolveTabToStep(tab);
  if (mapped) return { step: mapped, deepLink: true };
  return { step: "fluxo", deepLink: false };
}

function formatPtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}

interface StepConfig {
  id: StepId;
  label: string;
  icon: React.ReactNode;
  sublabel?: string;
  inProgress?: boolean;
}

interface ProcessProgress {
  responseCount: number;
  chatMessageCount: number;
}

function hasScores(process: Process & { scores: ProcessScore | null }): boolean {
  return process.scores != null;
}

function isStepDone(
  stepId: StepId,
  process: Process & { scores: ProcessScore | null },
  progress: ProcessProgress
): boolean {
  switch (stepId) {
    case "docs":
      return progress.responseCount > 0;
    case "fluxo":
      return process.status === "completed";
    case "avaliacao":
      return progress.chatMessageCount > 0 || process.status === "completed";
    case "potencial":
      return hasScores(process);
    default: {
      const _exhaustive: never = stepId;
      return _exhaustive;
    }
  }
}

function isStepInProgress(
  stepId: StepId,
  process: Process & { scores: ProcessScore | null },
  progress: ProcessProgress
): boolean {
  if (isStepDone(stepId, process, progress)) return false;
  switch (stepId) {
    case "avaliacao":
      return progress.responseCount > 0 || progress.chatMessageCount > 0;
    case "potencial":
      return isStepDone("avaliacao", process, progress);
    default:
      return false;
  }
}

function getConfidenceLabel(
  process: Process & { scores: ProcessScore | null },
  progress: ProcessProgress
): { label: string; className: string } | null {
  if (!process.scores?.automation_potential) return null;
  if (process.status === "completed")
    return {
      label: "Final",
      className:
        "bg-foursys-success/15 text-foursys-success border-foursys-success/30",
    };
  if (progress.chatMessageCount > 0)
    return {
      label: "Parcial",
      className:
        "bg-foursys-info/15 text-foursys-info border-foursys-info/30",
    };
  return {
    label: "Preliminar",
    className:
      "bg-foursys-warning/15 text-foursys-warning border-foursys-warning/30",
  };
}

export default function ProcessDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tabParam = searchParams.get("tab");
  const importParam = searchParams.get("import");
  const initial = resolveInitialStep(tabParam, importParam);

  const [process, setProcess] = useState<
    (Process & { scores: ProcessScore | null }) | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [completeness, setCompleteness] = useState<CompletenessResult | null>(null);
  const [progress, setProgress] = useState<ProcessProgress>({
    responseCount: 0,
    chatMessageCount: 0,
  });
  const [activeStep, setActiveStep] = useState<StepId>(initial.step);
  const [deepLinkTab, setDeepLinkTab] = useState(initial.deepLink);
  const [showAssessment, setShowAssessment] = useState(
    initial.deepLink && isAssessmentTabAlias(tabParam)
  );
  const [stageHistory, setStageHistory] = useState<ProcessStageHistoryEntry[]>(
    []
  );
  const [prefillLoading, setPrefillLoading] = useState(false);
  const [prefillAnswers, setPrefillAnswers] = useState<PrefillAnswer[] | null>(
    null
  );
  const [prefillDone, setPrefillDone] = useState(false);
  const [confirmReprefill, setConfirmReprefill] = useState(false);
  const [prefillToast, setPrefillToast] = useState<string | null>(null);
  const [prefillError, setPrefillError] = useState<string | null>(null);
  const [processResponses, setProcessResponses] = useState<QuestionResponse[]>(
    []
  );
  const [libraryDocuments, setLibraryDocuments] = useState<
    ProcessDocumentListItem[]
  >([]);

  useEffect(() => {
    const next = resolveInitialStep(tabParam, importParam);
    if (importParam === "miro") {
      setActiveStep("fluxo");
      return;
    }
    if (next.deepLink) {
      setActiveStep(next.step);
      setDeepLinkTab(true);
      if (isAssessmentTabAlias(tabParam)) {
        setShowAssessment(true);
      }
    }
  }, [tabParam, importParam]);

  const navigateToStep = useCallback(
    (step: StepId) => {
      setActiveStep(step);
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", step);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const loadData = useCallback(async () => {
    const [proc, responses, chatMessages, history] = await Promise.all([
      getProcess(id),
      getResponses(id),
      getChatMessages(id).catch(() => []),
      getProcessStageHistory(id).catch(() => [] as ProcessStageHistoryEntry[]),
    ]);
    setProcess(proc);
    setStageHistory(history);
    setProcessResponses(responses);
    setCompleteness(calculateCompleteness(responses));
    const newProgress: ProcessProgress = {
      responseCount: responses.length,
      chatMessageCount: chatMessages.length,
    };
    setProgress(newProgress);
    if (proc) {
      if (chatMessages.length > 0 || responses.length > 0) {
        setShowAssessment(true);
      }
    }
  }, [id]);

  useEffect(() => {
    loadData().finally(() => setLoading(false));
  }, [loadData]);

  const runPrefill = useCallback(async () => {
    setPrefillLoading(true);
    setPrefillError(null);
    try {
      const result = await triggerAutomationPrefill(id);
      setPrefillAnswers(result.answers);
      setPrefillDone(true);
      setPrefillToast(`${result.savedCount} respostas pré-preenchidas`);
      setShowAssessment(true);
      navigateToStep("avaliacao");
      await loadData();
    } catch (err) {
      setPrefillError(
        err instanceof Error ? err.message : "Erro ao pré-preencher respostas."
      );
    } finally {
      setPrefillLoading(false);
    }
  }, [id, loadData, navigateToStep]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!process) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Processo não encontrado.</p>
        <Link href="/processes">
          <Button variant="outline" className="mt-4">
            Voltar
          </Button>
        </Link>
      </div>
    );
  }

  const backHref = process.campaign_id
    ? `/areas/${process.campaign_id}`
    : "/processes";

  const confidence = getConfidenceLabel(process, progress);
  const pa =
    process.scores?.automation_potential != null
      ? coerceScoreNumber(process.scores.automation_potential)
      : null;

  const steps: StepConfig[] = [
    {
      id: "docs",
      label: "Fontes",
      icon: <FileText className="h-4 w-4" />,
      sublabel:
        progress.responseCount > 0
          ? `${progress.responseCount} respostas`
          : "opcional",
    },
    {
      id: "fluxo",
      label: "Fluxo",
      icon: <BarChart3 className="h-4 w-4" />,
      sublabel: "principal",
    },
    {
      id: "avaliacao",
      label: "Avaliação",
      icon: <MessageSquare className="h-4 w-4" />,
      sublabel: isStepDone("avaliacao", process, progress)
        ? "concluído"
        : isStepInProgress("avaliacao", process, progress)
          ? "em andamento"
          : showAssessment
            ? "disponível"
            : "entrevista",
      inProgress: isStepInProgress("avaliacao", process, progress),
    },
    {
      id: "potencial",
      label: "Potencial de Automação",
      icon: <FlameKindling className="h-4 w-4" />,
      sublabel:
        pa != null && pa > 0
          ? `PA ${pa.toFixed(1)}`
          : isStepInProgress("potencial", process, progress)
            ? "aguardando score"
            : "scores e ROI",
      inProgress: isStepInProgress("potencial", process, progress),
    },
  ];

  const lastStageEntry =
    stageHistory.length > 0
      ? [...stageHistory].sort(
          (a, b) =>
            new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime()
        )[0]
      : null;

  const showDeepLinkBanner =
    deepLinkTab &&
    activeStep === "avaliacao" &&
    progress.chatMessageCount === 0 &&
    (isAssessmentTabAlias(tabParam) || showAssessment);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href={backHref}>
              <Button variant="ghost" size="icon-sm">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <h1 className="text-3xl font-bold tracking-tight gradient-text">
              {process.process_name || "Sem nome"}
            </h1>
            <ProcessMetadataEditor
              process={process}
              onUpdated={(updated) =>
                setProcess((prev) =>
                  prev ? { ...prev, ...updated } : prev
                )
              }
            />
            {pa && confidence && (
              <Badge variant="outline" className={confidence.className}>
                PA {pa.toFixed(1)} ({confidence.label})
              </Badge>
            )}
            {process.process_stage && (
              <Badge variant="secondary" className="text-xs">
                {PROCESS_STAGE_LABELS[process.process_stage as ProcessStage] ?? process.process_stage}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground ml-9">
            {[process.area_name, process.sub_area_name]
              .filter(Boolean)
              .join(" / ") || "Área não definida"}
            {process.interviewee_name && ` — ${process.interviewee_name}`}
          </p>
          {lastStageEntry && (
            <p className="text-xs text-muted-foreground ml-9 mt-0.5">
              {PROCESS_STAGE_LABELS[lastStageEntry.to_stage]} ·{" "}
              {formatPtDateTime(lastStageEntry.changed_at)}
            </p>
          )}
        </div>

        {/* CTA Avaliar para automação — visível apenas quando process_stage >= 'mapped' */}
        {(() => {
          const stage = (process.process_stage ?? "created") as ProcessStage;
          const stageIdx = PROCESS_STAGE_ORDER.indexOf(stage);
          const mappedIdx = PROCESS_STAGE_ORDER.indexOf("mapped");
          const canAssess = stageIdx >= mappedIdx;
          if (!canAssess) return null;
          return (
            <Button
              variant="default"
              className="bg-orange-500 hover:bg-orange-600 text-white shrink-0"
              disabled={prefillLoading}
              aria-busy={prefillLoading}
              onClick={() => {
                if (prefillDone) {
                  setConfirmReprefill(true);
                } else {
                  void runPrefill();
                }
              }}
            >
              {prefillLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <FlameKindling className="h-4 w-4 mr-2" />
              )}
              {prefillLoading
                ? "Pré-preenchendo..."
                : prefillDone
                  ? "Atualizar pré-preenchimento"
                  : "Avaliar para automação"}
            </Button>
          );
        })()}
      </div>

      {/* Seções */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {steps.map((step) => {
          const done = isStepDone(step.id, process, progress);
          const current = activeStep === step.id;
          return (
            <button
              key={step.id}
              onClick={() => navigateToStep(step.id)}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                current
                  ? "border-foursys-primary/40 bg-foursys-primary/10 text-foursys-text shadow-glow-primary"
                  : done
                    ? "border-foursys-success/30 bg-foursys-success/10 text-foursys-success hover:bg-foursys-success/15"
                    : "border-white/10 text-foursys-text-muted hover:bg-white/5"
              }`}
            >
              <span
                className={`flex items-center justify-center h-6 w-6 rounded-full text-xs font-bold shrink-0 ${
                  current
                    ? "bg-foursys-primary text-white"
                    : done
                      ? "bg-foursys-success text-white"
                      : "bg-white/5 text-foursys-text-muted"
                }`}
              >
                {done && !current ? "✓" : step.icon}
              </span>
              <div className="text-left flex items-center gap-1.5">
                {step.inProgress && (
                  <span
                    className="h-2 w-2 rounded-full bg-orange-500 shrink-0"
                    aria-hidden
                  />
                )}
                <div>
                  <p className="leading-tight">{step.label}</p>
                  {step.sublabel && (
                    <p className="text-[10px] font-normal opacity-70 leading-tight">
                      {step.sublabel}
                    </p>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {showDeepLinkBanner && (
        <div className="rounded-lg border border-foursys-info/30 bg-foursys-info/10 p-4">
          <p className="text-sm text-foursys-info">
            Avaliação ainda não iniciada — use o CTA ou preencha aqui
          </p>
        </div>
      )}

      {/* Step content */}
      {activeStep === "docs" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-white/10 p-4 bg-foursys-surface/40">
            <p className="text-sm text-foursys-text">
              Veja os documentos já enviados, baixe os originais e acompanhe o
              que a IA já extraiu.
            </p>
            <p className="text-xs text-foursys-text-muted mt-1">
              Se não possui documentos, pule direto para a Avaliação para descrever o processo.
            </p>
          </div>

          <InterviewCompletenessCard
            responses={processResponses}
            onGoToQuickScan={() => navigateToStep("avaliacao")}
          />

          <DocumentCompletenessCard responses={processResponses} />

          <DocumentLibrary
            processId={id}
            onLibraryChange={setLibraryDocuments}
            onReanalyzeComplete={() => loadData()}
          />

          <GenerateFlowchartFromDocsButton
            processId={id}
            documents={libraryDocuments}
          />

          <DocumentUploader
            processId={id}
            existingDocuments={libraryDocuments}
            onAnalysisComplete={() => loadData()}
            onAnswersPersisted={() => loadData()}
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            {progress.responseCount > 0 && (
              <Button onClick={() => navigateToStep("avaliacao")}>
                Avançar para Avaliação
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      )}

      <Dialog open={confirmReprefill} onOpenChange={setConfirmReprefill}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Reexecutar pré-preenchimento?</DialogTitle>
            <DialogDescription>
              Respostas existentes podem ser atualizadas.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmReprefill(false)}
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setConfirmReprefill(false);
                void runPrefill();
              }}
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {activeStep === "fluxo" && (
        <div className="space-y-6">
          <Tabs defaultValue="flowchart">
            <TabsList variant="line">
              <TabsTrigger value="flowchart">Fluxograma (AS-IS)</TabsTrigger>
              <TabsTrigger value="responses">Respostas</TabsTrigger>
            </TabsList>

            <TabsContent value="flowchart" className="mt-4">
              <ProcessFlowchart
                processId={process.id}
                onStageChanged={() => void loadData()}
              />
            </TabsContent>

            <TabsContent value="responses" className="mt-4">
              <ProcessResponses processId={process.id} />
            </TabsContent>
          </Tabs>
        </div>
      )}

      {activeStep === "avaliacao" && (
        <div className="space-y-4">
          {prefillToast && (
            <div className="rounded-lg border border-foursys-success/30 bg-foursys-success/10 p-4 flex items-center justify-between gap-3">
              <p className="text-sm text-foursys-success">{prefillToast}</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPrefillToast(null)}
              >
                Fechar
              </Button>
            </div>
          )}

          {prefillError && (
            <div className="rounded-lg border border-foursys-danger/30 bg-foursys-danger/10 p-4 flex items-center justify-between gap-3">
              <p className="text-sm text-foursys-danger">{prefillError}</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPrefillError(null)}
              >
                Fechar
              </Button>
            </div>
          )}

          {prefillAnswers?.some((a) => a.confidence === "medium") && (
            <AutomationPrefillPanel
              processId={id}
              answers={prefillAnswers}
              onClose={() => setPrefillAnswers(null)}
              onPersisted={() => loadData()}
            />
          )}

          {progress.responseCount > 0 && (
            <div className="rounded-lg border border-foursys-info/30 bg-foursys-info/10 p-4">
              <p className="text-sm text-foursys-info">
                A IA já tem <strong>{progress.responseCount} respostas</strong>{" "}
                dos documentos. A entrevista vai focar nas perguntas restantes.
              </p>
            </div>
          )}

          {pa != null && pa > 0 && (
            <div className="rounded-lg border border-foursys-primary/30 bg-foursys-primary/10 p-4">
              <p className="text-sm text-foursys-text">
                Potencial preliminar de <strong>PA {pa.toFixed(1)}</strong>.
                A entrevista pode refinar volumetria, exceções e impacto de negócio.
              </p>
            </div>
          )}

          <div className="rounded-lg border border-white/10 bg-foursys-surface/40 p-6 text-center space-y-3">
            <MessageSquare className="h-10 w-10 mx-auto text-foursys-info" />
            <div>
              <p className="font-medium text-foursys-text">Avaliação do processo</p>
              <p className="text-sm text-foursys-text-muted mt-1">
                Entrevista guiada para mapear o processo, gerar scores e refinar o fluxograma.
                {progress.responseCount > 0
                  ? " A IA já conhece o contexto dos documentos."
                  : " Descreva o processo em ~5–15 minutos."}
              </p>
            </div>
            {isStepDone("avaliacao", process, progress) ? (
              <div className="flex items-center justify-center gap-2">
                <Badge variant="success">Concluído</Badge>
                <Link href={`/chat/${id}`}>
                  <Button variant="outline" size="sm">
                    Revisar entrevista
                  </Button>
                </Link>
              </div>
            ) : (
              <Link href={`/chat/${id}`}>
                <Button size="lg" variant="accent">
                  <Zap className="h-4 w-4 mr-2" />
                  Iniciar avaliação
                </Button>
              </Link>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => navigateToStep("fluxo")}>
              Ver fluxo
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
            {hasScores(process) && (
              <Button onClick={() => navigateToStep("potencial")}>
                Ver potencial
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      )}

      {activeStep === "potencial" && (
        <div className="space-y-6">
          {pa != null && pa > 0 && (
            <div className="relative rounded-lg border border-foursys-accent/30 bg-foursys-surface/60 p-5 flex items-center justify-between glow-border overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute -top-12 -right-12 h-36 w-36 rounded-full blur-3xl opacity-20 bg-foursys-accent"
              />
              <div className="relative flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-foursys-accent/15 border border-foursys-accent/40 flex items-center justify-center">
                  <span className="text-2xl font-black text-foursys-accent tabular-nums">
                    {pa.toFixed(1)}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-foursys-text">
                    Potencial de Automação
                  </p>
                  <p className="text-sm text-foursys-text-muted">
                    {pa >= 4.0
                      ? "Muito alto — forte candidato para automação"
                      : pa >= 3.0
                        ? "Alto — bom candidato para automação"
                        : pa >= 2.0
                          ? "Médio — automação parcial recomendada"
                          : "Baixo — revisar viabilidade"}
                  </p>
                </div>
              </div>
              {confidence && (
                <Badge variant="outline" className={`relative ${confidence.className}`}>
                  {confidence.label}
                </Badge>
              )}
            </div>
          )}

          {(pa == null || pa <= 0) && (
            <div className="rounded-lg border border-dashed border-white/10 p-8 text-center text-sm text-foursys-text-muted">
              Score ainda não calculado. Complete a avaliação para gerar os resultados.
            </div>
          )}

          <div className="space-y-4">
            {process.scores ? (
              <ProcessSummary scores={process.scores} />
            ) : (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                Score ainda não calculado.
              </div>
            )}
            <ProcessROIConfig
              process={process}
              scores={process.scores}
              onRecalculated={(updated) =>
                setProcess((prev) =>
                  prev
                    ? { ...prev, scores: normalizeProcessScore(updated) }
                    : prev
                )
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
