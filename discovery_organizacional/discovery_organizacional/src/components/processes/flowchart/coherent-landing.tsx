"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, ArrowRight, AlertCircle } from "lucide-react";
import {
  generateFlowchartReview,
  patchFlowchartFields,
  validateFlowchartInput,
} from "@/lib/supabase-queries";
import { SystemsBadgesEditable } from "./systems-badges";
import { EditableText } from "@/components/ui/editable-text";
import { EditableList } from "@/components/ui/editable-list";
import type { ProcessFlowchart } from "@/types";

interface Props {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
}

/**
 * Estado intermediário entre 'insufficient' e 'reviewing'.
 * Mostra um resumo do input consolidado pelo Agent 1 + lacunas opcionais
 * detectadas pelo Agent 2, e pede confirmação para gerar o formulário.
 */
export function CoherentLanding({ processId, state, onUpdated }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRevalidate, setShowRevalidate] = useState(false);
  const [extraText, setExtraText] = useState("");

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const next = await generateFlowchartReview(processId);
      onUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleRevalidate() {
    setLoading(true);
    setError(null);
    try {
      const next = await validateFlowchartInput(
        processId,
        extraText.trim() ? [extraText.trim()] : []
      );
      onUpdated(next);
      setExtraText("");
      setShowRevalidate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const input = state.consolidated_input;
  const recommended = (state.coherence?.missingAspects ?? []).filter(
    (m) => m.severity === "recommended"
  );

  return (
    <div className="space-y-4">
      <Card className="border-foursys-success/30 bg-foursys-success/5">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-foursys-success shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foursys-text">
                Informação coerente para AS-IS
              </p>
              <p className="text-xs text-foursys-text-muted mt-0.5">
                {state.coherence?.rationale ||
                  "O validador de coerência considera que há base suficiente para revisar o processo."}
                {typeof state.coherence?.confidence === "number" && (
                  <span className="ml-1">
                    (confiança {(state.coherence.confidence * 100).toFixed(0)}%)
                  </span>
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted mb-1.5">
              Descrição consolidada
            </p>
            <EditableText
              value={input.description}
              onSave={async (next) => {
                const updated = await patchFlowchartFields(processId, {
                  description: next,
                });
                onUpdated(updated);
              }}
              variant="textarea"
              placeholder="(vazia) — clique para preencher"
              className="text-sm leading-relaxed whitespace-pre-wrap"
              minInputWidth={420}
              alwaysShowEdit
            />
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted mb-1.5">
              Atores
            </p>
            <EditableList
              values={input.actors}
              onSave={async (next) => {
                const updated = await patchFlowchartFields(processId, {
                  actors: next,
                });
                onUpdated(updated);
              }}
              placeholder="Nenhum ator registrado."
              addLabel="Adicionar ator"
              badgeVariant="secondary"
            />
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted mb-1.5">
              Sistemas
            </p>
            <SystemsBadgesEditable
              processId={processId}
              systems={input.systems}
              onUpdated={onUpdated}
            />
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted mb-1.5">
              Gatilhos
            </p>
            <EditableList
              values={input.triggers ?? []}
              onSave={async (next) => {
                const updated = await patchFlowchartFields(processId, {
                  triggers: next,
                });
                onUpdated(updated);
              }}
              placeholder="Nenhum gatilho registrado."
              addLabel="Adicionar gatilho"
              badgeVariant="outline"
            />
          </div>
        </CardContent>
      </Card>

      {recommended.length > 0 && (
        <Card className="border-foursys-info/30 bg-foursys-info/5">
          <CardContent className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-foursys-info" />
              <p className="text-sm font-medium text-foursys-text">
                Sugestões para reforçar a robustez (opcional)
              </p>
            </div>
            {recommended.map((m, idx) => (
              <div
                key={`rec-${idx}`}
                className="text-xs text-foursys-text-muted pl-6"
              >
                <strong className="text-foursys-text">{m.aspect}:</strong>{" "}
                {m.questionToUser}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {showRevalidate && (
        <Card>
          <CardContent className="p-5 space-y-3">
            <p className="text-sm font-medium text-foursys-text">
              Adicionar informação extra
            </p>
            <textarea
              value={extraText}
              onChange={(e) => setExtraText(e.target.value)}
              placeholder="Cole texto adicional aqui…"
              className="w-full min-h-24 rounded-lg border border-white/10 bg-foursys-surface/40 px-3 py-2 text-sm outline-none focus-visible:border-foursys-primary"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowRevalidate(false)}
                disabled={loading}
              >
                Cancelar
              </Button>
              <Button size="sm" onClick={handleRevalidate} disabled={loading}>
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Revalidar"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {error && <p className="text-xs text-foursys-danger">{error}</p>}

      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowRevalidate(true)}
          disabled={loading || showRevalidate}
        >
          Adicionar mais informação
        </Button>

        <Button
          variant="accent"
          size="sm"
          onClick={handleGenerate}
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
              Gerando perguntas…
            </>
          ) : (
            <>
              Gerar perguntas de revisão
              <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
