"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";

interface Props {
  value: string;
  onChange: (next: string) => void;
}

/**
 * Textarea OBRIGATORIAMENTE presente ao final do formulário de revisão.
 * Captura informação livre que não estava em nenhuma das perguntas.
 *
 * Regra fixa: sempre visível, sempre depois das perguntas, sempre antes do
 * botão de finalizar (ver `.cursor/rules/flowchart-asis.mdc`).
 */
export function AdditionalInfoInput({ value, onChange }: Props) {
  return (
    <Card className="border-dashed border-white/15">
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-foursys-text-muted" />
          <p className="text-sm font-medium text-foursys-text">
            Mais alguma informação relevante?
          </p>
        </div>
        <p className="text-xs text-foursys-text-muted">
          Use este campo para qualquer detalhe que não apareceu nas perguntas
          acima e que deva entrar no fluxograma.
        </p>
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Informações extras…"
          className="min-h-20"
        />
      </CardContent>
    </Card>
  );
}
