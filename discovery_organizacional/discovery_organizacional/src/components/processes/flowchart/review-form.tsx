"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Loader2, ChevronLeft } from "lucide-react";
import { approveFlowchart } from "@/lib/supabase-queries";
import { ReviewQuestionCard } from "./review-question-card";
import { AdditionalInfoInput } from "./additional-info-input";
import type {
  ProcessFlowchart,
  ReviewAnswer,
  ReviewAnswers,
} from "@/types";

interface Props {
  processId: string;
  state: ProcessFlowchart;
  onApproved: (next: ProcessFlowchart) => void;
  /** Atualmente usado apenas para refresh — não há "voltar" stateful no servidor. */
  onBackToInputs?: (
    payload: { skipApprove?: boolean; answers?: ReviewAnswers } | undefined
  ) => void;
}

export function ReviewForm({
  processId,
  state,
  onApproved,
  onBackToInputs,
}: Props) {
  const form = state.review_form;

  const [answersMap, setAnswersMap] = useState<Record<string, ReviewAnswer>>(
    () => {
      const initial: Record<string, ReviewAnswer> = {};
      if (state.review_answers) {
        for (const a of state.review_answers.answers) {
          initial[a.questionId] = a;
        }
      }
      return initial;
    }
  );
  const [additionalInfo, setAdditionalInfo] = useState(
    state.review_answers?.additionalInfo ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAnswered = useMemo(() => {
    if (!form) return 0;
    let n = 0;
    for (const q of form.questions) {
      const a = answersMap[q.id];
      if (a && (a.skipped || a.optionId || a.customAnswer)) n += 1;
    }
    return n;
  }, [answersMap, form]);

  if (!form) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-32 text-sm text-muted-foreground">
          Formulário de revisão indisponível.
        </CardContent>
      </Card>
    );
  }

  async function handleSubmit() {
    if (!form) return;
    setSubmitting(true);
    setError(null);
    try {
      const answers: ReviewAnswer[] = form.questions.map((q) =>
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
      onApproved(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  const progressPct = form.questions.length
    ? Math.round((totalAnswered / form.questions.length) * 100)
    : 0;

  return (
    <div className="space-y-4">
      <Card className="border-foursys-primary/30 bg-foursys-primary/5">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foursys-text">
                Revisão para um AS-IS robusto
              </p>
              <p className="text-xs text-foursys-text-muted mt-0.5">
                Responda quantas perguntas julgar necessário. Cada pergunta tem
                opções sugeridas, opção de não responder e campo customizado.
              </p>
            </div>
            <Badge variant="secondary" className="text-[10px]">
              Robustez estimada {(form.estimatedRobustness * 100).toFixed(0)}%
            </Badge>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full bg-foursys-primary transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[10px] text-foursys-text-muted mt-1">
            {totalAnswered} de {form.questions.length} perguntas processadas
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

      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onBackToInputs?.(undefined)}
          disabled={submitting}
        >
          <ChevronLeft className="h-3.5 w-3.5 mr-1" />
          Voltar
        </Button>
        <Button
          variant="accent"
          size="sm"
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
              Aprovar e gerar fluxograma
              <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
