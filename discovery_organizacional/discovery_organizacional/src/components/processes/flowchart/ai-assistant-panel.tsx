"use client";

import { useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  MessageSquare,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  approveFlowchart,
  ImportApiError,
  type ImportErrorDetail,
  type VisualImportPreview,
  generateFlowchartReview,
  uploadFlowchartDocument,
  validateFlowchartInput,
} from "@/lib/supabase-queries";
import { useImportProgressUi } from "@/hooks/use-import-progress-ui";
import { ImportProgressPanel } from "./import-progress-panel";
import { ReviewQuestionCard } from "./review-question-card";
import { AdditionalInfoInput } from "./additional-info-input";
import { InteractiveChat } from "./interactive-chat";
import type {
  ProcessFlowchart,
  ReactFlowJson,
  ReviewAnswer,
} from "@/types";

interface Props {
  processId: string;
  state: ProcessFlowchart;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (next: ProcessFlowchart) => void;
  /** Preview visual do upload-document (importação por arquivo). */
  onImportPreview?: (preview: VisualImportPreview) => void;
  /** Notifica o pai quando a IA aprova um novo fluxo (para preview dialog). */
  onAiApplied?: (
    previousJson: ReactFlowJson | null,
    next: ProcessFlowchart
  ) => void;
  onStageChanged?: () => void;
}

type Section = "analyze" | "review" | "chat";

/**
 * Painel "Assistente IA" — opcional, sempre acessível sem bloquear o editor.
 *
 * Contém o pipeline de agentes (validate → review → approve) e o chat
 * interativo. O usuário pode acionar qualquer etapa explicitamente; nenhuma
 * ação aqui interrompe a edição manual no canvas.
 */
export function AiAssistantPanel({
  processId,
  state,
  open,
  onOpenChange,
  onUpdated,
  onImportPreview,
  onAiApplied,
  onStageChanged,
}: Props) {
  const [section, setSection] = useState<Section>(() =>
    state.status === "reviewing" ? "review" : "analyze"
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md md:max-w-lg flex flex-col gap-0 p-0"
      >
        <SheetHeader className="border-b border-white/5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-foursys-primary" />
            <SheetTitle>Assistente IA</SheetTitle>
          </div>
          <SheetDescription>
            A IA é opcional e sempre sugere alterações. Você decide o que
            aplicar no canvas.
          </SheetDescription>
        </SheetHeader>

        <div className="border-b border-white/5 px-4 py-2 flex gap-2">
          <SectionTab
            active={section === "analyze"}
            onClick={() => setSection("analyze")}
            icon={<Info className="h-3.5 w-3.5" />}
            label="Analisar"
          />
          <SectionTab
            active={section === "review"}
            onClick={() => setSection("review")}
            icon={<Sparkles className="h-3.5 w-3.5" />}
            label="Gerar com IA"
          />
          <SectionTab
            active={section === "chat"}
            onClick={() => setSection("chat")}
            icon={<MessageSquare className="h-3.5 w-3.5" />}
            label="Chat"
          />
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {section === "analyze" && (
            <AnalyzeSection
              processId={processId}
              state={state}
              onUpdated={onUpdated}
              onContinue={() => setSection("review")}
              onImportPreview={onImportPreview}
            />
          )}

          {section === "review" && (
            <ReviewSection
              processId={processId}
              state={state}
              onUpdated={onUpdated}
              onAiApplied={onAiApplied}
              onStageChanged={onStageChanged}
            />
          )}

          {section === "chat" && (
            <ChatSection
              processId={processId}
              state={state}
              onUpdated={onUpdated}
              onStageChanged={onStageChanged}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SectionTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-foursys-primary/15 text-foursys-text border border-foursys-primary/40"
          : "text-foursys-text-muted hover:text-foursys-text hover:bg-white/5"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

// ─── Analisar inputs ────────────────────────────────────────────────────────

interface AnalyzeProps {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
  onContinue: () => void;
  onImportPreview?: (preview: VisualImportPreview) => void;
}

function AnalyzeSection({
  processId,
  state,
  onUpdated,
  onContinue,
  onImportPreview,
}: AnalyzeProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ImportErrorDetail[]>([]);
  const importProgress = useImportProgressUi({ includePersist: false });

  const canvasHasContent = (state.reactflow_json?.nodes.length ?? 0) > 0;
  const missing = state.coherence?.missingAspects ?? [];
  const critical = missing.filter((m) => m.severity === "critical");
  const recommended = missing.filter((m) => m.severity === "recommended");

  async function handleUpload(files: FileList) {
    setUploading(true);
    setError(null);
    setErrorDetails([]);
    importProgress.begin("upload");
    try {
      for (const file of Array.from(files)) {
        const result = await uploadFlowchartDocument(processId, file, {
          onProgress: importProgress.onProgress,
        });
        if ("preview" in result && result.preview === true) {
          importProgress.succeed();
          onImportPreview?.(result);
          continue;
        }
        importProgress.succeed();
        setUploadedFiles((prev) => [...prev, file.name]);
      }
      window.setTimeout(() => importProgress.reset(), 800);
    } catch (err) {
      if (err instanceof ImportApiError) {
        setError(err.message);
        setErrorDetails(err.details);
        importProgress.fail(err.message, err.details);
      } else {
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
        importProgress.fail(message);
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleAnalyze() {
    setAnalyzing(true);
    setError(null);
    try {
      const freeform = description.trim() ? [description.trim()] : [];
      const next = await validateFlowchartInput(processId, freeform);
      onUpdated(next);
      setDescription("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAnalyzing(false);
    }
  }

  const canAnalyze =
    !analyzing &&
    !uploading &&
    (description.trim().length > 0 || uploadedFiles.length > 0);

  return (
    <div className="space-y-3">
      <ImportProgressPanel
        state={importProgress.state}
        onDismiss={importProgress.reset}
      />

      {canvasHasContent && (
        <Card className="border-foursys-warning/30 bg-foursys-warning/5">
          <CardContent className="p-3 text-xs flex gap-2">
            <AlertCircle className="h-4 w-4 text-foursys-warning shrink-0 mt-0.5" />
            <p className="text-foursys-text-muted">
              Você já tem conteúdo no canvas. A análise IA criará uma nova
              versão; sua versão atual será preservada no histórico (Ver
              versões) e poderá ser restaurada.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4 space-y-3">
          <div>
            <p className="text-sm font-medium text-foursys-text mb-1">
              Descrição do processo
            </p>
            <p className="text-xs text-foursys-text-muted mb-2">
              Conte como o processo funciona, do início ao fim, mencionando
              atores, sistemas, gatilhos e exceções conhecidas.
            </p>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: O processo começa quando o cliente envia um e-mail solicitando…"
              className="min-h-28"
            />
          </div>

          <div className="border-t border-white/5 pt-3">
            <p className="text-sm font-medium text-foursys-text mb-1">
              Documentos (opcional)
            </p>
            <p className="text-xs text-foursys-text-muted mb-2">
              Fluxogramas, SOPs, manuais ou imagens (PDF/TXT/PNG/JPG).
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = e.target.files;
                if (files && files.length > 0) handleUpload(files);
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || analyzing}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  Enviando…
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5 mr-1" />
                  Selecionar arquivo(s)
                </>
              )}
            </Button>

            {uploadedFiles.length > 0 && (
              <div className="mt-2 space-y-1">
                {uploadedFiles.map((name, idx) => (
                  <div
                    key={`${name}-${idx}`}
                    className="flex items-center gap-2 text-xs text-foursys-success"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <FileText className="h-3.5 w-3.5" />
                    <span className="truncate">{name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs text-foursys-danger">{error}</p>}
          {errorDetails.length > 0 && (
            <ul className="list-disc pl-4 space-y-1">
              {errorDetails.map((d, idx) => (
                <li key={`${idx}-${d.nodeId ?? ""}`} className="text-xs text-foursys-danger">
                  {d.message}
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-end pt-1">
            <Button
              variant="accent"
              size="sm"
              onClick={handleAnalyze}
              disabled={!canAnalyze}
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  Analisando…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 mr-1" />
                  Analisar inputs
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {state.coherence && (
        <Card
          className={
            state.coherence.coherent
              ? "border-foursys-success/30 bg-foursys-success/5"
              : "border-foursys-warning/30 bg-foursys-warning/5"
          }
        >
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start gap-2">
              {state.coherence.coherent ? (
                <CheckCircle2 className="h-4 w-4 text-foursys-success shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 text-foursys-warning shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foursys-text">
                  {state.coherence.coherent
                    ? "Inputs suficientes para gerar fluxo"
                    : "Inputs incompletos — sugestões abaixo"}
                </p>
                {state.coherence.rationale && (
                  <p className="text-xs text-foursys-text-muted mt-0.5">
                    {state.coherence.rationale}
                  </p>
                )}
              </div>
            </div>

            {critical.length > 0 && (
              <div className="space-y-2 pt-1 border-t border-white/5">
                <p className="text-[10px] font-medium uppercase tracking-wider text-foursys-text-muted">
                  Críticos
                </p>
                {critical.map((m, idx) => (
                  <SuggestionRow
                    key={`crit-${idx}`}
                    aspect={m.aspect}
                    severity="critical"
                    questionToUser={m.questionToUser}
                  />
                ))}
              </div>
            )}

            {recommended.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-medium uppercase tracking-wider text-foursys-text-muted">
                  Recomendados
                </p>
                {recommended.map((m, idx) => (
                  <SuggestionRow
                    key={`rec-${idx}`}
                    aspect={m.aspect}
                    severity="recommended"
                    questionToUser={m.questionToUser}
                  />
                ))}
              </div>
            )}

            {state.coherence.coherent && (
              <Button
                variant="accent"
                size="sm"
                className="w-full"
                onClick={onContinue}
              >
                Gerar perguntas de revisão
                <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function SuggestionRow({
  aspect,
  severity,
  questionToUser,
}: {
  aspect: string;
  severity: "critical" | "recommended";
  questionToUser: string;
}) {
  return (
    <div
      className={`rounded-md border px-3 py-2 ${
        severity === "critical"
          ? "border-foursys-danger/30 bg-foursys-danger/5"
          : "border-white/10 bg-white/5"
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        {severity === "critical" && (
          <Badge variant="destructive" className="text-[10px]">
            crítico
          </Badge>
        )}
        <p className="text-xs font-medium text-foursys-text">{aspect}</p>
      </div>
      <p className="text-xs text-foursys-text-muted">{questionToUser}</p>
    </div>
  );
}

// ─── Gerar com IA (review form) ─────────────────────────────────────────────

interface ReviewProps {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
  onAiApplied?: (
    previousJson: ReactFlowJson | null,
    next: ProcessFlowchart
  ) => void;
  onStageChanged?: () => void;
}

function ReviewSection({
  processId,
  state,
  onUpdated,
  onAiApplied,
  onStageChanged,
}: ReviewProps) {
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answersMap, setAnswersMap] = useState<Record<string, ReviewAnswer>>(
    () => {
      const initial: Record<string, ReviewAnswer> = {};
      const formIds = new Set(state.review_form?.questions.map((q) => q.id) ?? []);
      if (state.review_answers && formIds.size > 0) {
        for (const a of state.review_answers.answers) {
          if (formIds.has(a.questionId)) initial[a.questionId] = a;
        }
      }
      return initial;
    }
  );
  const [additionalInfo, setAdditionalInfo] = useState(
    state.review_answers?.additionalInfo ?? ""
  );

  const form = state.review_form;
  const answerStats = useMemo(() => {
    if (!form) return { answered: 0, skipped: 0, pending: 0 };
    let answered = 0;
    let skipped = 0;
    let pending = 0;
    for (const q of form.questions) {
      const a = answersMap[q.id];
      if (a?.optionId || a?.customAnswer) answered += 1;
      else if (a?.skipped) skipped += 1;
      else pending += 1;
    }
    return { answered, skipped, pending };
  }, [answersMap, form]);

  async function handleGenerateQuestions() {
    setGenerating(true);
    setError(null);
    try {
      const next = await generateFlowchartReview(processId);
      onUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit() {
    if (!form) return;
    setSubmitting(true);
    setError(null);
    const previousJson = state.reactflow_json;
    try {
      const answers: ReviewAnswer[] = form.questions.map(
        (q) =>
          answersMap[q.id] ?? {
            questionId: q.id,
            optionId: undefined,
            customAnswer: undefined,
            skipped: true,
          }
      );
      const next = await approveFlowchart(processId, {
        answers,
        additionalInfo: additionalInfo.trim(),
      });
      if (onAiApplied) {
        onAiApplied(previousJson, next);
      } else {
        onUpdated(next);
      }
      onStageChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  // Caso especial: chat IA gerou perguntas via `needs_review` mas o status
  // permanece `approved` (não-bloqueante). Mostramos como sugestões
  // informativas em vez de formulário formal.
  if (state.status === "approved" && form) {
    return (
      <Card className="border-foursys-warning/30 bg-foursys-warning/5">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-foursys-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foursys-text">
                Sugestões de revisão da IA
              </p>
              <p className="text-xs text-foursys-text-muted mt-0.5">
                O chat IA detectou pontos a esclarecer. Considere editar o
                canvas ou responder via chat — você não é obrigado a usar
                este formulário.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {form.questions.slice(0, 5).map((q) => (
              <div
                key={q.id}
                className="rounded-md border border-white/10 bg-white/5 px-3 py-2"
              >
                <p className="text-xs font-medium text-foursys-text">
                  {q.prompt}
                </p>
                {q.rationale && (
                  <p className="text-xs text-foursys-text-muted mt-0.5">
                    {q.rationale}
                  </p>
                )}
              </div>
            ))}
            {form.questions.length > 5 && (
              <p className="text-xs text-foursys-text-muted italic">
                + {form.questions.length - 5} sugestão(ões) adicional(is)
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!state.coherence) {
    return (
      <Card>
        <CardContent className="p-4 space-y-2 text-sm text-foursys-text-muted">
          <p>
            Comece pela aba <strong className="text-foursys-text">Analisar</strong>{" "}
            para fornecer descrição/documentos. A IA precisa de inputs antes de
            sugerir um fluxograma.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!state.coherence.coherent) {
    return (
      <Card className="border-foursys-warning/30 bg-foursys-warning/5">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-foursys-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foursys-text">
                Análise indica inputs incompletos
              </p>
              <p className="text-xs text-foursys-text-muted mt-0.5">
                Preencha as lacunas críticas na aba{" "}
                <strong>Analisar</strong> antes de gerar perguntas.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!form) {
    return (
      <Card>
        <CardContent className="p-4 space-y-3">
          <p className="text-sm text-foursys-text">
            Inputs prontos. Gere perguntas de revisão personalizadas para o
            seu processo.
          </p>
          {error && <p className="text-xs text-foursys-danger">{error}</p>}
          <Button
            variant="accent"
            size="sm"
            className="w-full"
            onClick={handleGenerateQuestions}
            disabled={generating}
          >
            {generating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                Gerando perguntas…
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 mr-1" />
                Gerar perguntas
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const progressPct = form.questions.length
    ? Math.round((answerStats.answered / form.questions.length) * 100)
    : 0;

  return (
    <div className="space-y-3">
      <Card className="border-foursys-primary/30 bg-foursys-primary/5">
        <CardContent className="p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foursys-text">
                Perguntas de revisão
              </p>
              <p className="text-xs text-foursys-text-muted mt-0.5">
                Responda quantas julgar necessário. Cada pergunta tem opções,
                &quot;não responder&quot; e campo livre.
              </p>
            </div>
            <Badge variant="secondary" className="text-[10px]">
              {(form.estimatedRobustness * 100).toFixed(0)}%
            </Badge>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full bg-foursys-primary transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[10px] text-foursys-text-muted mt-1">
            {answerStats.answered} respondida(s) · {answerStats.skipped}{" "}
            ignorada(s) · {answerStats.pending} pendente(s)
          </p>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {form.questions.map((q) => (
          <ReviewQuestionCard
            key={q.id}
            question={q}
            value={answersMap[q.id] ?? null}
            onChange={(next) =>
              setAnswersMap((prev) => ({ ...prev, [q.id]: next }))
            }
          />
        ))}
      </div>

      <AdditionalInfoInput
        value={additionalInfo}
        onChange={setAdditionalInfo}
      />

      {error && <p className="text-xs text-foursys-danger">{error}</p>}

      <Button
        variant="accent"
        size="sm"
        className="w-full"
        onClick={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <>
            <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            Gerando fluxograma…
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5 mr-1" />
            Gerar fluxograma com IA
          </>
        )}
      </Button>
    </div>
  );
}

// ─── Chat ───────────────────────────────────────────────────────────────────

interface ChatProps {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
  onStageChanged?: () => void;
}

function ChatSection({
  processId,
  state,
  onUpdated,
  onStageChanged,
}: ChatProps) {
  if (state.status !== "approved" || !state.mermaid_definition) {
    return (
      <Card>
        <CardContent className="p-4 text-sm text-foursys-text-muted">
          O chat IA fica disponível após o fluxograma ser aprovado (mesmo que
          vazio). Gere um fluxo com IA ou edite manualmente para começar.
        </CardContent>
      </Card>
    );
  }

  return (
    <InteractiveChat
      processId={processId}
      state={state}
      onFlowchartUpdated={(next) => {
        onUpdated(next);
        onStageChanged?.();
      }}
    />
  );
}
