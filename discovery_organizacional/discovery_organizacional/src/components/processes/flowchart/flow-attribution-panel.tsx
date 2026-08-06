"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";
import { SourceBadge } from "@/components/ui/source-badge";
import { toast } from "sonner";
import {
  countAiGenerated,
  listPendingAiGenerated,
  markAllAiGeneratedReviewed,
  markEdgeReviewed,
  markNodeReviewed,
  type PendingAiItem,
} from "@/lib/flowchart/mark-ai-reviewed";
import type { ReactFlowJson, SourceAttribution } from "@/types";

interface Props {
  currentJson: ReactFlowJson | null;
  onApplyWorkingTree: (json: ReactFlowJson, meta?: { reviewedCount: number }) => void;
}

interface Counts {
  ai_generated: number;
  ai_reviewed: number;
  human: number;
  total: number;
}

function countAttributions(json: ReactFlowJson | null): Counts {
  if (!json) return { ai_generated: 0, ai_reviewed: 0, human: 0, total: 0 };
  let ai_generated = 0;
  let ai_reviewed = 0;
  let human = 0;
  const all: SourceAttribution[] = [];
  for (const n of json.nodes) all.push(n.data.source);
  for (const e of json.edges) all.push(e.data.source);
  for (const s of all) {
    if (s === "ai-generated") ai_generated += 1;
    else if (s === "ai-reviewed") ai_reviewed += 1;
    else human += 1;
  }
  return { ai_generated, ai_reviewed, human, total: all.length };
}

/**
 * Painel compacto que mostra a distribuição de autoria do fluxograma
 * atual (Feature 02.07) e oferece "Marcar todos como revisados" em massa.
 */
export function FlowAttributionPanel({
  currentJson,
  onApplyWorkingTree,
}: Props) {
  const counts = useMemo(() => countAttributions(currentJson), [currentJson]);
  const pending = useMemo(
    () => (currentJson ? listPendingAiGenerated(currentJson) : []),
    [currentJson]
  );
  const [showPending, setShowPending] = useState(false);

  if (counts.total === 0) return null;

  const reviewedPct = counts.total
    ? Math.round(((counts.ai_reviewed + counts.human) / counts.total) * 100)
    : 0;

  function applyPatch(next: ReactFlowJson, reviewedCount: number) {
    onApplyWorkingTree(next, { reviewedCount });
  }

  function markAllReviewed() {
    if (!currentJson) return;
    const before = countAiGenerated(currentJson);
    const next = markAllAiGeneratedReviewed(currentJson);
    applyPatch(next, before);
    toast.success(
      before === 1
        ? "1 elemento marcado como revisado"
        : `${before} elementos marcados como revisados`
    );
  }

  function reviewItem(item: PendingAiItem) {
    if (!currentJson) return;
    const next =
      item.kind === "node"
        ? markNodeReviewed(currentJson, item.id)
        : markEdgeReviewed(currentJson, item.id);
    applyPatch(next, 1);
    toast.success("Marcado como revisado");
  }

  return (
    <Card className="p-3">
      <CardContent className="p-0 space-y-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-medium text-foursys-text-muted">Autoria</span>
            <div className="flex items-center gap-1.5">
              <SourceBadge source="ai-generated" size="xs" />
              <span className="text-foursys-text">{counts.ai_generated}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <SourceBadge source="ai-reviewed" size="xs" />
              <span className="text-foursys-text">{counts.ai_reviewed}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <SourceBadge source="human" size="xs" showLabel />
              <span className="text-foursys-text">{counts.human}</span>
            </div>
            <span className="text-foursys-text-muted">· {reviewedPct}% revisado</span>
          </div>
          {counts.ai_generated > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs h-7"
              onClick={markAllReviewed}
            >
              <CheckCircle2 className="h-3 w-3 mr-1" />
              Marcar tudo como revisado
            </Button>
          )}
        </div>
        {counts.ai_generated > 0 && (
          <button
            type="button"
            className="flex items-center gap-1 text-[10px] text-foursys-accent hover:underline"
            onClick={() => setShowPending((v) => !v)}
          >
            {showPending ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
            Ver pendentes ({counts.ai_generated})
          </button>
        )}
        {showPending && pending.length > 0 && (
          <ul className="space-y-1 max-h-40 overflow-y-auto border border-white/5 rounded-md p-2">
            {pending.map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                className="flex items-center justify-between gap-2 text-[10px]"
              >
                <span className="text-foursys-text-muted truncate flex-1">
                  {item.kind === "edge" ? "↳ " : ""}
                  {item.label}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 text-[10px] px-2 shrink-0"
                  onClick={() => reviewItem(item)}
                >
                  Revisar
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full bg-foursys-success transition-all"
            style={{ width: `${reviewedPct}%` }}
          />
        </div>
        <p className="text-[10px] text-foursys-text-muted">
          Editar um campo IA promove para humano automaticamente. Use o botão acima
          quando quiser apenas validar sem alterar. Publicar grava no histórico.
        </p>
      </CardContent>
    </Card>
  );
}
