"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getResponses } from "@/lib/supabase-queries";
import { QUESTIONS } from "@/lib/questions";
import { CATEGORY_LABELS } from "@/lib/scoring-engine";
import { Loader2 } from "lucide-react";
import type { QuestionResponse, ScoreCategory } from "@/types";
import { ResponseOriginBadge } from "@/components/processes/response-origin-badge";

interface ProcessResponsesProps {
  processId: string;
}

export function ProcessResponses({ processId }: ProcessResponsesProps) {
  const [responses, setResponses] = useState<QuestionResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getResponses(processId)
      .then(setResponses)
      .finally(() => setLoading(false));
  }, [processId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (responses.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          Nenhuma resposta registrada ainda.
        </CardContent>
      </Card>
    );
  }

  const grouped: Record<string, QuestionResponse[]> = {};
  for (const r of responses) {
    const cat = r.category || "identification";
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(r);
  }

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([category, items]) => (
        <Card key={category}>
          <CardHeader>
            <CardTitle className="text-base">
              {category === "identification"
                ? "Identificação"
                : CATEGORY_LABELS[category as ScoreCategory] || category}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {items
                .filter((r) => r.question_number !== 32)
                .map((r) => {
                const question = QUESTIONS.find(
                  (q) => q.number === r.question_number
                );
                return (
                  <div
                    key={r.id}
                    className="border-b last:border-0 pb-3 last:pb-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium">
                            Q{r.question_number}. {question?.label || r.question_key}
                          </p>
                          <ResponseOriginBadge
                            observations={r.observations ?? ""}
                          />
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {r.answer}
                        </p>
                        {r.observations && (
                          <p className="text-xs text-muted-foreground mt-1 italic">
                            Obs: {r.observations}
                          </p>
                        )}
                      </div>
                      {r.score != null && (
                        <Badge variant="outline" className="shrink-0">
                          {r.score}/5
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
