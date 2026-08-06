"use client";

import { Card, CardContent } from "@/components/ui/card";
import {
  FileText,
  MessageSquare,
  Sparkles,
  Layers,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { MiroBetaBadge } from "@/components/miro/miro-beta-badge";
import {
  isMiroFeatureEnabled,
  MIRO_FEATURE_DISABLED_MESSAGE,
} from "@/lib/miro/feature";

export type FlowchartSource = "text" | "documents" | "ai" | "miro";

interface SourceOption {
  id: FlowchartSource;
  title: string;
  description: string;
  icon: LucideIcon;
}

const SOURCES: SourceOption[] = [
  {
    id: "ai",
    title: "Gerar com IA",
    description:
      "Use o pipeline de 5 agentes (input validator → coherence → reviewer → approver → mermaid).",
    icon: Sparkles,
  },
  {
    id: "documents",
    title: "Importar documentos",
    description:
      "Faça upload de PDFs/DOCX. Os documentos viram input do pipeline.",
    icon: FileText,
  },
  {
    id: "text",
    title: "Descrever em texto",
    description: "Cole transcrições ou textos livres como ponto de partida.",
    icon: MessageSquare,
  },
  {
    id: "miro",
    title: "Importar do Miro",
    description:
      "Carregue um frame com cards densos diretamente do board (Feature 02.08).",
    icon: Layers,
  },
];

interface Props {
  onSelect: (source: FlowchartSource) => void;
  current?: FlowchartSource | null;
  miroDisabled?: boolean;
}

/**
 * Grid de fontes para iniciar o fluxograma (Feature 02.08).
 * Substitui o CTA único "Gerar fluxograma" por um menu visual com opções.
 */
export function SourceGrid({ onSelect, current, miroDisabled }: Props) {
  const miroUnavailable = !isMiroFeatureEnabled() || miroDisabled;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {SOURCES.map((s) => {
        const disabled = s.id === "miro" && miroUnavailable;
        const isCurrent = current === s.id;
        const Icon = s.icon;
        return (
          <Card
            key={s.id}
            className={`cursor-pointer transition-all ${
              disabled
                ? "opacity-60 cursor-not-allowed"
                : "hover:border-foursys-accent/40 hover:shadow-md"
            } ${isCurrent ? "border-foursys-accent" : ""}`}
            onClick={() => !disabled && onSelect(s.id)}
          >
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center gap-2">
                <div className="rounded-md bg-foursys-surface-2 p-1.5">
                  <Icon className="h-4 w-4 text-foursys-accent" />
                </div>
                <p className="text-sm font-medium text-foursys-text">
                  {s.title}
                </p>
                {s.id === "miro" && <MiroBetaBadge />}
              </div>
              <p className="text-xs text-foursys-text-muted">
                {s.description}
                {disabled && (
                  <span className="text-foursys-warning block mt-1">
                    {!isMiroFeatureEnabled()
                      ? MIRO_FEATURE_DISABLED_MESSAGE
                      : "Conecte o Miro em Configurações para habilitar."}
                  </span>
                )}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
