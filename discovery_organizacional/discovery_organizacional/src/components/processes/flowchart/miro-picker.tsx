"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChevronRight,
  Layers,
  Link as LinkIcon,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { MiroBetaBadge } from "@/components/miro/miro-beta-badge";
import {
  isMiroFeatureEnabled,
  MIRO_FEATURE_DISABLED_MESSAGE,
} from "@/lib/miro/feature";

interface BoardSummary {
  id: string;
  name: string;
  description?: string;
  viewLink?: string;
  modifiedAt?: string;
}

interface FrameSummary {
  id: string;
  title: string;
}

interface MiroStatus {
  configured: boolean;
  authenticated: boolean;
  teamId?: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (boardId: string, frameId: string) => Promise<void>;
}

type Step = "auth" | "board" | "frame";

/**
 * Modal de 3 passos para importar um frame do Miro (Feature 02.08).
 *
 *  1. Conectar Miro (mostrado apenas se ainda não há token)
 *  2. Escolher board
 *  3. Escolher frame e confirmar
 */
export function MiroPicker({ open, onOpenChange, onImport }: Props) {
  const featureEnabled = isMiroFeatureEnabled();
  const [step, setStep] = useState<Step>("auth");
  const [status, setStatus] = useState<MiroStatus | null>(null);
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [frames, setFrames] = useState<FrameSummary[] | null>(null);
  const [selectedBoard, setSelectedBoard] = useState<BoardSummary | null>(null);
  const [selectedFrame, setSelectedFrame] = useState<FrameSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !featureEnabled) return;
    setError(null);
    setLoading(true);
    fetch("/api/miro/status", { credentials: "include" })
      .then((r) => r.json())
      .then((data: MiroStatus) => {
        setStatus(data);
        setStep(data.authenticated ? "board" : "auth");
      })
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [open, featureEnabled]);

  useEffect(() => {
    if (!featureEnabled || step !== "board" || !status?.authenticated) return;
    setLoading(true);
    setError(null);
    fetch("/api/miro/boards", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json()).error ?? `HTTP ${r.status}`);
        return r.json();
      })
      .then(setBoards)
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [step, status?.authenticated, featureEnabled]);

  useEffect(() => {
    if (!featureEnabled || step !== "frame" || !selectedBoard) return;
    setLoading(true);
    setError(null);
    fetch(`/api/miro/boards/${selectedBoard.id}/frames`, {
      credentials: "include",
    })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json()).error ?? `HTTP ${r.status}`);
        return r.json();
      })
      .then(setFrames)
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [step, selectedBoard, featureEnabled]);

  async function handleImport() {
    if (!featureEnabled || !selectedBoard || !selectedFrame) return;
    setLoading(true);
    setError(null);
    try {
      await onImport(selectedBoard.id, selectedFrame.id);
      onOpenChange(false);
      resetState();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function resetState() {
    setStep("auth");
    setBoards(null);
    setFrames(null);
    setSelectedBoard(null);
    setSelectedFrame(null);
    setError(null);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) resetState();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Importar fluxograma do Miro
            <MiroBetaBadge />
          </DialogTitle>
          <DialogDescription>
            {featureEnabled
              ? "Carregue um frame do seu board para o editor. Cards densos viram nós tipo \"denseCard\"."
              : MIRO_FEATURE_DISABLED_MESSAGE}
          </DialogDescription>
        </DialogHeader>

        {!featureEnabled && (
          <Card className="border-foursys-warning/30 bg-foursys-warning/5">
            <CardContent className="p-3 text-xs text-foursys-warning">
              {MIRO_FEATURE_DISABLED_MESSAGE}
            </CardContent>
          </Card>
        )}

        {featureEnabled && error && (
          <Card className="border-foursys-danger/30 bg-foursys-danger/5">
            <CardContent className="p-3 text-xs text-foursys-danger">
              {error}
            </CardContent>
          </Card>
        )}

        {featureEnabled && <Stepper step={step} authenticated={status?.authenticated ?? false} />}

        {featureEnabled && loading && (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}

        {featureEnabled && !loading && step === "auth" && status && (
          <div className="space-y-3 text-sm">
            {!status.configured ? (
              <p className="text-foursys-warning">
                A integração do Miro não está configurada neste ambiente.
                Defina MIRO_CLIENT_ID, MIRO_CLIENT_SECRET e
                MIRO_REDIRECT_URI nas variáveis de ambiente.
              </p>
            ) : (
              <>
                <p className="text-foursys-text-muted">
                  Para listar seus boards, autorize a Discovery a acessar o
                  Miro com escopo somente leitura.
                </p>
                <a
                  href="/api/miro/auth/start"
                  className="inline-flex items-center gap-1.5 rounded-md bg-foursys-accent px-3 py-1.5 text-xs font-medium text-foursys-text hover:bg-foursys-accent-hover transition-colors"
                >
                  <LinkIcon className="h-3.5 w-3.5" /> Conectar Miro
                </a>
              </>
            )}
          </div>
        )}

        {featureEnabled && !loading && step === "board" && boards && (
          <div className="space-y-2 max-h-72 overflow-auto">
            {boards.length === 0 ? (
              <p className="text-xs text-foursys-text-muted">
                Nenhum board encontrado.
              </p>
            ) : (
              boards.map((b) => (
                <Card
                  key={b.id}
                  className="cursor-pointer hover:border-foursys-accent/40 transition-colors"
                  onClick={() => {
                    setSelectedBoard(b);
                    setStep("frame");
                  }}
                >
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{b.name}</p>
                      {b.description && (
                        <p className="text-xs text-foursys-text-muted truncate">
                          {b.description}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}

        {featureEnabled && !loading && step === "frame" && frames && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-foursys-text-muted">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSelectedBoard(null);
                  setSelectedFrame(null);
                  setStep("board");
                }}
              >
                ← Voltar para boards
              </Button>
              <span>·</span>
              <span className="truncate">{selectedBoard?.name}</span>
            </div>
            <div className="space-y-2 max-h-72 overflow-auto">
              {frames.length === 0 ? (
                <p className="text-xs text-foursys-text-muted">
                  Esse board não tem frames.
                </p>
              ) : (
                frames.map((f) => (
                  <Card
                    key={f.id}
                    className={`cursor-pointer transition-colors ${
                      selectedFrame?.id === f.id
                        ? "border-foursys-accent"
                        : "hover:border-foursys-accent/40"
                    }`}
                    onClick={() => setSelectedFrame(f)}
                  >
                    <CardContent className="p-3 flex items-center gap-2">
                      <Layers className="h-4 w-4 text-foursys-accent" />
                      <span className="text-sm">{f.title}</span>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFrames(null);
                  setStep("frame");
                }}
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Recarregar
              </Button>
              <Button
                onClick={handleImport}
                disabled={!selectedFrame || loading}
                variant="accent"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                ) : null}
                Importar frame
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stepper({
  step,
  authenticated,
}: {
  step: Step;
  authenticated: boolean;
}) {
  const steps: { id: Step; label: string }[] = [
    { id: "auth", label: "Conectar" },
    { id: "board", label: "Escolher board" },
    { id: "frame", label: "Escolher frame" },
  ];
  const activeIdx = steps.findIndex((s) => s.id === step);

  return (
    <ol className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-foursys-text-muted">
      {steps.map((s, i) => {
        const done =
          i < activeIdx || (s.id === "auth" && authenticated && step !== "auth");
        const active = i === activeIdx;
        return (
          <li
            key={s.id}
            className={`flex items-center gap-1 ${
              active
                ? "text-foursys-accent"
                : done
                  ? "text-foursys-success"
                  : "text-foursys-text-muted"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full inline-flex items-center justify-center border ${
                active
                  ? "border-foursys-accent text-foursys-accent"
                  : done
                    ? "border-foursys-success text-foursys-success"
                    : "border-white/15"
              }`}
            >
              {i + 1}
            </span>
            <span>{s.label}</span>
            {i < steps.length - 1 && (
              <ChevronRight className="h-3 w-3 ml-1" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
