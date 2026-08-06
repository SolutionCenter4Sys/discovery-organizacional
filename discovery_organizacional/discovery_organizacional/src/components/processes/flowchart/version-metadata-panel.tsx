"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FlowchartVersionSummary } from "@/types";

interface Props {
  summary: FlowchartVersionSummary;
  activeVersion: number;
  onOpenInEditor?: () => void;
  onPublishRestore?: () => void;
}

export function VersionMetadataPanel({
  summary,
  activeVersion,
  onOpenInEditor,
  onPublishRestore,
}: Props) {
  const dateLabel = new Date(
    summary.approved_at ?? summary.created_at
  ).toLocaleString("pt-BR");
  const author =
    summary.published_by_email ?? "Autor não registrado";
  const description =
    summary.version_change_note ?? "Sem descrição registrada";
  const isLegacyNote = !summary.version_change_note;

  return (
    <div className="rounded-md border border-white/10 bg-foursys-surface-2/50 px-4 py-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="text-xs">
          v{summary.version}
        </Badge>
        <Badge variant="secondary" className="text-xs">
          {summary.status}
        </Badge>
        {summary.source_type && (
          <Badge variant="outline" className="text-xs">
            {summary.source_type}
          </Badge>
        )}
        <span className="text-xs text-foursys-text-muted">{dateLabel}</span>
      </div>

      <div className="space-y-1 text-sm">
        <p>
          <span className="text-foursys-text-muted">Autor: </span>
          <span>{author}</span>
        </p>
        <p>
          <span className="text-foursys-text-muted">Descrição: </span>
          <span className={isLegacyNote ? "text-foursys-text-muted" : undefined}>
            {description}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {onOpenInEditor && (
          <Button type="button" size="sm" variant="outline" onClick={onOpenInEditor}>
            Abrir no editor (rascunho)
          </Button>
        )}
        {onPublishRestore && summary.version !== activeVersion && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onPublishRestore}
          >
            Publicar restauração…
          </Button>
        )}
      </div>
    </div>
  );
}
