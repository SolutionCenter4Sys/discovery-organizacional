"use client";

import type { DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertCircle,
  Check,
  LayoutGrid,
  Loader2,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  DRAGGABLE_NODE_TYPES,
  NODE_PALETTE,
} from "@/lib/flowchart/node-palette";
import type { FlowNodeType } from "@/types";

interface ToolbarProps {
  onAutoLayout: () => void;
  onAddLane?: () => void;
  onDeleteSelection: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  busy?: boolean;
  /** Rascunho local / publicação */
  isDirty?: boolean;
  draftStatusLabel?: string | null;
  draftSaving?: boolean;
  publishing?: boolean;
  onSaveDraft?: () => void;
  onShareDraft?: () => void;
  onPublish?: () => void;
}

/**
 * Paleta lateral fixa: arrastar cada item para o canvas cria um nó novo.
 * O drag usa o dataTransfer com o tipo do nó, que o canvas consome no `onDrop`.
 */
export function FlowToolbar({
  onAutoLayout,
  onAddLane,
  onDeleteSelection,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  busy = false,
  isDirty = false,
  draftStatusLabel,
  draftSaving = false,
  publishing = false,
  onSaveDraft,
  onShareDraft,
  onPublish,
}: ToolbarProps) {
  function onDragStart(e: DragEvent<HTMLButtonElement>, type: FlowNodeType) {
    e.dataTransfer.setData("application/reactflow", type);
    e.dataTransfer.effectAllowed = "move";
  }

  return (
    <Card className="p-3 flex flex-col h-full max-h-full w-52 shrink-0 bg-foursys-surface">
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-foursys-text-muted mb-2">
            Paleta
          </p>
          <div className="flex flex-col gap-1.5">
            {DRAGGABLE_NODE_TYPES.map((type) => {
              const item = NODE_PALETTE[type];
              const Icon = item.icon;
              return (
                <button
                  key={type}
                  draggable
                  onDragStart={(e) => onDragStart(e, type)}
                  title={`Arraste para o canvas — ${item.label}`}
                  className="flex flex-row items-center gap-2 rounded-md border border-white/10 bg-foursys-surface/80 hover:bg-foursys-surface-2 px-2 py-1.5 text-xs text-foursys-text-muted hover:text-foursys-text transition-colors cursor-grab active:cursor-grabbing w-full"
                >
                  <span
                    className="shrink-0 rounded-sm"
                    style={{
                      width: 8,
                      height: 8,
                      background: item.borderVar,
                    }}
                  />
                  <Icon className="h-3.5 w-3.5 shrink-0 text-foursys-text-muted" />
                  <span className="whitespace-nowrap">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-white/5 pt-3 space-y-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start text-xs h-8"
            onClick={onUndo}
            disabled={!canUndo || busy || !onUndo}
          >
            <Undo2 className="h-3.5 w-3.5 mr-1" />
            Desfazer
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start text-xs h-8"
            onClick={onRedo}
            disabled={!canRedo || busy || !onRedo}
          >
            <Redo2 className="h-3.5 w-3.5 mr-1" />
            Refazer
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start text-xs h-8"
            onClick={onAutoLayout}
            disabled={busy}
          >
            <LayoutGrid className="h-3.5 w-3.5 mr-1" />
            Auto-layout
          </Button>
          {onAddLane && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start text-xs h-8"
              onClick={onAddLane}
              disabled={busy}
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Adicionar lane
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start text-xs h-8"
            onClick={onDeleteSelection}
            disabled={busy}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Excluir seleção
          </Button>
        </div>

        <div className="border-t border-white/5 pt-3 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-foursys-text-muted mb-1">
            Publicação
          </p>
          {isDirty && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start text-xs h-8"
                onClick={onSaveDraft}
                disabled={busy || draftSaving || publishing || !onSaveDraft}
              >
                Salvar rascunho
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start text-xs h-8"
                onClick={() => void onShareDraft?.()}
                disabled={busy || draftSaving || publishing || !onShareDraft}
              >
                Compartilhar rascunho
              </Button>
            </>
          )}
          <Button
            type="button"
            variant={isDirty ? "default" : "outline"}
            size="sm"
            className="w-full justify-start text-xs h-8"
            onClick={onPublish}
            disabled={
              busy ||
              draftSaving ||
              publishing ||
              !onPublish ||
              !isDirty
            }
            title={
              !isDirty
                ? "Nenhuma alteração em relação à versão publicada"
                : undefined
            }
          >
            Lançar versão
          </Button>
        </div>
      </div>

      <div
        className="border-t border-white/5 pt-3 shrink-0"
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="flex items-center gap-1.5 text-[10px] text-foursys-text-muted min-h-[1.25rem]">
          {busy || draftSaving || publishing ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin shrink-0" />
              <span>
                {publishing
                  ? "Publicando versão…"
                  : draftSaving
                    ? "Salvando rascunho…"
                    : "Processando…"}
              </span>
            </>
          ) : isDirty ? (
            <>
              <AlertCircle className="h-3 w-3 text-amber-400 shrink-0" />
              <span>{draftStatusLabel ?? "Alterações não publicadas"}</span>
            </>
          ) : (
            <>
              <Check className="h-3 w-3 text-emerald-400 shrink-0" />
              <span>{draftStatusLabel ?? "Sincronizado"}</span>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
