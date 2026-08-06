"use client";

import { Bot, CheckCircle2, User } from "lucide-react";
import type { SourceAttribution } from "@/types";

interface Props {
  source: SourceAttribution;
  /** Modelo IA usado (ex.: 'gpt-4o') para exibir no tooltip. */
  aiModel?: string;
  /** Data ISO da última geração/edição. */
  at?: string;
  size?: "xs" | "sm" | "md";
  showLabel?: boolean;
}

const META: Record<
  SourceAttribution,
  { label: string; icon: typeof Bot; bg: string; color: string; tip: string }
> = {
  "ai-generated": {
    label: "IA",
    icon: Bot,
    bg: "rgb(168, 85, 247)",
    color: "#fff",
    tip: "Gerado por IA, não revisado",
  },
  "ai-reviewed": {
    label: "IA revisado",
    icon: CheckCircle2,
    bg: "rgb(var(--c-success))",
    color: "#fff",
    tip: "Gerado por IA, revisado por humano",
  },
  human: {
    label: "Humano",
    icon: User,
    bg: "rgba(255,255,255,0.15)",
    color: "rgb(var(--c-text))",
    tip: "Escrito direto por humano",
  },
};

const DIM = {
  xs: { iconSize: 9, padX: 4, padY: 1, fontSize: 9, gap: 3 },
  sm: { iconSize: 12, padX: 6, padY: 2, fontSize: 10, gap: 4 },
  md: { iconSize: 14, padX: 8, padY: 3, fontSize: 11, gap: 5 },
};

/**
 * Badge reutilizável que indica a origem de um campo/nó/comentário.
 * Usado em todo lugar que mostra conteúdo gerado por IA ou humano.
 */
export function SourceBadge({
  source,
  aiModel,
  at,
  size = "sm",
  showLabel = false,
}: Props) {
  // Conteúdo humano puro não mostra badge (evita poluir).
  if (source === "human" && !showLabel) return null;

  const meta = META[source];
  const dim = DIM[size];
  const Icon = meta.icon;

  const tip = (() => {
    let s = meta.tip;
    if (source !== "human" && aiModel) s = `${s} · ${aiModel}`;
    if (at) {
      const date = new Date(at);
      if (!isNaN(date.getTime())) {
        s = `${s} · ${date.toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "2-digit",
        })}`;
      }
    }
    return s;
  })();

  return (
    <span
      title={tip}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: dim.gap,
        background: meta.bg,
        color: meta.color,
        padding: `${dim.padY}px ${dim.padX}px`,
        borderRadius: 9999,
        fontSize: dim.fontSize,
        fontWeight: 600,
        lineHeight: 1,
      }}
    >
      <Icon size={dim.iconSize} />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}
