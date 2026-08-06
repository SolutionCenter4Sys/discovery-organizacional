"use client";

import { Question } from "@/lib/questions";
import { calculateFTE } from "@/lib/scoring-engine";

type AnswerMap = Record<number, { answer: string; score: number | null }>;

interface StepVolumeCardProps {
  questions: Question[];
  answers: AnswerMap;
  onAnswer: (questionNumber: number, value: string) => void;
}

const PERIODICITY_OPTIONS = [
  "Diário",
  "Semanal",
  "Mensal",
  "Trimestral",
  "Semestral",
  "Anual",
];

export function StepVolumeCard({
  questions,
  answers,
  onAnswer,
}: StepVolumeCardProps) {
  const q18 = questions.find((q) => q.number === 18);
  const q30 = questions.find((q) => q.number === 30);
  const q31 = questions.find((q) => q.number === 31);
  const q33 = questions.find((q) => q.number === 33);

  const numCollaborators = Number(answers[18]?.answer) || 0;
  const periodicity = answers[30]?.answer || "Semanal";
  const frequencyCount = Number(answers[31]?.answer) || 0;
  const executionTimeMinutes = Number(answers[33]?.answer) || 0;

  const fte =
    numCollaborators && frequencyCount && executionTimeMinutes
      ? calculateFTE({
          numCollaborators,
          periodicity,
          frequencyCount,
          executionTimeMinutes,
        })
      : null;

  function fieldClass(filled: boolean) {
    return `w-full rounded-xl border bg-[#1F2547] px-4 py-3 text-sm text-foursys-text placeholder:text-foursys-text-dim focus:outline-none focus:border-foursys-accent/50 transition-colors ${
      filled ? "border-white/20" : "border-white/10"
    }`;
  }

  return (
    <div className="space-y-6">
      {q18 && (
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foursys-text block">
            {q18.label}
          </label>
          <p className="text-xs text-foursys-text-muted">{q18.description}</p>
          <input
            type="number"
            min={1}
            value={answers[18]?.answer ?? ""}
            onChange={(e) => onAnswer(18, e.target.value)}
            placeholder="Ex: 2"
            className={fieldClass(!!answers[18]?.answer)}
          />
        </div>
      )}

      {q30 && (
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foursys-text block">
            {q30.label}
          </label>
          <p className="text-xs text-foursys-text-muted">{q30.description}</p>
          <select
            value={answers[30]?.answer ?? ""}
            onChange={(e) => onAnswer(30, e.target.value)}
            className={`${fieldClass(!!answers[30]?.answer)} cursor-pointer`}
            style={{ colorScheme: "dark" }}
          >
            <option value="" disabled style={{ background: "#1F2547", color: "#c8cfe8" }}>
              Selecione…
            </option>
            {PERIODICITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt} style={{ background: "#1F2547", color: "#e8ecf8" }}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        {q31 && (
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foursys-text block">
              {q31.label}
            </label>
            <input
              type="number"
              min={1}
              value={answers[31]?.answer ?? ""}
              onChange={(e) => onAnswer(31, e.target.value)}
              placeholder="Ex: 2"
              className={fieldClass(!!answers[31]?.answer)}
            />
            <p className="text-[10px] text-foursys-text-dim leading-tight">
              Vezes por {periodicity.toLowerCase()}
            </p>
          </div>
        )}
        {q33 && (
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foursys-text block">
              {q33.label}
            </label>
            <input
              type="number"
              min={1}
              value={answers[33]?.answer ?? ""}
              onChange={(e) => onAnswer(33, e.target.value)}
              placeholder="Ex: 10"
              className={fieldClass(!!answers[33]?.answer)}
            />
            <p className="text-[10px] text-foursys-text-dim leading-tight">
              Minutos por execução
            </p>
          </div>
        )}
      </div>

      <div
        className={`rounded-xl border p-4 transition-all duration-300 ${
          fte
            ? "border-foursys-accent/30 bg-foursys-accent/5"
            : "border-white/5 bg-white/5"
        }`}
      >
        <p className="text-xs text-foursys-text-muted mb-3 font-medium">
          Impacto estimado
        </p>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-lg font-bold text-foursys-text tabular-nums">
              {fte ? fte.ftePerPeriod.toFixed(4) : "—"}
            </p>
            <p className="text-[10px] text-foursys-text-dim mt-0.5">
              FTE por {periodicity.toLowerCase()}
            </p>
          </div>
          <div>
            <p className="text-lg font-bold text-foursys-text tabular-nums">
              {fte ? fte.hoursPerWeek.toFixed(1) : "—"}
            </p>
            <p className="text-[10px] text-foursys-text-dim mt-0.5">Horas por semana</p>
          </div>
          <div>
            <p
              className={`text-lg font-bold tabular-nums ${
                fte ? "text-foursys-accent" : "text-foursys-text"
              }`}
            >
              {fte ? fte.hoursPerYear.toFixed(0) : "—"}
            </p>
            <p className="text-[10px] text-foursys-text-dim mt-0.5">Horas por ano</p>
          </div>
        </div>
      </div>
    </div>
  );
}
