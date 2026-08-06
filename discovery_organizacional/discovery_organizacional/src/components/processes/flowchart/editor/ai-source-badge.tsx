"use client";

import { Bot, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SourceAttribution } from "@/types";

interface AiSourceBadgeProps {
  source: SourceAttribution;
  aiModel?: string;
  className?: string;
  size?: number;
}

/**
 * Selo circular Bot / revisado para nós e arestas do canvas.
 * Retorna null para conteúdo humano (sem poluir o card).
 */
export function AiSourceBadge({
  source,
  aiModel,
  className,
  size = 18,
}: AiSourceBadgeProps) {
  if (source === "human") return null;

  const isGenerated = source === "ai-generated";
  const title = isGenerated
    ? `Gerado por ${aiModel ?? "IA"}, não revisado`
    : `Gerado por IA, revisado por humano${aiModel ? ` · ${aiModel}` : ""}`;

  const iconSize = Math.max(8, Math.round(size * 0.55));

  return (
    <span
      title={title}
      className={cn(className)}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        background: isGenerated
          ? "rgb(168, 85, 247)"
          : "rgb(var(--c-success))",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: iconSize,
        zIndex: 3,
        border: "2px solid rgb(var(--c-surface))",
        pointerEvents: "none",
      }}
    >
      {isGenerated ? (
        <Bot size={iconSize} />
      ) : (
        <CheckCircle2 size={iconSize} />
      )}
    </span>
  );
}
