"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import {
  getFlowchart,
  importMiroFrame,
  startBlankFlowchart,
} from "@/lib/supabase-queries";
import type { ProcessFlowchart } from "@/types";
import { ApprovedView } from "./approved-view";
import { MiroPicker } from "./miro-picker";
import { isMiroFeatureEnabled } from "@/lib/miro/feature";

interface ProcessFlowchartProps {
  processId: string;
  /** Recarrega processo/histórico no pai após promote automático (approve, Miro, chat accept). */
  onStageChanged?: () => void;
}

/**
 * Orquestrador da aba Fluxograma (AS-IS) — human-first.
 *
 * Sempre carrega (ou cria) uma versão `approved` para que o usuário entre
 * direto no editor visual. Os estados legados `insufficient` / `coherent` /
 * `reviewing` são migrados para `approved` no bootstrap; o pipeline de
 * agentes IA fica acessível como painel opcional dentro do `ApprovedView`.
 */
export function ProcessFlowchart({
  processId,
  onStageChanged,
}: ProcessFlowchartProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const importMode = searchParams?.get("import");
  const wantsMiroImport = importMode === "miro" && isMiroFeatureEnabled();
  const wantsFitView = searchParams?.get("fitView") === "1";

  const [state, setState] = useState<ProcessFlowchart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [miroPickerOpen, setMiroPickerOpen] = useState(wantsMiroImport);
  const [fitViewOnLoad, setFitViewOnLoad] = useState(wantsFitView);

  const refresh = useCallback(async () => {
    try {
      const data = await getFlowchart(processId);
      setState(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [processId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Bootstrap human-first: garante que sempre exista uma versão ativa
  // (não-superseded) e que os fluxos legados em `insufficient` / `coherent`
  // / `reviewing` tenham `reactflow_json` minimamente preenchido para o
  // editor abrir. Pulamos quando o usuário pediu import do Miro — a versão
  // approved virá do próprio import.
  const [boot, setBoot] = useState(false);
  useEffect(() => {
    if (loading || boot || wantsMiroImport) return;
    if (state) return;
    setBoot(true);
    (async () => {
      try {
        const next = await startBlankFlowchart(processId);
        setState(next);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    })();
  }, [loading, state, boot, processId, wantsMiroImport]);

  const clearImportQuery = useCallback(() => {
    if (!pathname) return;
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.delete("import");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (importMode === "miro" && !isMiroFeatureEnabled()) {
      clearImportQuery();
    }
  }, [importMode, clearImportQuery]);

  useEffect(() => {
    if (wantsMiroImport) setMiroPickerOpen(true);
  }, [wantsMiroImport]);

  useEffect(() => {
    if (wantsFitView) setFitViewOnLoad(true);
  }, [wantsFitView]);

  function clearFitViewQuery() {
    if (!pathname) return;
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.delete("fitView");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  const miroPickerNode = (
    <MiroPicker
      open={miroPickerOpen}
      onOpenChange={(open) => {
        setMiroPickerOpen(open);
        if (!open && wantsMiroImport) clearImportQuery();
      }}
      onImport={async (boardId, frameId) => {
        const { flowchart } = await importMiroFrame(processId, {
          boardId,
          frameId,
          applyAutoLayout: true,
        });
        setState(flowchart);
        setFitViewOnLoad(true);
        clearImportQuery();
        onStageChanged?.();
      }}
    />
  );

  if (loading) {
    return (
      <>
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-64 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Carregando fluxograma…
            </p>
          </CardContent>
        </Card>
        {miroPickerNode}
      </>
    );
  }

  if (error) {
    return (
      <>
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-64 gap-3">
            <p className="text-sm text-foursys-danger">{error}</p>
          </CardContent>
        </Card>
        {miroPickerNode}
      </>
    );
  }

  if (!state || state.status === "superseded") {
    return (
      <>
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-64 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {wantsMiroImport
                ? "Aguardando seleção do frame do Miro…"
                : "Preparando editor de fluxograma…"}
            </p>
          </CardContent>
        </Card>
        {miroPickerNode}
      </>
    );
  }

  return (
    <>
      <ApprovedView
        processId={processId}
        state={state}
        onUpdated={(next) => setState(next)}
        onStageChanged={onStageChanged}
        fitViewOnLoad={fitViewOnLoad}
        onFitViewApplied={() => {
          setFitViewOnLoad(false);
          if (wantsFitView) clearFitViewQuery();
        }}
      />
      {miroPickerNode}
    </>
  );
}
