"use client";

import { Question } from "@/lib/questions";

type AnswerMap = Record<number, { answer: string; score: number | null }>;

interface StepSlidersCardProps {
  questions: Question[];
  answers: AnswerMap;
  onAnswer: (questionNumber: number, score: number, label: string) => void;
}

export function StepSlidersCard({
  questions,
  answers,
  onAnswer,
}: StepSlidersCardProps) {
  return (
    <div className="space-y-8">
      {questions.map((q) => {
        const selected = answers[q.number]?.score ?? null;
        const selectedOption = q.scaleOptions?.find(
          (o) => o.value === selected
        );

        return (
          <div key={q.number} className="space-y-3">
            <div>
              <p className="text-sm font-semibold text-foursys-text">
                {q.label}
              </p>
              {q.description && (
                <p className="text-xs text-foursys-text-muted mt-1 leading-relaxed">
                  {q.description}
                </p>
              )}
            </div>

            {/* Scale labels — extremes */}
            {q.scaleOptions && (
              <div className="flex justify-between text-[10px] text-foursys-text-dim px-0.5">
                <span className="max-w-[38%] leading-tight">
                  {q.scaleOptions.find((o) => o.label)?.label}
                </span>
                <span className="max-w-[38%] text-right leading-tight">
                  {[...q.scaleOptions].reverse().find((o) => o.label)?.label}
                </span>
              </div>
            )}

            {/* 1–5 buttons */}
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((val) => {
                const isSelected = selected === val;
                const option = q.scaleOptions?.find((o) => o.value === val);
                return (
                  <button
                    key={val}
                    onClick={() =>
                      onAnswer(q.number, val, option?.label || String(val))
                    }
                    title={option?.label || String(val)}
                    className={`flex-1 h-11 rounded-xl border text-sm font-bold transition-all duration-150 ${
                      isSelected
                        ? "bg-foursys-accent text-white border-foursys-accent shadow-glow-orange-sm scale-105"
                        : "bg-transparent border-white/10 text-foursys-text-muted hover:border-foursys-accent/50 hover:text-foursys-text hover:bg-white/5"
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>

            {/* Selected label */}
            <div className="min-h-[1.25rem]">
              {selectedOption?.label ? (
                <p className="text-xs text-foursys-accent font-medium">
                  {selectedOption.label}
                </p>
              ) : selected ? (
                <p className="text-xs text-foursys-text-dim">
                  Nota {selected} selecionada
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
