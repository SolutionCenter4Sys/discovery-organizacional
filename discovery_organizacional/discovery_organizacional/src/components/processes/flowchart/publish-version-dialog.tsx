"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (note: string) => Promise<void>;
  busy?: boolean;
  initialNote?: string;
}

/**
 * Modal obrigatório antes de publicar nova versão oficial.
 */
export function PublishVersionDialog({
  open,
  onOpenChange,
  onConfirm,
  busy = false,
  initialNote = "",
}: Props) {
  const [note, setNote] = useState(initialNote);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    if (next && initialNote) {
      setNote(initialNote);
    } else if (!next && !busy) {
      setNote("");
      setError(null);
    }
    if (!busy) onOpenChange(next);
  };

  const handleSubmit = async () => {
    const trimmed = note.trim();
    if (trimmed.length < 10) {
      setError("Descreva o que mudou (mínimo 10 caracteres).");
      return;
    }
    setError(null);
    await onConfirm(trimmed);
    setNote("");
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Lançar versão</DialogTitle>
          <DialogDescription>
            Descreva o que foi alterado e por quê. Esta nota ficará registrada
            no histórico da versão.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="version-change-note">O que mudou e por quê?</Label>
          <textarea
            id="version-change-note"
            className="min-h-[120px] w-full rounded-md border border-white/10 bg-foursys-surface-2 px-3 py-2 text-sm"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: Incluí gateway de aprovação financeira conforme reunião com controller…"
            disabled={busy}
          />
          {error && <p className="text-xs text-foursys-danger">{error}</p>}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={busy}
          >
            Cancelar
          </Button>
          <Button type="button" onClick={() => void handleSubmit()} disabled={busy}>
            {busy ? "Publicando…" : "Publicar versão"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
