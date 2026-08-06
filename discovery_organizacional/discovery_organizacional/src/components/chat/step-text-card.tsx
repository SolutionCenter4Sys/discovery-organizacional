"use client";

import { Question } from "@/lib/questions";

type AnswerMap = Record<number, { answer: string; score: number | null }>;

interface StepTextCardProps {
  questions: Question[];
  answers: AnswerMap;
  onAnswer: (questionNumber: number, text: string) => void;
}

export function StepTextCard({
  questions,
  answers,
  onAnswer,
}: StepTextCardProps) {
  return (
    <div className="space-y-8">
      {questions.map((q) => {
        const value = answers[q.number]?.answer ?? "";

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

            <textarea
              value={value}
              onChange={(e) => onAnswer(q.number, e.target.value)}
              placeholder={q.example ? `Ex: ${q.example}` : q.explanation}
              rows={5}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-foursys-text placeholder:text-foursys-text-dim focus:outline-none focus:border-foursys-accent/50 focus:bg-white/[0.07] resize-none transition-colors"
            />

            {q.explanation && (
              <p className="text-xs text-foursys-text-dim leading-relaxed">
                {q.explanation}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
