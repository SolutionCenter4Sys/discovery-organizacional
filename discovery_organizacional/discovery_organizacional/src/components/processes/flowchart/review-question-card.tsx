"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, X, Sparkles } from "lucide-react";
import type {
  ReviewAnswer,
  ReviewQuestion,
  ReviewQuestionCategory,
} from "@/types";

interface Props {
  question: ReviewQuestion;
  value: ReviewAnswer | null;
  onChange: (next: ReviewAnswer) => void;
}

const CATEGORY_LABEL: Record<ReviewQuestionCategory, string> = {
  exception: "Exceção",
  edge_case: "Edge case",
  business_rule: "Regra de negócio",
  system_integration: "Integração",
  sla: "SLA",
  actor_handoff: "Handoff",
};

const CATEGORY_VARIANT: Record<
  ReviewQuestionCategory,
  "warning" | "info" | "secondary" | "outline" | "accent" | "default"
> = {
  exception: "warning",
  edge_case: "warning",
  business_rule: "info",
  system_integration: "accent",
  sla: "default",
  actor_handoff: "secondary",
};

/**
 * Renderiza UMA pergunta de revisão.
 *
 * Regras fixas (não alterar sem atualizar `.cursor/rules/flowchart-asis.mdc`):
 *  1. Opções sugeridas (radio) com `implications` opcional
 *  2. Botão "Não responder" SEMPRE presente
 *  3. Campo "Resposta customizada" SEMPRE presente (texto livre)
 *  4. Custom sobrepõe a opção selecionada (XOR via UI)
 */
export function ReviewQuestionCard({ question, value, onChange }: Props) {
  const [customMode, setCustomMode] = useState(
    Boolean(value?.customAnswer && !value.skipped)
  );
  const [customText, setCustomText] = useState(value?.customAnswer ?? "");

  function selectOption(optionId: string) {
    setCustomMode(false);
    onChange({
      questionId: question.id,
      optionId,
      customAnswer: undefined,
      skipped: false,
    });
  }

  function skip() {
    setCustomMode(false);
    setCustomText("");
    onChange({
      questionId: question.id,
      optionId: undefined,
      customAnswer: undefined,
      skipped: true,
    });
  }

  function setCustom(text: string) {
    setCustomText(text);
    onChange({
      questionId: question.id,
      optionId: undefined,
      customAnswer: text,
      skipped: false,
    });
  }

  const selectedOptionId = !value?.skipped && !value?.customAnswer
    ? value?.optionId
    : undefined;

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <Badge
                variant={CATEGORY_VARIANT[question.category]}
                className="text-[10px]"
              >
                {CATEGORY_LABEL[question.category]}
              </Badge>
              {value?.skipped && (
                <Badge variant="secondary" className="text-[10px]">
                  não respondida
                </Badge>
              )}
              {customMode && (
                <Badge variant="info" className="text-[10px]">
                  resposta customizada
                </Badge>
              )}
            </div>
            <p className="text-sm font-medium text-foursys-text">
              {question.prompt}
            </p>
            {question.rationale && (
              <p className="text-xs text-foursys-text-muted">
                {question.rationale}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          {question.options.map((opt) => {
            const selected = selectedOptionId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectOption(opt.id)}
                className={`w-full text-left rounded-md border px-3 py-2 transition-colors ${
                  selected
                    ? "border-foursys-primary/60 bg-foursys-primary/10"
                    : "border-white/10 bg-white/0 hover:bg-white/5"
                }`}
              >
                <div className="flex items-start gap-2">
                  <div
                    className={`h-4 w-4 rounded-full border-2 shrink-0 mt-0.5 flex items-center justify-center ${
                      selected
                        ? "border-foursys-primary bg-foursys-primary"
                        : "border-white/20"
                    }`}
                  >
                    {selected && <Check className="h-2.5 w-2.5 text-white" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foursys-text">{opt.label}</p>
                    {opt.implications && (
                      <p className="text-xs text-foursys-text-muted mt-0.5">
                        {opt.implications}
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button
            variant="ghost"
            size="xs"
            onClick={skip}
            className={value?.skipped ? "text-foursys-text" : ""}
          >
            <X className="h-3 w-3 mr-1" />
            Não responder
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => {
              if (customMode) {
                setCustomMode(false);
                setCustomText("");
                onChange({
                  questionId: question.id,
                  optionId: undefined,
                  customAnswer: undefined,
                  skipped: false,
                });
              } else {
                setCustomMode(true);
              }
            }}
          >
            <Sparkles className="h-3 w-3 mr-1" />
            {customMode ? "Cancelar customizada" : "Resposta customizada"}
          </Button>
        </div>

        {customMode && (
          <textarea
            value={customText}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Escreva sua resposta customizada…"
            className="w-full min-h-20 rounded-md border border-white/10 bg-foursys-surface/40 px-3 py-2 text-sm outline-none focus-visible:border-foursys-primary"
          />
        )}
      </CardContent>
    </Card>
  );
}
