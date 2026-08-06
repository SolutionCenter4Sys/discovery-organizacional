"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Plus, X, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "@/components/ui/source-badge";
import type { SourceAttribution } from "@/types";

interface Props {
  values: string[];
  onSave: (next: string[]) => Promise<void> | void;
  /** Texto exibido enquanto não há itens. */
  placeholder?: string;
  /** Variante visual dos badges. */
  badgeVariant?: "default" | "secondary" | "outline";
  /** Atribuição global da lista (mostra SourceBadge no canto). */
  source?: SourceAttribution;
  /** Sugestões para autocomplete (opcional, simples). */
  suggestions?: string[];
  /** Lista sugestões ao focar o input (mesmo sem texto digitado). */
  showSuggestionsOnFocus?: boolean;
  /** Exibe opção "Adicionar «texto»" quando o rascunho não bate com sugestão. */
  showCreateOption?: boolean;
  /** Quando true, oculta a UI quando não há itens nem permissão. */
  hideWhenEmpty?: boolean;
  /** Texto do input de novo item. */
  addLabel?: string;
}

interface DropdownPosition {
  left: number;
  width: number;
  maxHeight: number;
  placement: "bottom" | "top";
  top?: number;
  bottom?: number;
}

const DROPDOWN_GAP_PX = 4;
const DROPDOWN_MAX_HEIGHT_PX = 160;

/**
 * Lista de tags editável (Feature 02.02).
 * - Adicionar via input + Enter
 * - Remover via clique no X do badge
 * - Cada save chama `onSave(nextList)` com a lista completa
 */
export function EditableList({
  values,
  onSave,
  placeholder = "Sem itens",
  badgeVariant = "secondary",
  source,
  suggestions,
  showSuggestionsOnFocus = false,
  showCreateOption = false,
  hideWhenEmpty = false,
  addLabel = "Adicionar",
}: Props) {
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<DropdownPosition | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);

  const valuesLower = values.map((v) => v.toLowerCase());

  async function persist(nextList: string[]) {
    setBusy(true);
    setError(null);
    try {
      await onSave(nextList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setBusy(false);
    }
  }

  async function addItem(raw: string) {
    const item = raw.trim();
    if (!item) return;
    if (valuesLower.includes(item.toLowerCase())) {
      setError("Item já existe na lista.");
      return;
    }
    const next = [...values, item];
    setDraft("");
    await persist(next);
  }

  async function add() {
    await addItem(draft);
  }

  async function remove(target: string) {
    const next = values.filter((v) => v !== target);
    await persist(next);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      void add();
    }
  }

  const draftTrimmed = draft.trim();
  const availableSuggestions = (suggestions ?? []).filter(
    (s) => !valuesLower.includes(s.toLowerCase())
  );

  const filteredSuggestions = draftTrimmed
    ? availableSuggestions
        .filter((s) => s.toLowerCase().includes(draftTrimmed.toLowerCase()))
        .slice(0, 6)
    : showSuggestionsOnFocus && focused
      ? availableSuggestions.slice(0, 8)
      : [];

  const exactSuggestionMatch = availableSuggestions.some(
    (s) => s.toLowerCase() === draftTrimmed.toLowerCase()
  );
  const showCreateNew =
    showCreateOption &&
    draftTrimmed &&
    !valuesLower.includes(draftTrimmed.toLowerCase()) &&
    !exactSuggestionMatch;

  const showDropdown =
    focused && (filteredSuggestions.length > 0 || showCreateNew);

  useLayoutEffect(() => {
    if (!showDropdown) {
      setDropdownPos(null);
      return;
    }

    function updatePosition() {
      const anchor = anchorRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      const spaceBelow =
        window.innerHeight - rect.bottom - DROPDOWN_GAP_PX;
      const spaceAbove = rect.top - DROPDOWN_GAP_PX;
      const openUp = spaceBelow < 96 && spaceAbove > spaceBelow;

      if (openUp) {
        setDropdownPos({
          left: rect.left,
          width: rect.width,
          maxHeight: Math.min(DROPDOWN_MAX_HEIGHT_PX, Math.max(spaceAbove, 48)),
          placement: "top",
          bottom: window.innerHeight - rect.top + DROPDOWN_GAP_PX,
        });
      } else {
        setDropdownPos({
          left: rect.left,
          width: rect.width,
          maxHeight: Math.min(DROPDOWN_MAX_HEIGHT_PX, Math.max(spaceBelow, 48)),
          placement: "bottom",
          top: rect.bottom + DROPDOWN_GAP_PX,
        });
      }
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [showDropdown, draft, filteredSuggestions.length, showCreateNew]);

  const dropdownMenu =
    showDropdown && dropdownPos
      ? createPortal(
          <div
            className="fixed z-[200] bg-foursys-surface border border-white/10 rounded shadow-lg overflow-auto"
            style={{
              left: dropdownPos.left,
              width: dropdownPos.width,
              maxHeight: dropdownPos.maxHeight,
              top: dropdownPos.placement === "bottom" ? dropdownPos.top : undefined,
              bottom:
                dropdownPos.placement === "top" ? dropdownPos.bottom : undefined,
            }}
          >
            {filteredSuggestions.map((s) => (
              <button
                key={s}
                type="button"
                className="w-full text-left text-xs px-2 py-1.5 hover:bg-foursys-surface-2 text-foursys-text"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void addItem(s)}
              >
                {s}
              </button>
            ))}
            {showCreateNew && (
              <button
                type="button"
                className="w-full text-left text-xs px-2 py-1.5 hover:bg-foursys-accent/10 text-foursys-accent border-t border-white/10"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void addItem(draftTrimmed)}
              >
                Adicionar «{draftTrimmed}» ao catálogo
              </button>
            )}
          </div>,
          document.body
        )
      : null;

  if (hideWhenEmpty && !values.length) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 flex-wrap">
        {values.length === 0 ? (
          <span className="text-xs text-foursys-text-dim italic">
            {placeholder}
          </span>
        ) : (
          values.map((value) => (
            <Badge
              key={value}
              variant={badgeVariant}
              className="text-xs pl-2 pr-1 inline-flex items-center gap-1"
            >
              {value}
              <button
                type="button"
                aria-label={`Remover ${value}`}
                className="ml-0.5 hover:text-foursys-danger transition-colors"
                onClick={() => remove(value)}
                disabled={busy}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))
        )}
        {source && source !== "human" && (
          <SourceBadge source={source} size="xs" />
        )}
      </div>

      <div ref={anchorRef} className="flex items-center gap-1.5 max-w-xs relative">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            window.setTimeout(() => setFocused(false), 120);
          }}
          placeholder={addLabel}
          className="flex-1 text-xs bg-foursys-surface border border-white/10 rounded px-2 py-1 outline-none focus:border-foursys-accent"
          disabled={busy}
        />
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          onClick={add}
          disabled={busy || !draft.trim()}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>
      {dropdownMenu}
      {error && <p className="text-[10px] text-foursys-danger">{error}</p>}
    </div>
  );
}
