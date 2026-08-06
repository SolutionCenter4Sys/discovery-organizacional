"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  CheckCircle2,
  GitCompareArrows,
  PenLine,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FlowchartEditor } from "./editor";
import { SystemsBadgesEditable } from "./systems-badges";
import { AiAssistantPanel } from "./ai-assistant-panel";
import { AiApplyPreviewDialog } from "./ai-apply-preview-dialog";
import { ImportPreviewDialog } from "./import-preview-dialog";
import { ExportMenu } from "./export-menu";
import { FlowAttributionPanel } from "./flow-attribution-panel";
import { ConsolidatedInputEditor } from "./consolidated-input-editor";
import { NodeCommentPopover } from "./node-comment-popover";
import { MiroPicker } from "./miro-picker";
import { VersionViewPanel } from "./version-view-panel";
import { MiroOriginBadge } from "./miro-origin-badge";
import { DocumentsOriginBadge } from "./documents-origin-badge";
import { MiroBetaBadge } from "@/components/miro/miro-beta-badge";
import {
  isMiroFeatureEnabled,
  MIRO_FEATURE_DISABLED_MESSAGE,
} from "@/lib/miro/feature";
import { useNodeComments } from "@/hooks/use-node-comments";
import { useBpmLintAlerts } from "@/hooks/use-bpm-lint-alerts";
import { BpmLintPanel } from "./bpm-lint-panel";
import {
  applyVisualImport,
  importMiroFrame,
  listFlowchartVersions,
  getFlowchartDraft,
  saveReactflowJson,
} from "@/lib/supabase-queries";
import { getUser } from "@/lib/supabase-auth";
import { Layers } from "lucide-react";
import { toast } from "sonner";
import { hasSemanticDiff } from "@/lib/flowchart/semantic-diff";
import { mergeFlowchartFieldPatch } from "@/lib/flowchart/merge-field-patch";
import type { FlowchartStatus, ProcessFlowchart, ReactFlowJson } from "@/types";

interface Props {
  processId: string;
  state: ProcessFlowchart;
  onUpdated: (next: ProcessFlowchart) => void;
  onStageChanged?: () => void;
  /** Aciona fitView programático no canvas (ex.: pós-import via query). */
  fitViewOnLoad?: boolean;
  onFitViewApplied?: () => void;
}

/**
 * Tela "approved" — agora ancorada no editor React Flow (Feature 02.01).
 *
 * Layout:
 *  - Header com badges + ExportMenu
 *  - EditorCanvas (substitui MermaidCanvas)
 *  - Sistemas relacionados
 *  - Painel "Editar via IA" colapsável (chat mantido como modo paralelo)
 *
 * Comentários por nó e edição inline de sistemas/atores ficam para
 * Features 02.02/02.03 e enriquecem este layout posteriormente.
 */
export function ApprovedView({
  processId,
  state,
  onUpdated,
  onStageChanged,
  fitViewOnLoad: fitViewOnLoadProp = false,
  onFitViewApplied,
}: Props) {
  const [currentJson, setCurrentJson] = useState<ReactFlowJson | null>(
    state.reactflow_json
  );
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPreview, setAiPreview] = useState<{
    previousJson: ReactFlowJson | null;
    next: ProcessFlowchart;
  } | null>(null);
  const [importPreview, setImportPreview] = useState<{
    previousJson: ReactFlowJson | null;
    previewJson: ReactFlowJson | null;
    warnings: string[];
    importGraph: import("@/lib/import/types").ImportGraph;
    importMeta: import("@/lib/supabase-queries").VisualImportMeta;
    fileName: string;
  } | null>(null);
  const [showMiroPicker, setShowMiroPicker] = useState(false);
  const [viewMode, setViewMode] = useState<"editor" | "versions">("editor");
  const [versionCount, setVersionCount] = useState<number | null>(null);
  const [sharedDraftAvailable, setSharedDraftAvailable] = useState(false);
  const [sharedDraftFromSelf, setSharedDraftFromSelf] = useState(false);
  const [pendingRestoreJson, setPendingRestoreJson] = useState<ReactFlowJson | null>(
    null
  );
  const [openPublishDialog, setOpenPublishDialog] = useState(false);
  const [initialPublishNote, setInitialPublishNote] = useState<string | undefined>(
    undefined
  );
  /** Nó com popover de comentários aberto (Feature B). Independente de seleção. */
  const [commentsForNodeId, setCommentsForNodeId] = useState<string | null>(
    null
  );
  const [commentsAnchor, setCommentsAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [workingTreeSync, setWorkingTreeSync] = useState<{
    json: ReactFlowJson;
    token: number;
  } | null>(null);
  const [flowSyncKey, setFlowSyncKey] = useState(
    () => `${state.id}:${state.version}`
  );
  const [shouldFitViewOnLoad, setShouldFitViewOnLoad] = useState(
    fitViewOnLoadProp
  );

  useEffect(() => {
    if (fitViewOnLoadProp) setShouldFitViewOnLoad(true);
  }, [fitViewOnLoadProp]);

  const openComments = useCallback((nodeId: string) => {
    const el =
      typeof document !== "undefined"
        ? (document.querySelector(
            `.react-flow__node[data-id="${nodeId}"]`
          ) as HTMLElement | null)
        : null;
    if (el) {
      const r = el.getBoundingClientRect();
      setCommentsAnchor({ x: r.right, y: r.top });
    } else {
      setCommentsAnchor(null);
    }
    setCommentsForNodeId(nodeId);
  }, []);

  const closeComments = useCallback(() => {
    setCommentsForNodeId(null);
    setCommentsAnchor(null);
  }, []);

  const isActive = state.status !== "superseded";

  const {
    comments,
    countByNode,
    createComment,
    updateComment,
    deleteComment,
  } = useNodeComments({
    processId,
    flowchartId: state.id,
    enabled: isActive,
  });

  const { lint: bpmLint } = useBpmLintAlerts({
    json: currentJson,
    enabled: isActive,
  });

  const handleJsonChange = useCallback((json: ReactFlowJson) => {
    setCurrentJson(json);
  }, []);

  const handleFieldPatchUpdated = useCallback(
    (patched: ProcessFlowchart) => {
      onUpdated(mergeFlowchartFieldPatch(state, patched));
    },
    [onUpdated, state]
  );

  const handleApplyWorkingTree = useCallback(
    (json: ReactFlowJson) => {
      setCurrentJson(json);
      setWorkingTreeSync({ json, token: Date.now() });
    },
    []
  );

  const isDirty = useMemo(() => {
    if (!currentJson || !state.reactflow_json) return false;
    return hasSemanticDiff(currentJson, state.reactflow_json);
  }, [currentJson, state.reactflow_json]);

  const nextFlowSyncKey = `${state.id}:${state.version}`;
  if (nextFlowSyncKey !== flowSyncKey) {
    setFlowSyncKey(nextFlowSyncKey);
    setCurrentJson(state.reactflow_json);
  }

  const confirmDiscardDirty = useCallback(() => {
    if (!isDirty) return true;
    return window.confirm("Descartar alterações não publicadas?");
  }, [isDirty]);

  const handleRestoreToDraft = useCallback(
    async (version: number, json: ReactFlowJson) => {
      if (!confirmDiscardDirty()) return;
      setPendingRestoreJson(json);
      setViewMode("editor");
      toast.success(`Versão ${version} carregada como rascunho`);
    },
    [confirmDiscardDirty]
  );

  const handlePublishRestore = useCallback(
    async (version: number, json: ReactFlowJson) => {
      if (!confirmDiscardDirty()) return;
      setPendingRestoreJson(json);
      setInitialPublishNote(`Restaurado da v${version}: `);
      setOpenPublishDialog(true);
      setViewMode("editor");
    },
    [confirmDiscardDirty]
  );

  const handleRestoreApplied = useCallback(() => {
    setPendingRestoreJson(null);
  }, []);

  useEffect(() => {
    listFlowchartVersions(processId)
      .then((versions) => setVersionCount(versions.length))
      .catch(() => setVersionCount(0));
  }, [processId, state.version]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getFlowchartDraft(processId), getUser()])
      .then(([draftRes, user]) => {
        if (cancelled) return;
        const draft = draftRes.draft;
        const hasSharedDraft = Boolean(
          draft?.shared &&
            (draft.reactflow_json?.nodes.length ?? 0) > 0
        );
        setSharedDraftAvailable(hasSharedDraft);
        setSharedDraftFromSelf(
          Boolean(hasSharedDraft && draft?.updated_by && user?.id === draft.updated_by)
        );
      })
      .catch(() => {
        if (!cancelled) {
          setSharedDraftAvailable(false);
          setSharedDraftFromSelf(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [processId, state.version]);

  const canViewVersions = (versionCount ?? 0) >= 2;

  const commentsNodeLabel = useMemo(() => {
    if (!commentsForNodeId || !currentJson) return null;
    const node = currentJson.nodes.find((n) => n.id === commentsForNodeId);
    return node?.data.label ?? null;
  }, [commentsForNodeId, currentJson]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <StatusBadge status={state.status} />
          <span className="text-xs text-foursys-text-muted">
            Versão {state.version}
            {state.approved_at && (
              <>
                {" "}
                · {new Date(state.approved_at).toLocaleString("pt-BR")}
              </>
            )}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={!canViewVersions}
            title={
              canViewVersions
                ? "Abrir histórico de versões na tela principal"
                : "Precisa de ao menos 2 versões publicadas"
            }
            onClick={() => setViewMode("versions")}
          >
            <GitCompareArrows className="h-3.5 w-3.5 mr-1" />
            Ver versões
          </Button>
          {state.source_type === "miro" && (
            <MiroOriginBadge source_ref={state.source_ref} />
          )}
          <DocumentsOriginBadge source_ref={state.source_ref} />
          {state.source_type &&
            state.source_type !== "ai" &&
            state.source_type !== "miro" && (
            <Badge variant="outline" className="text-[10px]">
              Origem: {state.source_type}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={!isMiroFeatureEnabled()}
            onClick={() => {
              if (!isMiroFeatureEnabled()) return;
              setShowMiroPicker(true);
            }}
            title={
              isMiroFeatureEnabled()
                ? "Importar frame do Miro"
                : MIRO_FEATURE_DISABLED_MESSAGE
            }
          >
            <Layers className="h-3.5 w-3.5 mr-1" />
            Importar Miro
            <MiroBetaBadge className="ml-1.5" />
          </Button>
          <Button
            size="sm"
            variant={showAiPanel ? "accent" : "outline"}
            onClick={() => setShowAiPanel((v) => !v)}
            title="Abrir Assistente IA (opcional)"
          >
            <Sparkles className="h-3.5 w-3.5 mr-1" />
            Assistente IA
          </Button>
          <ExportMenu
            processId={processId}
            version={state.version}
            reactflowJson={currentJson}
            mermaid={state.mermaid_definition}
          />
        </div>
      </div>

      {sharedDraftAvailable && viewMode === "editor" && (
        <div className="rounded-md border border-blue-500/30 bg-blue-950/20 px-3 py-2 text-sm text-blue-100 flex flex-wrap items-center justify-between gap-2">
          <span>
            {sharedDraftFromSelf
              ? "Rascunho compartilhado salvo. Colegas verão este aviso ao abrir o processo — peça para clicar em Carregar."
              : "Rascunho compartilhado disponível — outro analista salvou alterações não publicadas."}
          </span>
          {!sharedDraftFromSelf && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const { draft } = await getFlowchartDraft(processId);
                if (draft?.reactflow_json) {
                  onUpdated({
                    ...state,
                    reactflow_json: draft.reactflow_json,
                    systems: draft.systems.length ? draft.systems : state.systems,
                  });
                  setSharedDraftAvailable(false);
                  setSharedDraftFromSelf(false);
                  toast.success("Rascunho compartilhado carregado no editor");
                }
              }}
            >
              Carregar
            </Button>
          )}
        </div>
      )}

      <div className="space-y-3">
        {viewMode === "versions" ? (
          <VersionViewPanel
            processId={processId}
            activeVersion={state.version}
            onClose={() => setViewMode("editor")}
            onRestoreToDraft={handleRestoreToDraft}
            onPublishRestore={handlePublishRestore}
          />
        ) : (
          <FlowchartEditor
            key={`flow-editor-${state.id}-${state.version}`}
            processId={processId}
            state={state}
            onUpdated={onUpdated}
            onJsonChange={handleJsonChange}
            commentsCountByNode={countByNode}
            onOpenComments={openComments}
            onCloseComments={closeComments}
            layoutMode="flow"
            restoreJson={pendingRestoreJson}
            baselineJsonOverride={state.reactflow_json}
            onRestoreApplied={handleRestoreApplied}
            openPublishDialog={openPublishDialog}
            initialPublishNote={initialPublishNote}
            onPublishDialogOpenChange={(open) => {
              setOpenPublishDialog(open);
              if (!open) setInitialPublishNote(undefined);
            }}
            workingTreeSync={workingTreeSync}
            fitViewOnLoad={shouldFitViewOnLoad}
            onFitViewApplied={() => {
              setShouldFitViewOnLoad(false);
              onFitViewApplied?.();
            }}
          />
        )}

        <BpmLintPanel lint={bpmLint} />

        <FlowAttributionPanel
          currentJson={currentJson}
          onApplyWorkingTree={handleApplyWorkingTree}
        />

        <ConsolidatedInputEditor
          processId={processId}
          state={state}
          onUpdated={handleFieldPatchUpdated}
        />

        <Card>
          <CardContent className="p-4 space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-foursys-text-muted">
              Sistemas relacionados
            </p>
            <SystemsBadgesEditable
              processId={processId}
              systems={state.systems}
              onUpdated={handleFieldPatchUpdated}
            />
          </CardContent>
        </Card>
      </div>

      <AiAssistantPanel
        processId={processId}
        state={state}
        open={showAiPanel}
        onOpenChange={setShowAiPanel}
        onUpdated={onUpdated}
        onImportPreview={(preview) => {
          setImportPreview({
            previousJson: currentJson,
            previewJson: preview.flowchart.reactflow_json,
            warnings: preview.warnings ?? [],
            importGraph: preview.importGraph,
            importMeta: preview.importMeta,
            fileName: preview.importMeta.fileName,
          });
        }}
        onStageChanged={onStageChanged}
        onAiApplied={(previousJson, next) => {
          // Se canvas anterior estava vazio, aplica direto.
          const previousHadContent = (previousJson?.nodes.length ?? 0) > 0;
          if (!previousHadContent) {
            onUpdated(next);
            return;
          }
          // Caso contrário, abre dialog de preview para o usuário decidir.
          setAiPreview({ previousJson, next });
        }}
      />

      {aiPreview && (
        <AiApplyPreviewDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setAiPreview(null);
          }}
          previousJson={aiPreview.previousJson}
          nextJson={aiPreview.next.reactflow_json}
          onApply={() => {
            onUpdated(aiPreview.next);
            setAiPreview(null);
            toast.success("Sugestão da IA aplicada como nova versão");
          }}
          onDiscard={async () => {
            // Restaura a versão anterior salvando-a in-place sobre a versão
            // ativa atual (que tem o reactflow_json gerado pela IA).
            try {
              if (aiPreview.previousJson) {
                const restored = await saveReactflowJson(
                  processId,
                  aiPreview.previousJson
                );
                onUpdated(restored);
                toast.success("Sugestão da IA descartada — canvas restaurado");
              } else {
                onUpdated(aiPreview.next);
              }
            } catch (err) {
              toast.error(
                err instanceof Error
                  ? err.message
                  : "Falha ao descartar sugestão IA"
              );
              onUpdated(aiPreview.next);
            } finally {
              setAiPreview(null);
            }
          }}
        />
      )}

      {importPreview && (
        <ImportPreviewDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setImportPreview(null);
          }}
          previousJson={importPreview.previousJson}
          nextJson={importPreview.previewJson}
          warnings={importPreview.warnings}
          onApply={async () => {
            try {
              const result = await applyVisualImport(processId, {
                importGraph: importPreview.importGraph,
                fileName: importPreview.fileName,
                importMeta: importPreview.importMeta,
              });
              onUpdated(result.flowchart);
              setShouldFitViewOnLoad(true);
              toast.success("Importação aplicada como nova versão");
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : "Falha ao aplicar importação"
              );
            } finally {
              setImportPreview(null);
            }
          }}
          onDiscard={() => {
            setImportPreview(null);
          }}
        />
      )}

      <NodeCommentPopover
        open={commentsForNodeId !== null}
        onClose={closeComments}
        anchor={commentsAnchor}
        selectedNodeId={commentsForNodeId}
        selectedNodeLabel={commentsNodeLabel}
        comments={comments}
        knownSystems={state.systems}
        onCreate={createComment}
        onUpdate={updateComment}
        onDelete={deleteComment}
      />

      <MiroPicker
        open={showMiroPicker}
        onOpenChange={setShowMiroPicker}
        onImport={async (boardId, frameId) => {
          const { flowchart } = await importMiroFrame(processId, {
            boardId,
            frameId,
            applyAutoLayout: true,
          });
          onUpdated(flowchart);
          onStageChanged?.();
        }}
      />
    </div>
  );
}

function StatusBadge({ status }: { status: FlowchartStatus }) {
  switch (status) {
    case "approved":
      return (
        <Badge variant="success" className="text-xs">
          <CheckCircle2 className="h-3 w-3" />
          Aprovado
        </Badge>
      );
    case "reviewing":
      return (
        <Badge variant="warning" className="text-xs">
          <Sparkles className="h-3 w-3" />
          IA aguardando revisão
        </Badge>
      );
    case "coherent":
      return (
        <Badge variant="info" className="text-xs">
          <Sparkles className="h-3 w-3" />
          IA analisando
        </Badge>
      );
    case "insufficient":
      return (
        <Badge variant="warning" className="text-xs">
          <AlertCircle className="h-3 w-3" />
          IA: inputs incompletos
        </Badge>
      );
    case "superseded":
      return (
        <Badge variant="secondary" className="text-xs">
          <PenLine className="h-3 w-3" />
          Versão arquivada
        </Badge>
      );
    default: {
      const exhaustive: never = status;
      return <span className="hidden">{String(exhaustive)}</span>;
    }
  }
}
