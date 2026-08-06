"use client";

import { Badge } from "@/components/ui/badge";
import { ExternalLink, Layers } from "lucide-react";
import { MiroBetaBadge } from "@/components/miro/miro-beta-badge";

interface Props {
  source_ref: Record<string, unknown> | null;
}

function refString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

/**
 * Badge de rastreabilidade para fluxos importados do Miro (EDIT-08, IMP-04).
 */
export function MiroOriginBadge({ source_ref }: Props) {
  const boardId = refString(source_ref?.boardId);
  if (!boardId) return null;

  const frameId = refString(source_ref?.frameId) ?? "—";
  const boardLabel = refString(source_ref?.boardTitle) ?? boardId;
  const frameLabel = refString(source_ref?.frameTitle) ?? frameId;

  const label = truncate(
    `Origem Miro · ${boardLabel} / ${frameLabel}`,
    40
  );
  const tooltip = `Board: ${boardId}\nFrame: ${frameId}`;
  const boardUrl = `https://miro.com/app/board/${boardId}/`;

  return (
    <Badge
      variant="outline"
      className="text-[10px] max-w-[220px] truncate"
      title={tooltip}
      render={
        <a
          href={boardUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir board Miro ${boardLabel}`}
        />
      }
    >
      <MiroBetaBadge className="shrink-0" />
      <Layers className="h-3 w-3 shrink-0" />
      <span className="truncate">{label}</span>
      <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-60" />
    </Badge>
  );
}
