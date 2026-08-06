"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AutosaveConflictPayload } from "@/hooks/use-flow-autosave";

interface AutosaveConflictDialogProps {
  open: boolean;
  payload: AutosaveConflictPayload | null;
  onReload: () => void;
  onKeepMine: () => void;
}

/**
 * Modal de resolução de conflito 409 — usuário escolhe recarregar ou sobrescrever.
 */
export function AutosaveConflictDialog({
  open,
  payload,
  onReload,
  onKeepMine,
}: AutosaveConflictDialogProps) {
  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Conflito de versão</DialogTitle>
          <DialogDescription id="autosave-conflict-desc">
            Suas alterações podem conflitar com uma versão mais recente no
            servidor.
            {payload?.current_generation !== undefined && (
              <>
                {" "}
                Generation atual no servidor: {payload.current_generation}.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={onReload}>
            Recarregar do servidor
          </Button>
          <Button type="button" variant="destructive" onClick={onKeepMine}>
            Manter minha versão
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
