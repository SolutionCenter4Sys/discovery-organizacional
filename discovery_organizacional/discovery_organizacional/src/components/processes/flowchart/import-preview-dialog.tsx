"use client";

import { useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Minus, Pencil, Plus } from "lucide-react";
import { diffFlowcharts } from "@/lib/flowchart/diff-flowchart";
import type { ReactFlowJson } from "@/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  previousJson: ReactFlowJson | null;
  nextJson: ReactFlowJson | null;
  warnings?: string[];
  onApply: () => void | Promise<void>;
  onDiscard: () => void | Promise<void>;
}

export function ImportPreviewDialog({
  open,
  onOpenChange,
  previousJson,
  nextJson,
  warnings,
  onApply,
  onDiscard,
}: Props) {
  const diff = useMemo(
    () => diffFlowcharts(previousJson, nextJson),
    [previousJson, nextJson]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Aplicar importação?</DialogTitle>
          <DialogDescription>
            Revise as mudanças identificadas a partir do arquivo enviado antes de
            salvar como nova versão do fluxo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            {diff.summary.added > 0 && (
              <Badge variant="success" className="text-xs">
                <Plus className="h-3 w-3" />
                {diff.summary.added} adicionado(s)
              </Badge>
            )}
            {diff.summary.removed > 0 && (
              <Badge variant="destructive" className="text-xs">
                <Minus className="h-3 w-3" />
                {diff.summary.removed} removido(s)
              </Badge>
            )}
            {diff.summary.modified > 0 && (
              <Badge variant="warning" className="text-xs">
                <Pencil className="h-3 w-3" />
                {diff.summary.modified} modificado(s)
              </Badge>
            )}
            {diff.summary.added === 0 &&
              diff.summary.removed === 0 &&
              diff.summary.modified === 0 && (
                <Badge variant="secondary" className="text-xs">
                  Sem mudanças semânticas
                </Badge>
              )}
          </div>

          {diff.nodes.length > 0 && (
            <div className="space-y-1 max-h-48 overflow-y-auto rounded-md border border-white/5 bg-white/[0.02] p-2">
              {diff.nodes.slice(0, 30).map((n) => (
                <div
                  key={n.id}
                  className="flex items-center gap-2 text-xs text-foursys-text-muted"
                >
                  <DiffKindIcon kind={n.kind} />
                  <span className="truncate">{n.label}</span>
                </div>
              ))}
              {diff.nodes.length > 30 && (
                <p className="text-xs text-foursys-text-muted italic mt-1">
                  + {diff.nodes.length - 30} alteração(ões) adicional(is)
                </p>
              )}
            </div>
          )}

          {warnings && warnings.length > 0 && (
            <div className="rounded-md border border-foursys-warning/30 bg-foursys-warning/5 p-2">
              <p className="text-[10px] font-medium uppercase tracking-wider text-foursys-text-muted mb-1">
                Avisos
              </p>
              <ul className="list-disc pl-4 space-y-1">
                {warnings.map((w, idx) => (
                  <li
                    key={`${idx}-${w}`}
                    className="text-xs text-amber-700 dark:text-amber-400"
                  >
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-md border border-foursys-info/30 bg-foursys-info/5 p-2 flex gap-2 text-xs text-foursys-text-muted">
            <AlertCircle className="h-3.5 w-3.5 text-foursys-info shrink-0 mt-0.5" />
            <p>
              Se algo ficar incorreto, você poderá ajustar manualmente no editor
              após aplicar a importação.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onDiscard}>
            Descartar
          </Button>
          <Button variant="accent" onClick={onApply}>
            Aplicar importação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DiffKindIcon({
  kind,
}: {
  kind: "added" | "removed" | "modified" | "layout-only";
}) {
  switch (kind) {
    case "added":
      return <Plus className="h-3 w-3 text-foursys-success" />;
    case "removed":
      return <Minus className="h-3 w-3 text-foursys-danger" />;
    case "modified":
      return <Pencil className="h-3 w-3 text-foursys-warning" />;
    case "layout-only":
      return <Pencil className="h-3 w-3 text-foursys-text-muted" />;
    default: {
      const exhaustive: never = kind;
      return <span className="hidden">{String(exhaustive)}</span>;
    }
  }
}

