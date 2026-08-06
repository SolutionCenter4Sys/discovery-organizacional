"use client";

import { calculateOperationalDocumentCompleteness } from "@/lib/completeness";
import type { QuestionResponse } from "@/types";

interface DocumentCompletenessCardProps {
  responses: QuestionResponse[];
}

function getCompletenessBarColor(pct: number): string {
  if (pct === 0) return "bg-foursys-danger";
  if (pct < 40) return "bg-foursys-accent";
  if (pct < 80) return "bg-foursys-warning";
  return "bg-foursys-success";
}

export function DocumentCompletenessCard({
  responses,
}: DocumentCompletenessCardProps) {
  const {
    total,
    answeredTotal,
    answeredViaDocument,
    answeredOther,
    pending,
  } = calculateOperationalDocumentCompleteness(responses);

  const pct = total > 0 ? Math.round((answeredTotal / total) * 100) : 0;
  const isZero = answeredTotal === 0;

  return (
    <div
      className={
        isZero
          ? "rounded-lg border border-white/10 bg-foursys-surface/40 p-4"
          : "rounded-lg border border-foursys-success/30 bg-foursys-success/10 p-4"
      }
    >
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
        Perguntas operacionais (Q11–Q20)
      </p>
      <p
        className={`text-sm font-medium ${
          isZero ? "text-foursys-text" : "text-foursys-success"
        }`}
      >
        {answeredViaDocument}/10 perguntas operacionais respondidas via
        documentos
      </p>
      {pending > 0 && (
        <p className="text-xs text-foursys-text-muted mt-1">
          {pending} ainda dependem de entrevista ou outra fonte
        </p>
      )}
      <div className="mt-3 h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${getCompletenessBarColor(pct)}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {answeredViaDocument < answeredTotal && answeredTotal > 0 && (
        <p className="text-xs text-foursys-text-dim mt-2">
          {answeredViaDocument} via documento · {answeredOther} de outras fontes
        </p>
      )}
    </div>
  );
}
