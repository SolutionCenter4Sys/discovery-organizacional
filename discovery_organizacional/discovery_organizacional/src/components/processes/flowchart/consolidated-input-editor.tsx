"use client";

import { Card, CardContent } from "@/components/ui/card";
import { EditableText } from "@/components/ui/editable-text";
import { EditableList } from "@/components/ui/editable-list";
import { patchFlowchartFields } from "@/lib/supabase-queries";
import type { ProcessFlowchart } from "@/types";

interface Props {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
  /** Quando true, edições ficam só em memória (preview antes de gerar). */
  localOnly?: boolean;
}

/**
 * Editor inline dos campos auxiliares (Feature 02.02):
 * descrição consolidada, atores e gatilhos.
 *
 * Cada save dispara PATCH /flowchart/fields e atualiza o estado.
 * Não cria nova versão — esses campos são metadados.
 */
export function ConsolidatedInputEditor({
  processId,
  state,
  onUpdated,
  localOnly = false,
}: Props) {
  const ci = state.consolidated_input;

  async function persist(
    patch: Parameters<typeof patchFlowchartFields>[1]
  ) {
    if (localOnly) {
      onUpdated({
        ...state,
        consolidated_input: {
          ...ci,
          ...(patch.description !== undefined
            ? { description: patch.description }
            : {}),
          ...(patch.actors !== undefined ? { actors: patch.actors } : {}),
          ...(patch.triggers !== undefined ? { triggers: patch.triggers } : {}),
          ...(patch.systems !== undefined ? { systems: patch.systems } : {}),
        },
      });
      return;
    }
    const updated = await patchFlowchartFields(processId, patch);
    onUpdated(updated);
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted mb-1.5">
            Descrição consolidada
          </p>
          <EditableText
            value={ci.description}
            onSave={(next) => persist({ description: next })}
            variant="textarea"
            placeholder="Sem descrição. Clique para preencher."
            className="text-sm leading-relaxed"
            minInputWidth={420}
            alwaysShowEdit
          />
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted mb-1.5">
            Atores
          </p>
          <EditableList
            values={ci.actors}
            onSave={(next) => persist({ actors: next })}
            placeholder="Nenhum ator registrado."
            addLabel="Adicionar ator"
            badgeVariant="secondary"
          />
        </div>

        {ci.triggers !== undefined && (
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted mb-1.5">
              Gatilhos
            </p>
            <EditableList
              values={ci.triggers ?? []}
              onSave={(next) => persist({ triggers: next })}
              placeholder="Nenhum gatilho registrado."
              addLabel="Adicionar gatilho"
              badgeVariant="outline"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
