"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EditorCanvas } from "./canvas";
import { migrateFlowchartToReactflow } from "@/lib/supabase-queries";
import { migrateReactFlowJson } from "@/lib/flowchart/migrate-reactflow-json";
import type {
  FlowLane,
  LayoutMode,
  ProcessFlowchart,
  ReactFlowJson,
} from "@/types";

const EMPTY_FLOW_JSON: ReactFlowJson = migrateReactFlowJson({
  version: 1,
  nodes: [],
  edges: [],
});

interface Props {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
  commentsCountByNode?: Record<string, number>;
  onJsonChange?: (json: ReactFlowJson) => void;
  onNodeSelect?: (nodeId: string | null) => void;
  onOpenComments?: (nodeId: string) => void;
  onCloseComments?: () => void;
  layoutMode?: LayoutMode;
  lanes?: FlowLane[];
  onAddLane?: () => void;
  height?: number;
  restoreJson?: ReactFlowJson | null;
  baselineJsonOverride?: ReactFlowJson | null;
  onRestoreApplied?: () => void;
  openPublishDialog?: boolean;
  initialPublishNote?: string;
  onPublishDialogOpenChange?: (open: boolean) => void;
  workingTreeSync?: { json: ReactFlowJson; token: number } | null;
  fitViewOnLoad?: boolean;
  onFitViewApplied?: () => void;
}

/**
 * Orquestrador do editor React Flow.
 *
 * 1. Se a versão atual ainda não tem `reactflow_json` (fluxo legado vindo só
 *    como Mermaid), dispara `/migrate` automaticamente e exibe loader.
 * 2. Após garantir `reactflow_json`, renderiza `<EditorCanvas />`.
 * 3. Se a migração falhar, mostra fallback com mensagem e botão para tentar
 *    novamente.
 */
export function FlowchartEditor({
  processId,
  state,
  onUpdated,
  commentsCountByNode,
  onJsonChange,
  onNodeSelect,
  onOpenComments,
  onCloseComments,
  layoutMode,
  lanes,
  onAddLane,
  height,
  restoreJson,
  baselineJsonOverride,
  onRestoreApplied,
  openPublishDialog,
  initialPublishNote,
  onPublishDialogOpenChange,
  workingTreeSync,
  fitViewOnLoad,
  onFitViewApplied,
}: Props) {
  const [migrating, setMigrating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [json, setJson] = useState<ReactFlowJson | null>(
    state.reactflow_json ?? null
  );
  const versionSyncKey = `${state.id}:${state.version}`;
  const lastVersionSyncKeyRef = useRef(versionSyncKey);

  useEffect(() => {
    const versionChanged = lastVersionSyncKeyRef.current !== versionSyncKey;
    if (versionChanged) {
      lastVersionSyncKeyRef.current = versionSyncKey;
      setJson(state.reactflow_json ?? null);
      return;
    }
    setJson((prev) =>
      prev == null && state.reactflow_json ? state.reactflow_json : prev
    );
  }, [versionSyncKey, state.reactflow_json]);

  useEffect(() => {
    if (state.reactflow_json || migrating || error) return;
    // Só migra Mermaid legado quando há conteúdo Mermaid não-trivial. Para
    // fluxogramas em branco (Mermaid vazio "flowchart LR" ou ausente) o
    // editor abre direto com canvas vazio para edição manual.
    const mermaid = state.mermaid_definition?.trim() ?? "";
    const isEmptyMermaid = !mermaid || /^flowchart\s+lr\s*$/i.test(mermaid);
    if (isEmptyMermaid) return;

    setMigrating(true);
    setError(null);
    (async () => {
      try {
        const result = await migrateFlowchartToReactflow(processId);
        // Endpoint pode devolver { flowchart, warnings } ou só o flowchart.
        if ("flowchart" in result) {
          onUpdated(result.flowchart);
          setJson(result.flowchart.reactflow_json);
          setWarnings(result.warnings ?? []);
        } else {
          onUpdated(result);
          setJson(result.reactflow_json);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setMigrating(false);
      }
    })();
  }, [
    processId,
    state.reactflow_json,
    state.mermaid_definition,
    migrating,
    error,
    onUpdated,
  ]);

  if (migrating) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center h-64 gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Convertendo fluxograma legado para o editor visual…
          </p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="border-foursys-danger/30 bg-foursys-danger/5">
        <CardContent className="flex flex-col items-center justify-center h-48 gap-3 p-6">
          <AlertCircle className="h-5 w-5 text-foursys-danger" />
          <p className="text-sm text-foursys-text text-center">
            Não foi possível abrir este fluxograma no editor visual:
          </p>
          <code className="text-xs text-foursys-text-muted bg-foursys-surface/60 rounded px-2 py-1 max-w-md break-all text-center">
            {error}
          </code>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setError(null);
              setMigrating(false);
            }}
          >
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Canvas vazio é estado válido — usuário começa a editar pela paleta.
  const initialJson = json ?? EMPTY_FLOW_JSON;

  return (
    <div className="space-y-2">
      {warnings.length > 0 && (
        <Card className="border-foursys-warning/30 bg-foursys-warning/5">
          <CardContent className="p-3 text-xs text-foursys-text-muted space-y-1">
            <p className="text-foursys-warning font-medium">
              Avisos da migração:
            </p>
            <ul className="list-disc pl-4">
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <EditorCanvas
        key={`editor-canvas-${state.id}-${state.version}`}
        processId={processId}
        initial={initialJson}
        initialGeneration={state.edit_generation ?? 0}
        flowchartVersion={state.version}
        onFlowchartReload={onUpdated}
        commentsCountByNode={commentsCountByNode}
        onJsonChange={onJsonChange}
        onNodeSelect={onNodeSelect}
        onOpenComments={onOpenComments}
        onCloseComments={onCloseComments}
        layoutMode={layoutMode}
        lanes={lanes}
        onAddLane={onAddLane}
        height={height}
        systems={state.systems}
        restoreJson={restoreJson}
        baselineJsonOverride={baselineJsonOverride}
        onRestoreApplied={onRestoreApplied}
        openPublishDialog={openPublishDialog}
        initialPublishNote={initialPublishNote}
        onPublishDialogOpenChange={onPublishDialogOpenChange}
        workingTreeSync={workingTreeSync}
        fitViewOnLoad={fitViewOnLoad}
        onFitViewApplied={onFitViewApplied}
      />
    </div>
  );
}
