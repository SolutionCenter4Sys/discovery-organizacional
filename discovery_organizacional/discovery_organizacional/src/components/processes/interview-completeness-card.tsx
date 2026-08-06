"use client";

import { calculateInterviewCompleteness } from "@/lib/completeness";
import type { QuestionResponse } from "@/types";
import { Button } from "@/components/ui/button";
import { ChevronRight, MessageCircle } from "lucide-react";

interface InterviewCompletenessCardProps {
  responses: QuestionResponse[];
  onGoToQuickScan?: () => void;
}

function getInterviewBarColor(pct: number): string {
  if (pct === 0) return "bg-foursys-danger";
  if (pct < 50) return "bg-foursys-warning";
  if (pct < 100) return "bg-foursys-info";
  return "bg-foursys-success";
}

export function InterviewCompletenessCard({
  responses,
  onGoToQuickScan,
}: InterviewCompletenessCardProps) {
  const { total, answered, pending } = calculateInterviewCompleteness(responses);
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
  const complete = pending === 0;

  return (
    <div
      className={
        complete
          ? "rounded-lg border border-foursys-success/30 bg-foursys-success/10 p-4"
          : "rounded-lg border border-foursys-info/30 bg-foursys-info/10 p-4"
      }
    >
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
        Entrevista inicial (Q1–Q10)
      </p>
      <p
        className={`text-sm font-medium ${
          complete ? "text-foursys-success" : "text-foursys-info"
        }`}
      >
        {answered}/{total} perguntas da entrevista respondidas
      </p>
      {pending > 0 && (
        <p className="text-xs text-foursys-text-muted mt-1">
          {pending} ainda dependem do Quick Scan
        </p>
      )}
      <div className="mt-3 h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${getInterviewBarColor(pct)}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {pending > 0 && onGoToQuickScan && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3 border-foursys-info/40 text-foursys-info hover:bg-foursys-info/10"
          onClick={onGoToQuickScan}
        >
          <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
          Ir para Quick Scan
          <ChevronRight className="h-3.5 w-3.5 ml-1" />
        </Button>
      )}
    </div>
  );
}
