"use client";

import { useMemo, useState } from "react";
import type { PrefillAnswer } from "@/lib/agents/automation-prefill";
import { QUESTIONS, type Question } from "@/lib/questions";
import { upsertResponse } from "@/lib/supabase-queries";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardAction,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";

interface AutomationPrefillPanelProps {
  processId: string;
  answers: PrefillAnswer[];
  onClose: () => void;
  onPersisted?: () => void;
}

function resolveQuestion(item: PrefillAnswer): Question | undefined {
  return QUESTIONS.find(
    (q) => q.number === item.questionNumber || q.key === item.questionKey
  );
}

function formatSuggestedAnswer(
  item: PrefillAnswer,
  question: Question | undefined
): string {
  if (question?.scaleOptions?.length && item.score != null) {
    const opt = question.scaleOptions.find((o) => o.value === item.score);
    if (opt?.label.trim()) {
      return `${item.score} — ${opt.label}`;
    }
  }
  return item.answer;
}

export function AutomationPrefillPanel({
  processId,
  answers,
  onClose,
  onPersisted,
}: AutomationPrefillPanelProps) {
  const initialMedium = useMemo(
    () => answers.filter((a) => a.confidence === "medium"),
    [answers]
  );
  const lowAnswers = useMemo(
    () => answers.filter((a) => a.confidence === "low"),
    [answers]
  );

  const [mediumItems, setMediumItems] = useState(initialMedium);
  const [editingKey, setEditingKey] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);
  const [batchSaving, setBatchSaving] = useState(false);

  async function persistAnswer(item: PrefillAnswer, answer: string) {
    await upsertResponse({
      process_id: processId,
      question_number: item.questionNumber,
      category: null,
      question_key: item.questionKey,
      answer,
      score: item.score,
      ai_suggested_score: item.score,
      observations: "[AI-prefill aceito]",
    });
  }

  function startEdit(item: PrefillAnswer) {
    setEditingKey(item.questionNumber);
    setEditText(item.answer);
  }

  function cancelEdit() {
    setEditingKey(null);
    setEditText("");
  }

  async function saveEdit(item: PrefillAnswer) {
    setSaving(true);
    try {
      await persistAnswer(item, editText.trim() || item.answer);
      setMediumItems((prev) =>
        prev.filter((m) => m.questionNumber !== item.questionNumber)
      );
      cancelEdit();
      onPersisted?.();
    } finally {
      setSaving(false);
    }
  }

  function ignoreItem(questionNumber: number) {
    setMediumItems((prev) =>
      prev.filter((m) => m.questionNumber !== questionNumber)
    );
    if (editingKey === questionNumber) cancelEdit();
  }

  async function acceptAll() {
    setBatchSaving(true);
    try {
      for (const item of mediumItems) {
        await persistAnswer(item, item.answer);
      }
      setMediumItems([]);
      setConfirmAllOpen(false);
      onPersisted?.();
    } finally {
      setBatchSaving(false);
    }
  }

  return (
    <>
      <Card className="border-foursys-warning/30 bg-foursys-warning/5">
        <CardHeader>
          <CardTitle>Sugestões da IA — confirme antes de salvar</CardTitle>
          <CardAction className="flex gap-2">
            {mediumItems.length > 0 && (
              <Button
                size="sm"
                variant="default"
                onClick={() => setConfirmAllOpen(true)}
                disabled={saving || batchSaving}
              >
                Aceitar todas
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={onClose}>
              Dispensar painel
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="space-y-4">
          {mediumItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma sugestão pendente de confirmação.
            </p>
          ) : (
            <ul className="space-y-3">
              {mediumItems.map((item) => {
                const question = resolveQuestion(item);
                const promptText =
                  question?.description || question?.label || item.questionKey;
                const suggestedAnswer = formatSuggestedAnswer(item, question);

                return (
                <li
                  key={item.questionNumber}
                  className="rounded-lg border border-white/10 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug">
                        Q{item.questionNumber}. {promptText}
                      </p>
                      {question?.label &&
                        question.description &&
                        question.label !== question.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {question.label}
                          </p>
                        )}
                      {editingKey === item.questionNumber ? (
                        <div className="mt-2 space-y-2">
                          <Textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            rows={3}
                            className="text-sm"
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => saveEdit(item)}
                              disabled={saving}
                            >
                              {saving ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : null}
                              Salvar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={cancelEdit}
                              disabled={saving}
                            >
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm mt-2">
                            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              Sugestão:{" "}
                            </span>
                            {suggestedAnswer}
                          </p>
                          {item.rationale && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {item.rationale}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                    {editingKey !== item.questionNumber && (
                      <div className="flex gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => startEdit(item)}
                        >
                          Aceitar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => ignoreItem(item.questionNumber)}
                        >
                          Ignorar
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              );
              })}
            </ul>
          )}

          {lowAnswers.length > 0 && (
            <details className="rounded-lg border border-white/10">
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-muted-foreground">
                Sugestões de baixa confiança ({lowAnswers.length})
              </summary>
              <ul className="px-3 pb-3 space-y-2">
                {lowAnswers.map((item) => {
                  const question = resolveQuestion(item);
                  const promptText =
                    question?.description || question?.label || item.questionKey;
                  const suggestedAnswer = formatSuggestedAnswer(item, question);

                  return (
                  <li
                    key={item.questionNumber}
                    className="text-sm border-t border-white/5 pt-2 first:border-t-0 first:pt-0"
                  >
                    <p className="font-medium leading-snug">
                      Q{item.questionNumber}. {promptText}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      <span className="text-xs uppercase tracking-wide">
                        Sugestão:{" "}
                      </span>
                      {suggestedAnswer}
                    </p>
                    {item.rationale && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {item.rationale}
                      </p>
                    )}
                  </li>
                );
                })}
              </ul>
            </details>
          )}
        </CardContent>
      </Card>

      <Dialog open={confirmAllOpen} onOpenChange={setConfirmAllOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>
              Confirmar {mediumItems.length} sugestões?
            </DialogTitle>
            <DialogDescription>
              As respostas serão salvas com o texto sugerido pela IA. Você pode
              editar individualmente antes de usar este atalho.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmAllOpen(false)}
              disabled={batchSaving}
            >
              Cancelar
            </Button>
            <Button onClick={acceptAll} disabled={batchSaving}>
              {batchSaving ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
