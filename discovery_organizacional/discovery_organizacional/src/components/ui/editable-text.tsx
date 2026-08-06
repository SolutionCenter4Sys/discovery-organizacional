"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Pencil, X, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "@/components/ui/source-badge";
import type { SourceAttribution } from "@/types";

interface Props {
  value: string;
  onSave: (next: string) => Promise<void> | void;
  placeholder?: string;
  /** Quando 'textarea', usa `<textarea>` (multiline). */
  variant?: "input" | "textarea";
  /** Atribuição de origem para mostrar SourceBadge (Feature 02.07). */
  source?: SourceAttribution;
  /** Quando true, exibe placeholder mesmo sem hover. */
  showEmpty?: boolean;
  /** Estilo do texto exibido em modo "view". */
  className?: string;
  /** Validador opcional que recebe o draft e devolve mensagem de erro ou null. */
  validate?: (draft: string) => string | null;
  /** Largura mínima do input (default 240px). */
  minInputWidth?: number;
  /** Quando true, mostra ícone "Pencil" mesmo sem hover. */
  alwaysShowEdit?: boolean;
}

/**
 * Campo de texto editável inline (Feature 02.02).
 *
 * Padrões:
 *  - Click no texto ou no ícone de lápis abre o editor inline
 *  - Enter (ou clique no check) salva
 *  - Esc (ou clique no X) cancela
 *  - Loader durante a chamada `onSave`
 *  - Se houver `source !== 'human'`, mostra `SourceBadge` à direita
 */
export function EditableText({
  value,
  onSave,
  placeholder = "Clique para editar",
  variant = "input",
  source,
  showEmpty = true,
  className,
  validate,
  minInputWidth = 240,
  alwaysShowEdit = false,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  async function commit() {
    const next = draft.trim();
    const v = validate?.(next);
    if (v) {
      setError(v);
      return;
    }
    setError(null);
    if (next === value.trim()) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave(next);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    setDraft(value);
    setEditing(false);
    setError(null);
  }

  function handleKey(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      cancel();
      return;
    }
    if (e.key === "Enter" && (variant === "input" || (e.metaKey || e.ctrlKey))) {
      e.preventDefault();
      void commit();
    }
  }

  if (editing) {
    return (
      <div className="space-y-1">
        <div
          className="flex items-start gap-1"
          style={{ minWidth: minInputWidth }}
        >
          {variant === "textarea" ? (
            <textarea
              ref={inputRef as React.RefObject<HTMLTextAreaElement>}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKey}
              rows={3}
              className="w-full text-sm bg-foursys-surface border border-white/15 rounded px-2 py-1.5 outline-none focus:border-foursys-accent resize-y min-h-[60px]"
            />
          ) : (
            <input
              ref={inputRef as React.RefObject<HTMLInputElement>}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKey}
              className="w-full text-sm bg-foursys-surface border border-white/15 rounded px-2 py-1.5 outline-none focus:border-foursys-accent"
            />
          )}
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={commit}
            disabled={saving}
            title="Salvar (Enter)"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5 text-foursys-success" />
            )}
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={cancel}
            disabled={saving}
            title="Cancelar (Esc)"
          >
            <X className="h-3.5 w-3.5 text-foursys-text-muted" />
          </Button>
        </div>
        {error && <p className="text-[10px] text-foursys-danger">{error}</p>}
      </div>
    );
  }

  const isEmpty = !value || !value.trim();
  if (isEmpty && !showEmpty) return null;

  return (
    <div className="group inline-flex items-start gap-2 max-w-full">
      <span
        className={`flex-1 cursor-text rounded px-1 -mx-1 hover:bg-foursys-surface-2/50 transition-colors ${
          isEmpty ? "text-foursys-text-dim italic" : "text-foursys-text"
        } ${className ?? ""}`}
        onClick={() => setEditing(true)}
      >
        {isEmpty ? placeholder : value}
      </span>
      {source && source !== "human" && (
        <SourceBadge source={source} size="xs" />
      )}
      <button
        type="button"
        className={`shrink-0 ${
          alwaysShowEdit
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100 focus:opacity-100"
        } text-foursys-text-muted hover:text-foursys-accent transition-opacity`}
        onClick={() => setEditing(true)}
        title="Editar"
      >
        <Pencil className="h-3 w-3" />
      </button>
    </div>
  );
}
