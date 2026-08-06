"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Controls,
  Background,
  BackgroundVariant,
  MiniMap,
  SelectionMode,
  ConnectionMode,
  reconnectEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  useStoreApi,
  type Node,
  type Edge,
  type Connection,
  type NodeChange,
  type EdgeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { scheduleFitViewOnLoad } from "./fit-view-on-load";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NODE_TYPES } from "./node-types";
import { EDGE_TYPES } from "./edge-types";
import { FlowToolbar } from "./toolbar";
import { HelperLinesOverlay } from "./helper-lines";
import { PublishVersionDialog } from "../publish-version-dialog";
import { AutosaveConflictDialog } from "../autosave-conflict-dialog";
import { NODE_PALETTE } from "@/lib/flowchart/node-palette";
import { useFlowDraft } from "@/hooks/use-flow-draft";
import { useFlowHistory } from "@/hooks/use-flow-history";
import { useFlowClipboard } from "@/hooks/use-flow-clipboard";
import { useProximityConnect } from "@/hooks/use-proximity-connect";
import type { AutosaveConflictPayload } from "@/hooks/use-flow-autosave";
import type { FlowSnapshot } from "@/lib/flowchart/flow-history";
import {
  captureFlowSnapshot,
  restoreFlowSnapshot,
} from "@/lib/flowchart/flow-snapshot";
import type { ClipboardEdge, ClipboardNode } from "@/lib/flowchart/flow-clipboard";
import { getFlowchart, publishFlowchartVersion } from "@/lib/supabase-queries";
import { toast } from "sonner";
import { applyDagreLayout } from "@/lib/flowchart/layout-dagre";
import {
  computeHelperLines,
  getSnapPosition,
  type AlignableNode,
  type HelperLinesState,
} from "@/lib/flowchart/helper-lines";
import { defaultMarkerEnd, markerFromPreset } from "@/lib/flowchart/marker-utils";
import { appendHumanEdge } from "@/lib/flowchart/connect-edge";
import {
  CURRENT_REACTFLOW_JSON_VERSION,
  migrateReactFlowJson,
} from "@/lib/flowchart/migrate-reactflow-json";
import {
  buildSwimlaneJson,
  stripLanes,
} from "@/lib/flowchart/swimlane-layout";
import {
  assignParentAtPoint,
  clearParent,
  cloneSubflowSubtree,
  collectDescendantIds,
  findSubflowParentAt,
  nodeAbsoluteCenter,
  nodeAbsolutePosition,
  sortNodesParentsFirst,
  syncSubflowMembership,
} from "@/lib/flowchart/subflow-utils";
import {
  markEdgeReviewed as markEdgeReviewedJson,
  markNodeReviewed as markNodeReviewedJson,
} from "@/lib/flowchart/mark-ai-reviewed";
import {
  toFlowEdge,
  toFlowNode,
  toRfEdges,
  toRfNodes,
} from "@/lib/flowchart/reactflow-serialization";
import {
  EditorActionsProvider,
  startEditingNode,
} from "./editor-actions-context";
import {
  HandleVisibilityProvider,
  useHandleVisibilityPin,
} from "./handle-visibility-context";
import { NodeContextMenu, PaneContextMenu } from "./node-context-menu";
import {
  ActionPropertyPanel,
  type OperationalNodePatch,
} from "./action-property-panel";
import {
  SubprocessPropertyPanel,
  type SubprocessAutomationPatch,
} from "./subprocess-property-panel";
import { OperationalMetricsBar } from "./operational-metrics-bar";
import { computeAutomationGroupAggregate } from "@/lib/flowchart/operational-aggregates";
import { SUBPROCESS_ACCENT_PRESETS } from "@/lib/flowchart/subprocess-visual-style";
import type {
  FlowEdgeData,
  FlowLane,
  FlowNodeData,
  FlowNodeType,
  LayoutMode,
  ProcessFlowchart,
  ReactFlowEdge,
  ReactFlowEdgeType,
  ReactFlowJson,
} from "@/types";

interface CanvasProps {
  processId: string;
  initial: ReactFlowJson;
  /** edit_generation da versão ativa no servidor. */
  initialGeneration?: number;
  /** Número da versão publicada (header «Versão N»). */
  flowchartVersion?: number;
  /** Callback após reload do servidor (atualiza state no pai). */
  onFlowchartReload?: (flowchart: ProcessFlowchart) => void;
  /** Quando a UI quer escutar mudanças (ex.: contar comentários por nó). */
  onJsonChange?: (json: ReactFlowJson) => void;
  /** Acessar mapa de comentários por nó (Feature 02.03). */
  commentsCountByNode?: Record<string, number>;
  /** Seleção atual no canvas (clique simples). */
  onNodeSelect?: (nodeId: string | null) => void;
  /** Abrir popover de comentários do nó (Feature D). */
  onOpenComments?: (nodeId: string) => void;
  /** Fechar popover de comentários (exclusão mútua com detalhes operacionais). */
  onCloseComments?: () => void;
  /** Modo atual (flow / swimlane). 'mindmap' é renderizado por outro componente. */
  layoutMode?: LayoutMode;
  /** Lanes do fluxo (Feature 02.06). */
  lanes?: FlowLane[];
  /** Callback para criar uma nova lane. */
  onAddLane?: () => void;
  /** Após import visual, aplica fitView programático uma vez (D-06). */
  fitViewOnLoad?: boolean;
  /** Callback após fitViewOnLoad executar (reset no pai). */
  onFitViewApplied?: () => void;
  height?: number;
  systems?: string[];
  /** JSON histórico a aplicar ao montar (restauração de versão). */
  restoreJson?: ReactFlowJson | null;
  /** Baseline oficial enquanto canvas edita JSON histórico. */
  baselineJsonOverride?: ReactFlowJson | null;
  onRestoreApplied?: () => void;
  /** Controle externo do dialog de publicação (ex.: restaurar versão). */
  openPublishDialog?: boolean;
  initialPublishNote?: string;
  onPublishDialogOpenChange?: (open: boolean) => void;
  /** Sync working tree from painel Autoria (sem alterar baseline). */
  workingTreeSync?: { json: ReactFlowJson; token: number } | null;
}

type ContextMenuState =
  | { kind: "node"; x: number; y: number; nodeId: string }
  | {
      kind: "pane";
      x: number;
      y: number;
      flowPosition: { x: number; y: number };
    }
  | null;

/**
 * Editor React Flow principal (Feature 02.01).
 *
 * Encapsula:
 *  - `useNodesState` / `useEdgesState` controlados
 *  - Drag-and-drop da paleta (onDrop)
 *  - Conexões clicáveis (`onConnect`)
 *  - Atalhos: Delete remove seleção
 *  - Auto-save via `useFlowAutosave`
 *  - Re-layout via dagre on demand
 *  - MiniMap e Controls
 *  - Modelo de interação (Feature D): middle-click pan, box-select no fundo,
 *    double-click edita, right-click abre menu de contexto.
 */
export function EditorCanvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <HandleVisibilityProvider>
        <CanvasInner {...props} />
      </HandleVisibilityProvider>
    </ReactFlowProvider>
  );
}

function CanvasInner({
  processId,
  initial,
  initialGeneration = 0,
  flowchartVersion = 1,
  onFlowchartReload,
  onJsonChange,
  commentsCountByNode,
  onNodeSelect,
  onOpenComments,
  onCloseComments,
  layoutMode = "flow",
  lanes = [],
  onAddLane,
  height = 560,
  systems = [],
  restoreJson = null,
  baselineJsonOverride = null,
  onRestoreApplied,
  openPublishDialog: openPublishDialogProp,
  initialPublishNote,
  onPublishDialogOpenChange,
  workingTreeSync = null,
  fitViewOnLoad = false,
  onFitViewApplied,
}: CanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasActiveRef = useRef(false);
  const rmbStartRef = useRef<{ x: number; y: number } | null>(null);
  const rmbDragRef = useRef(false);
  const [helperLines, setHelperLines] = useState<HelperLinesState | null>(null);
  const [edgeToolbarId, setEdgeToolbarId] = useState<string | null>(null);
  const [edgeToolbarOffsets, setEdgeToolbarOffsets] = useState<
    Record<string, { dx: number; dy: number }>
  >({});
  const { screenToFlowPosition, fitView, getViewport, setViewport } =
    useReactFlow();
  const storeApi = useStoreApi();
  const middleMouseHeldRef = useRef(false);

  // Quando estiver em swimlane, embrulha o JSON com os containers de lane.
  const effectiveInitial = useMemo<ReactFlowJson>(() => {
    const base = migrateReactFlowJson(stripLanes(initial));
    if (layoutMode === "swimlane") {
      return buildSwimlaneJson({ json: base, lanes });
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutMode, initial.nodes.length, initial.edges.length, lanes.length]);

  const initialNodes = useMemo<Node[]>(
    () => toRfNodes(effectiveInitial.nodes, commentsCountByNode),
    [effectiveInitial.nodes, commentsCountByNode]
  );
  const initialEdges = useMemo<Edge[]>(
    () => toRfEdges(effectiveInitial.edges, effectiveInitial.nodes),
    [effectiveInitial.edges, effectiveInitial.nodes]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);
  const [busy, setBusy] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [draftEnabled, setDraftEnabled] = useState(false);
  const [baselineJson, setBaselineJson] = useState<ReactFlowJson>(() =>
    stripLanes(effectiveInitial)
  );
  const [showPublishDialog, setShowPublishDialog] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [conflictPayload, setConflictPayload] =
    useState<AutosaveConflictPayload | null>(null);
  const [pendingPublishNote, setPendingPublishNote] = useState<string | null>(
    null
  );
  const [propertyPanelNodeId, setPropertyPanelNodeId] = useState<string | null>(
    null
  );
  const [propertyPanelAnchor, setPropertyPanelAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [subprocessPanelNodeId, setSubprocessPanelNodeId] = useState<
    string | null
  >(null);
  const [showTransferAnimationsGlobal, setShowTransferAnimationsGlobal] =
    useState(true);
  const [simpleView, setSimpleView] = useState(false);

  /** Janela de settle 400ms após mount/reload — ignora dirty interno do React Flow (D-07). */
  useEffect(() => {
    setDraftEnabled(false);
    const timer = setTimeout(() => setDraftEnabled(true), 400);
    return () => clearTimeout(timer);
  }, [initialGeneration, initial.nodes.length, initial.edges.length]);

  useEffect(() => {
    if (!fitViewOnLoad) return;
    scheduleFitViewOnLoad(fitView);
    onFitViewApplied?.();
  }, [fitViewOnLoad, fitView, initialGeneration, onFitViewApplied]);

  useEffect(() => {
    setNodes(toRfNodes(effectiveInitial.nodes, commentsCountByNode));
    setEdges(toRfEdges(effectiveInitial.edges, effectiveInitial.nodes));
    setBaselineJson(
      stripLanes(baselineJsonOverride ?? effectiveInitial)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGeneration, initial]);

  useEffect(() => {
    if (!restoreJson) return;
    setNodes(toRfNodes(restoreJson.nodes, commentsCountByNode));
    setEdges(toRfEdges(restoreJson.edges, restoreJson.nodes));
    setBaselineJson(stripLanes(baselineJsonOverride ?? effectiveInitial));
    onRestoreApplied?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoreJson]);

  const applyWorkingTreeJson = useCallback(
    (json: ReactFlowJson) => {
      const pure = stripLanes(json);
      setNodes(toRfNodes(pure.nodes, commentsCountByNode));
      setEdges(toRfEdges(pure.edges, pure.nodes));
    },
    [commentsCountByNode, setNodes, setEdges]
  );

  const getHistorySnapshot = useCallback((): FlowSnapshot => {
    return captureFlowSnapshot(nodes, edges);
  }, [nodes, edges]);

  const applyHistorySnapshot = useCallback(
    (snap: FlowSnapshot) => {
      const restored = restoreFlowSnapshot(snap, commentsCountByNode);
      setNodes(restored.nodes);
      setEdges(restored.edges);
    },
    [setNodes, setEdges, commentsCountByNode]
  );

  const {
    undo,
    redo,
    canUndo,
    canRedo,
    recordSnapshot,
  } = useFlowHistory({
    getSnapshot: getHistorySnapshot,
    applySnapshot: applyHistorySnapshot,
  });

  const getGraphForClipboard = useCallback(
    () => ({
      nodes: nodes as ClipboardNode[],
      edges: edges as ClipboardEdge[],
    }),
    [nodes, edges]
  );

  const handleClipboardPaste = useCallback(
    (pasted: { nodes: ClipboardNode[]; edges: ClipboardEdge[] }) => {
      recordSnapshot(true);
      setNodes((nds) => [
        ...nds.map((n) => ({ ...n, selected: false })),
        ...(pasted.nodes as Node[]),
      ]);
      setEdges((eds) => [...eds, ...(pasted.edges as Edge[])]);
    },
    [recordSnapshot, setNodes, setEdges]
  );

  useFlowClipboard({
    getGraph: getGraphForClipboard,
    onPaste: handleClipboardPaste,
    isActiveRef: canvasActiveRef,
  });

  useEffect(() => {
    if (!workingTreeSync?.json) return;
    applyWorkingTreeJson(workingTreeSync.json);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workingTreeSync?.token]);

  useEffect(() => {
    if (openPublishDialogProp) {
      setShowPublishDialog(true);
    }
  }, [openPublishDialogProp]);

  // Refresh node data quando comments mudam fora do canvas (Feature 02.03).
  useEffect(() => {
    if (!commentsCountByNode) return;
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        data: {
          ...n.data,
          __commentsCount: commentsCountByNode[n.id] ?? 0,
        },
      }))
    );
  }, [commentsCountByNode, setNodes]);

  // Para o auto-save persistimos sempre o JSON "puro" (sem containers de lane).
  const onEdgeToolbarOffsetChange = useCallback(
    (edgeId: string, next: { dx: number; dy: number }) => {
      setEdgeToolbarOffsets((prev) => ({ ...prev, [edgeId]: next }));
    },
    []
  );

  /** Injeta flags de UI só na renderização — não entra no state nem no autosave. */
  const displayEdges = useMemo(
    () =>
      edges.map((e) => {
        const sourceNode = nodes.find((n) => n.id === e.source);
        return {
          ...e,
          data: {
            ...((e.data ?? {}) as Record<string, unknown>),
            __toolbarOpen: edgeToolbarId === e.id,
            __toolbarOffset: edgeToolbarOffsets[e.id] ?? { dx: 0, dy: 0 },
            __setToolbarOffset: onEdgeToolbarOffsetChange,
            __globalTransferAnimations:
              !simpleView && showTransferAnimationsGlobal,
            __simpleView: simpleView,
            __sourceNodeData: sourceNode?.data,
          },
        };
      }),
    [
      edges,
      nodes,
      edgeToolbarId,
      edgeToolbarOffsets,
      onEdgeToolbarOffsetChange,
      showTransferAnimationsGlobal,
      simpleView,
    ]
  );

  /** Injeta __simpleView só na renderização — stripUiEphemeralFields remove no persist. */
  const displayNodes = useMemo(
    () =>
      nodes.map((n) => ({
        ...n,
        data: {
          ...((n.data ?? {}) as Record<string, unknown>),
          __simpleView: simpleView,
        },
      })),
    [nodes, simpleView]
  );

  const currentJson = useMemo<ReactFlowJson>(() => {
    const raw: ReactFlowJson = {
      version: CURRENT_REACTFLOW_JSON_VERSION,
      nodes: nodes.map(toFlowNode),
      edges: edges.map(toFlowEdge),
    };
    return migrateReactFlowJson(stripLanes(raw));
  }, [nodes, edges]);

  const selectedNodeIds = useMemo(
    () => nodes.filter((n) => n.selected).map((n) => n.id),
    [nodes]
  );

  useEffect(() => {
    onJsonChange?.(currentJson);
  }, [currentJson, onJsonChange]);

  const {
    isDirty,
    status: draftStatus,
    statusLabel: draftStatusLabel,
    saveLocal,
    saveShared,
    clearDraft,
    cancelDebounce,
    showLocalDraftPrompt,
    restoreLocalDraft,
    dismissLocalDraftPrompt,
  } = useFlowDraft({
    processId,
    json: currentJson,
    baselineJson,
    flowchartVersion,
    systems,
    enabled: draftEnabled,
    debounceMs: 2000,
  });

  const handleRestoreLocalDraft = useCallback(() => {
    const stored = restoreLocalDraft();
    if (!stored?.json) return;
    setNodes(toRfNodes(stored.json.nodes, commentsCountByNode));
    setEdges(toRfEdges(stored.json.edges, stored.json.nodes));
    dismissLocalDraftPrompt();
  }, [
    restoreLocalDraft,
    commentsCountByNode,
    setNodes,
    setEdges,
    dismissLocalDraftPrompt,
  ]);

  const handleDiscardLocalDraft = useCallback(() => {
    clearDraft();
    dismissLocalDraftPrompt();
  }, [clearDraft, dismissLocalDraftPrompt]);

  const handleSaveLocal = useCallback(() => {
    saveLocal();
    toast.success("Rascunho salvo localmente", {
      description: new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
  }, [saveLocal]);

  const handleSaveShared = useCallback(async () => {
    try {
      await saveShared();
      toast.success("Rascunho compartilhado com a equipe", {
        description:
          "Colegas verão um aviso azul ao abrir este processo — peça para clicar em Carregar.",
      });
    } catch {
      toast.error("Não foi possível compartilhar o rascunho");
    }
  }, [saveShared]);

  const runPublish = useCallback(
    async (note: string, generation?: number) => {
      if (!currentJson) return;
      setPublishing(true);
      try {
        const next = await publishFlowchartVersion(processId, {
          reactflow_json: currentJson,
          systems,
          version_change_note: note,
          expected_generation: generation ?? initialGeneration,
        });
        cancelDebounce();
        clearDraft();
        const publishedJson = next.reactflow_json ?? currentJson;
        setBaselineJson(stripLanes(publishedJson));
        setConflictPayload(null);
        setPendingPublishNote(null);
        setShowPublishDialog(false);
        onPublishDialogOpenChange?.(false);
        onFlowchartReload?.(next);
        toast.success(`Versão ${next.version} publicada`, {
          description:
            note.slice(0, 80) + (note.length > 80 ? "…" : ""),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes("→ 409:")) {
          try {
            const bodyText = message.split("→ 409: ")[1] ?? "{}";
            const payload = JSON.parse(bodyText) as AutosaveConflictPayload;
            setConflictPayload(payload);
            setPendingPublishNote(note);
          } catch {
            console.error("[EditorCanvas] publish conflict parse", err);
          }
        } else {
          console.error("[EditorCanvas] publish", err);
          toast.error("Falha ao publicar versão");
        }
      } finally {
        setPublishing(false);
      }
    },
    [
      currentJson,
      processId,
      systems,
      initialGeneration,
      cancelDebounce,
      clearDraft,
      onFlowchartReload,
      onPublishDialogOpenChange,
    ]
  );

  const handlePublishConfirm = useCallback(
    async (note: string) => {
      await runPublish(note);
    },
    [runPublish]
  );

  const handleReloadFromServer = useCallback(async () => {
    try {
      const flowchart = await getFlowchart(processId);
      if (flowchart) {
        onFlowchartReload?.(flowchart);
        setConflictPayload(null);
        setPendingPublishNote(null);
      }
    } catch (err) {
      console.error("[EditorCanvas] reload após conflito", err);
    }
  }, [processId, onFlowchartReload]);

  const handleKeepMineOnPublish = useCallback(async () => {
    if (
      conflictPayload?.current_generation === undefined ||
      !pendingPublishNote
    ) {
      return;
    }
    setConflictPayload(null);
    await runPublish(pendingPublishNote, conflictPayload.current_generation);
  }, [conflictPayload, pendingPublishNote, runPublish]);

  const onConnect = useCallback(
    (connection: Connection) => {
      recordSnapshot(true);
      setEdges((eds) =>
        appendHumanEdge(eds as unknown as ReactFlowEdge[], connection) as unknown as Edge[]
      );
    },
    [setEdges, recordSnapshot]
  );

  const proximity = useProximityConnect({
    nodes,
    edges,
    onConnect,
    enabled: false,
    screenToFlowPosition,
  });

  const { pinNode, unpinNode } = useHandleVisibilityPin();

  const handleConnectStart = useCallback(
    (_event: MouseEvent | TouchEvent, params: { nodeId: string | null }) => {
      if (params.nodeId) {
        pinNode(params.nodeId);
      }
    },
    [pinNode]
  );

  const handleConnectEnd = useCallback(() => {
    unpinNode();
  }, [unpinNode]);

  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      if (!newConnection.source || !newConnection.target) {
        toast.error(
          "Não foi possível atualizar a conexão — tente novamente ou recarregue a página."
        );
        return;
      }
      try {
        recordSnapshot(true);
        setEdges((eds) =>
          reconnectEdge(oldEdge, newConnection, eds, { shouldReplaceId: false })
        );
      } catch (err) {
        console.error("[EditorCanvas] onReconnect", err);
        toast.error(
          "Não foi possível atualizar a conexão — tente novamente ou recarregue a página."
        );
      }
    },
    [setEdges, recordSnapshot]
  );

  const onDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData("application/reactflow");
      if (!raw) return;
      const type = raw as FlowNodeType;
      const palette = NODE_PALETTE[type];
      if (!palette) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const id = `n-${Date.now()}`;
      const data: FlowNodeData = {
        label: palette.defaultLabel,
        source: "human",
      };
      const node: Node = {
        id,
        type,
        position,
        data: data as unknown as Record<string, unknown>,
        ...(type === "subprocess"
          ? { width: 420, height: 300, zIndex: 0 }
          : {}),
      };
      recordSnapshot(true);
      setNodes((nds) => nds.concat(node));
    },
    [screenToFlowPosition, setNodes, recordSnapshot]
  );

  const deleteSelection = useCallback(() => {
    recordSnapshot(true);
    setNodes((nds) => {
      const toRemove = new Set<string>();
      const flowNodes = nds.map(toFlowNode);
      for (const n of nds) {
        if (!n.selected) continue;
        toRemove.add(n.id);
        if (n.type === "subprocess") {
          for (const id of collectDescendantIds(n.id, flowNodes)) {
            toRemove.add(id);
          }
        }
      }
      setEdges((eds) =>
        eds.filter(
          (e) =>
            !e.selected &&
            !toRemove.has(e.source) &&
            !toRemove.has(e.target)
        )
      );
      return nds.filter((n) => !toRemove.has(n.id));
    });
  }, [setNodes, setEdges, recordSnapshot]);

  const handleBeforeDelete = useCallback(async () => {
    recordSnapshot(true);
    return true;
  }, [recordSnapshot]);

  const removeNode = useCallback(
    (nodeId: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) =>
        eds.filter((e) => e.source !== nodeId && e.target !== nodeId)
      );
    },
    [setNodes, setEdges]
  );

  const duplicateNode = useCallback(
    (nodeId: string) => {
      recordSnapshot(true);
      setNodes((nds) => {
        const original = nds.find((n) => n.id === nodeId);
        if (!original) return nds;

        if (original.type === "subprocess") {
          const flowNodes = nds.map(toFlowNode);
          const flowEdges = edges.map(toFlowEdge);
          const { nodes: clonedNodes, edges: clonedEdges } = cloneSubflowSubtree(
            nodeId,
            flowNodes,
            flowEdges
          );
          const rootClone = clonedNodes.find(
            (n) => !n.parentNode && !n.parentId
          );
          const offsetCloned = clonedNodes.map((n) =>
            n.id === rootClone?.id
              ? {
                  ...n,
                  position: {
                    x: n.position.x + 24,
                    y: n.position.y + 24,
                  },
                }
              : n
          );
          setEdges((eds) => [
            ...eds,
            ...(toRfEdges(clonedEdges) as Edge[]),
          ]);
          const merged = sortNodesParentsFirst([
            ...nds.map(toFlowNode),
            ...offsetCloned,
          ]);
          return toRfNodes(merged, commentsCountByNode) as Node[];
        }

        const newId = `n-${Date.now()}`;
        const cloned: Node = {
          ...original,
          id: newId,
          selected: false,
          position: {
            x: original.position.x + 40,
            y: original.position.y + 40,
          },
        };
        return [...nds, cloned];
      });
    },
    [setNodes, setEdges, edges, recordSnapshot, commentsCountByNode]
  );

  const changeNodeType = useCallback(
    (nodeId: string, next: FlowNodeType) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id !== nodeId) return n;
          return { ...n, type: next };
        })
      );
    },
    [setNodes]
  );

  /* ------------------------------------------------------------------ */
  /* Feature I — ações de edge expostas via EditorActionsContext.       */
  /* ------------------------------------------------------------------ */
  const removeEdge = useCallback(
    (edgeId: string) => {
      setEdgeToolbarOffsets((prev) => {
        const next = { ...prev };
        delete next[edgeId];
        return next;
      });
      setEdgeToolbarId((id) => (id === edgeId ? null : id));
      setEdges((eds) => eds.filter((e) => e.id !== edgeId));
    },
    [setEdges]
  );

  const changeEdgeType = useCallback(
    (edgeId: string, nextType: ReactFlowEdgeType) => {
      setEdges((eds) =>
        eds.map((e) => (e.id === edgeId ? { ...e, type: nextType } : e))
      );
    },
    [setEdges]
  );

  const toggleEdgeKind = useCallback(
    (edgeId: string) => {
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          const current = (e.data as FlowEdgeData | undefined) ?? {
            source: "human",
            kind: "default",
          };
          const nextKind: FlowEdgeData["kind"] =
            current.kind === "exception" ? "default" : "exception";
          const nextData: FlowEdgeData = {
            ...current,
            kind: nextKind,
            source: current.source === "ai-generated" ? "human" : current.source,
          };
          return {
            ...e,
            data: nextData as unknown as Record<string, unknown>,
            style:
              nextKind === "exception"
                ? {
                    stroke: "var(--flow-edge-exception)",
                    strokeDasharray: "5 5",
                  }
                : { stroke: "var(--flow-edge-default)" },
          };
        })
      );
    },
    [setEdges]
  );

  const setEdgeLabel = useCallback(
    (edgeId: string, label: string) => {
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          const current = (e.data as FlowEdgeData | undefined) ?? {
            source: "human",
            kind: "default",
          };
          const nextData: FlowEdgeData = {
            ...current,
            label: label || undefined,
            source: current.source === "ai-generated" ? "human" : current.source,
          };
          return {
            ...e,
            label: label || undefined,
            data: nextData as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [setEdges]
  );

  const setEdgeMarker = useCallback(
    (
      edgeId: string,
      preset: "arrow" | "arrowclosed" | "none",
      size = 16,
      colorMode: "inherit" | "neutral" = "inherit"
    ) => {
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          if (preset === "none") {
            return { ...e, markerEnd: undefined };
          }
          const marker = markerFromPreset(preset, size);
          if (marker && colorMode === "neutral") {
            marker.color = "#8b95a8";
          }
          return { ...e, markerEnd: marker };
        })
      );
    },
    [setEdges]
  );

  const setEdgeControlPoints = useCallback(
    (edgeId: string, controlPoints: Array<{ x: number; y: number }>) => {
      recordSnapshot(true);
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          const current = (e.data as FlowEdgeData | undefined) ?? {
            source: "human",
            kind: "default",
          };
          const nextData: FlowEdgeData = {
            ...current,
            controlPoints,
            edgePathMode: "custom",
            source:
              current.source === "ai-generated" ? "human" : current.source,
          };
          return {
            ...e,
            data: nextData as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [setEdges, recordSnapshot]
  );

  const setEdgeLabelOffset = useCallback(
    (edgeId: string, offset: { x: number; y: number }) => {
      recordSnapshot(true);
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          const current = (e.data as FlowEdgeData | undefined) ?? {
            source: "human",
            kind: "default",
          };
          const nextData: FlowEdgeData = {
            ...current,
            labelOffset: offset,
            source:
              current.source === "ai-generated" ? "human" : current.source,
          };
          return {
            ...e,
            data: nextData as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [setEdges, recordSnapshot]
  );

  const setEdgeTransferFrequency = useCallback(
    (edgeId: string, frequency: FlowEdgeData["transfer_frequency"] | null) => {
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          const current = (e.data as FlowEdgeData | undefined) ?? {
            source: "human",
            kind: "default",
          };
          const nextData: FlowEdgeData = {
            ...current,
            source:
              current.source === "ai-generated" ? "human" : current.source,
          };
          if (frequency) {
            nextData.transfer_frequency = frequency;
          } else {
            delete nextData.transfer_frequency;
          }
          return {
            ...e,
            data: nextData as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [setEdges]
  );

  const toAlignableNode = useCallback(
    (node: Node): AlignableNode => {
      const internal = storeApi.getState().nodeLookup.get(node.id);
      const measured =
        internal?.measured ??
        (node as Node & { measured?: { width?: number; height?: number } })
          .measured;
      const width =
        measured?.width ??
        (typeof node.width === "number" ? node.width : undefined) ??
        (typeof internal?.width === "number" ? internal.width : undefined) ??
        (typeof internal?.initialWidth === "number"
          ? internal.initialWidth
          : undefined);
      const height =
        measured?.height ??
        (typeof node.height === "number" ? node.height : undefined) ??
        (typeof internal?.height === "number" ? internal.height : undefined) ??
        (typeof internal?.initialHeight === "number"
          ? internal.initialHeight
          : undefined);
      return {
        id: node.id,
        type: node.type,
        position: node.position,
        width,
        height,
      };
    },
    [storeApi]
  );

  const applySnapFromLines = useCallback(
    (node: Node, lines: HelperLinesState) => {
      const snap = getSnapPosition(toAlignableNode(node), lines);
      if (!snap) return;
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id !== node.id) return n;
          const nx = snap.x ?? n.position.x;
          const ny = snap.y ?? n.position.y;
          if (nx === n.position.x && ny === n.position.y) return n;
          return { ...n, position: { x: nx, y: ny } };
        })
      );
    },
    [setNodes, toAlignableNode]
  );

  const addNodeAt = useCallback(
    (type: FlowNodeType, position: { x: number; y: number }) => {
      const palette = NODE_PALETTE[type];
      if (!palette) return;
      const id = `n-${Date.now()}`;
      const data: FlowNodeData = {
        label: palette.defaultLabel,
        source: "human",
      };
      const node: Node = {
        id,
        type,
        position,
        data: data as unknown as Record<string, unknown>,
        ...(type === "subprocess"
          ? { width: 420, height: 300, zIndex: 0 }
          : {}),
      };
      recordSnapshot(true);
      setNodes((nds) => nds.concat(node));
    },
    [setNodes, recordSnapshot]
  );

  const autoLayout = useCallback(() => {
    setBusy(true);
    try {
      // Usa dimensões medidas pelo React Flow (`measured`) se disponíveis,
      // senão o `width/height` salvo via NodeResizer (Feature E.1).
      const layoutInput = nodes.map((n) => {
        const flow = toFlowNode(n);
        const measured = (n as Node & {
          measured?: { width?: number; height?: number };
        }).measured;
        return {
          ...flow,
          width:
            typeof flow.width === "number"
              ? flow.width
              : measured?.width,
          height:
            typeof flow.height === "number"
              ? flow.height
              : measured?.height,
        };
      });
      const layoutedNodes = applyDagreLayout(
        layoutInput,
        edges.map(toFlowEdge),
        { direction: "LR" }
      );
      setNodes((prev) =>
        prev.map((n) => {
          const found = layoutedNodes.find((x) => x.id === n.id);
          return found ? { ...n, position: found.position } : n;
        })
      );
    } finally {
      setBusy(false);
    }
  }, [nodes, edges, setNodes]);

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChange(changes);
    },
    [onNodesChange]
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      onEdgesChange(changes);
    },
    [onEdgesChange]
  );

  /**
   * Quando o usuário solta um nó dentro de uma lane (parentNode = lane-xxx),
   * promove `data.area_id` para o area_id correspondente. Feature 02.06.
   */
  const handleNodeDragStopSwimlane = useCallback(
    (_event: unknown, node: Node) => {
      if (layoutMode !== "swimlane") return;
      const parentId = (node as Node & { parentId?: string }).parentId;
      if (!parentId) return;
      const laneId = parentId.startsWith("lane-")
        ? parentId.slice("lane-".length)
        : parentId;
      const lane = lanes.find((l) => l.id === laneId);
      if (!lane) return;
      recordSnapshot(true);
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== node.id) return n;
          const data = n.data as unknown as FlowNodeData;
          if (data.area_id === lane.area_id) return n;
          return {
            ...n,
            data: {
              ...data,
              area_id: lane.area_id ?? null,
              source:
                data.source === "ai-generated" ? "human" : data.source,
            } as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [layoutMode, lanes, setNodes, recordSnapshot]
  );

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const handleNodeDragStart = useCallback(
    () => {
      setHelperLines(null);
      recordSnapshot(true);
      closeContextMenu();
    },
    [recordSnapshot, closeContextMenu]
  );

  const handleNodeDragStopFlow = useCallback(
    (_event: ReactMouseEvent, node: Node) => {
      if (layoutMode !== "flow") return;
      if (node.type === "lane") return;

      const flowNodes = nodes.map(toFlowNode);

      if (node.type === "subprocess") {
        const { nodes: synced, changed } = syncSubflowMembership(
          flowNodes,
          node.id
        );
        if (!changed) return;
        recordSnapshot(true);
        setNodes(
          toRfNodes(synced, commentsCountByNode) as Node[]
        );
        return;
      }

      const current = flowNodes.find((n) => n.id === node.id);
      if (!current) return;

      const absCenter = nodeAbsoluteCenter(current, flowNodes);
      const parent = findSubflowParentAt(absCenter, flowNodes, node.id);
      const currentParentId = current.parentNode ?? current.parentId;

      let updated = flowNodes;
      let changed = false;

      if (parent) {
        updated = flowNodes.map((n) =>
          n.id === node.id ? assignParentAtPoint(n, parent, absCenter) : n
        );
        changed = true;
      } else if (currentParentId) {
        const parentNode = flowNodes.find((n) => n.id === currentParentId);
        if (parentNode) {
          const parentAbs = nodeAbsolutePosition(parentNode, flowNodes);
          updated = flowNodes.map((n) =>
            n.id === node.id ? clearParent(n, parentAbs) : n
          );
          changed = true;
        }
      }

      if (!changed) return;
      recordSnapshot(true);
      setNodes(
        toRfNodes(sortNodesParentsFirst(updated), commentsCountByNode) as Node[]
      );
    },
    [
      layoutMode,
      nodes,
      setNodes,
      recordSnapshot,
      commentsCountByNode,
    ]
  );

  const handleNodeDrag = useCallback(
    (event: ReactMouseEvent, node: Node) => {
      proximity.onNodeDrag(event, node, nodes);
      if (event.shiftKey) {
        setHelperLines(null);
        return;
      }
      const others = nodes
        .filter((n) => n.id !== node.id)
        .map(toAlignableNode);
      const dragged = toAlignableNode(node);
      const lines = computeHelperLines(dragged, others);
      setHelperLines(lines);
      applySnapFromLines(node, lines);
    },
    [proximity, nodes, toAlignableNode, applySnapFromLines]
  );

  const handleNodeDragStop = useCallback(
    (event: ReactMouseEvent, node: Node) => {
      proximity.onNodeDragStop(event, node, nodes);
      if (!event.shiftKey) {
        const others = nodes
          .filter((n) => n.id !== node.id)
          .map(toAlignableNode);
        const lines = computeHelperLines(toAlignableNode(node), others);
        applySnapFromLines(node, lines);
      }
      setHelperLines(null);
      handleNodeDragStopFlow(event, node);
      handleNodeDragStopSwimlane(event, node);
    },
    [
      proximity,
      nodes,
      toAlignableNode,
      applySnapFromLines,
      handleNodeDragStopFlow,
      handleNodeDragStopSwimlane,
    ]
  );

  // Atalho Delete / Backspace
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
      if (target?.closest(".ProseMirror")) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelection();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleteSelection]);

  const anchorForNode = useCallback((nodeId: string) => {
    const el =
      typeof document !== "undefined"
        ? (document.querySelector(
            `.react-flow__node[data-id="${nodeId}"]`
          ) as HTMLElement | null)
        : null;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.right, y: r.top };
  }, []);

  const openCommentsForNode = useCallback(
    (nodeId: string) => {
      setPropertyPanelNodeId(null);
      setPropertyPanelAnchor(null);
      onOpenComments?.(nodeId);
    },
    [onOpenComments]
  );

  const openNodeProperties = useCallback(
    (nodeId: string) => {
      setSubprocessPanelNodeId(null);
      onCloseComments?.();
      setPropertyPanelAnchor(anchorForNode(nodeId));
      setPropertyPanelNodeId(nodeId);
    },
    [anchorForNode, onCloseComments]
  );

  const openSubprocessProperties = useCallback((nodeId: string) => {
    setPropertyPanelNodeId(null);
    setPropertyPanelAnchor(null);
    setSubprocessPanelNodeId(nodeId);
  }, []);

  const propertyPanelNode = useMemo(
    () =>
      propertyPanelNodeId
        ? nodes.find((n) => n.id === propertyPanelNodeId)
        : null,
    [nodes, propertyPanelNodeId]
  );

  const subprocessPanelNode = useMemo(
    () =>
      subprocessPanelNodeId
        ? nodes.find((n) => n.id === subprocessPanelNodeId)
        : null,
    [nodes, subprocessPanelNodeId]
  );

  const subprocessPanelMetrics = useMemo(() => {
    if (!subprocessPanelNodeId) return null;
    const json: ReactFlowJson = {
      version: CURRENT_REACTFLOW_JSON_VERSION,
      nodes: nodes.map((n) => toFlowNode(n)),
      edges: edges.map((e) => toFlowEdge(e)),
    };
    return computeAutomationGroupAggregate(json, subprocessPanelNodeId);
  }, [subprocessPanelNodeId, nodes, edges]);

  const saveOperationalNode = useCallback(
    (nodeId: string, patch: OperationalNodePatch) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== nodeId) return n;
          const existing = n.data as unknown as FlowNodeData;
          const merged: FlowNodeData = {
            ...existing,
            source:
              existing.source === "ai-generated" ? "human" : existing.source,
          };
          if (patch.duration_minutes !== undefined) {
            merged.duration_minutes = patch.duration_minutes;
          } else {
            delete merged.duration_minutes;
          }
          if (patch.sla_minutes !== undefined) {
            merged.sla_minutes = patch.sla_minutes;
          } else {
            delete merged.sla_minutes;
          }
          if (patch.responsible_ids !== undefined) {
            merged.responsible_ids =
              patch.responsible_ids.length > 0
                ? patch.responsible_ids
                : undefined;
          }
          if (patch.system_ids !== undefined) {
            merged.system_ids =
              patch.system_ids.length > 0 ? patch.system_ids : undefined;
          }
          if (patch.responsavel !== undefined) {
            merged.responsavel = patch.responsavel;
          } else if (patch.responsible_ids?.length === 0) {
            delete merged.responsavel;
          }
          if (patch.systems !== undefined) {
            merged.systems = patch.systems;
          } else if (patch.system_ids?.length === 0) {
            delete merged.systems;
          }
          if (patch.show_transfer_animations !== undefined) {
            merged.show_transfer_animations = patch.show_transfer_animations;
          }
          return {
            ...n,
            data: merged as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [setNodes]
  );

  const saveSubprocessAutomation = useCallback(
    (nodeId: string, patch: SubprocessAutomationPatch) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== nodeId) return n;
          const existing = n.data as unknown as FlowNodeData;
          return {
            ...n,
            data: {
              ...existing,
              automation_group: patch.automation_group,
              source:
                existing.source === "ai-generated" ? "human" : existing.source,
            } as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [setNodes]
  );

  const setSubprocessAccentColor = useCallback(
    (nodeId: string, accentColor: string | undefined) => {
      const isAllowedPreset =
        accentColor === undefined ||
        SUBPROCESS_ACCENT_PRESETS.some((preset) => preset.hex === accentColor);
      if (!isAllowedPreset) return;

      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== nodeId || n.type !== "subprocess") return n;
          const existing = n.data as unknown as FlowNodeData;
          const nextData: FlowNodeData = {
            ...existing,
            source:
              existing.source === "ai-generated" ? "human" : existing.source,
          };

          if (accentColor) {
            nextData.accent_color = accentColor;
          } else {
            delete nextData.accent_color;
          }

          return {
            ...n,
            data: nextData as unknown as Record<string, unknown>,
          };
        })
      );
    },
    [setNodes]
  );

  const handleNodeContextMenu = useCallback(
    (event: ReactMouseEvent, node: Node) => {
      event.preventDefault();
      if (node.type === "lane") return;
      if (rmbDragRef.current) return;
      setContextMenu({
        kind: "node",
        x: event.clientX,
        y: event.clientY,
        nodeId: node.id,
      });
    },
    []
  );

  const handlePaneContextMenu = useCallback(
    (event: ReactMouseEvent | MouseEvent) => {
      event.preventDefault();
      if (rmbDragRef.current) return;
      const flowPosition = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      setContextMenu({
        kind: "pane",
        x: event.clientX,
        y: event.clientY,
        flowPosition,
      });
    },
    [screenToFlowPosition]
  );

  /** Suprime menu de contexto durante drag RMB (threshold 5px — INTR-02). */
  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if ((e.buttons & 2) === 0 || !rmbStartRef.current) return;
      const dx = e.clientX - rmbStartRef.current.x;
      const dy = e.clientY - rmbStartRef.current.y;
      if (Math.hypot(dx, dy) > 5) {
        rmbDragRef.current = true;
      }
    }
    function onMouseUp() {
      window.setTimeout(() => {
        rmbDragRef.current = false;
        rmbStartRef.current = null;
      }, 0);
    }
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const markNodeReviewed = useCallback(
    (nodeId: string) => {
      applyWorkingTreeJson(markNodeReviewedJson(currentJson, nodeId));
      closeContextMenu();
    },
    [applyWorkingTreeJson, currentJson, closeContextMenu]
  );

  const markEdgeReviewed = useCallback(
    (edgeId: string) => {
      applyWorkingTreeJson(markEdgeReviewedJson(currentJson, edgeId));
    },
    [applyWorkingTreeJson, currentJson]
  );

  /**
   * Pan interativo: middle/RMB drag via React Flow; scroll-pan só com botão do meio.
   * Wheel listener só no wrapper (nunca global) para não bloquear scroll da página.
   */
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const panScrollSpeed = 0.8;
    let panScrollTimeout: ReturnType<typeof setTimeout> | undefined;
    let wheelListenerActive = false;

    const panFromWheel = (event: WheelEvent) => {
      const viewport = getViewport();
      const deltaNormalize = event.deltaMode === 1 ? 20 : 1;
      const deltaX = event.deltaX * deltaNormalize;
      const deltaY = event.deltaY * deltaNormalize;

      setViewport({
        x: viewport.x - (deltaX / viewport.zoom) * panScrollSpeed,
        y: viewport.y - (deltaY / viewport.zoom) * panScrollSpeed,
        zoom: viewport.zoom,
      });

      wrapper.classList.add("is-middle-panning");
      clearTimeout(panScrollTimeout);
      panScrollTimeout = setTimeout(() => {
        if (!middleMouseHeldRef.current) {
          wrapper.classList.remove("is-middle-panning");
        }
      }, 150);
    };

    const onWheelWhileMiddle = (event: WheelEvent) => {
      if (!middleMouseHeldRef.current) return;
      event.preventDefault();
      panFromWheel(event);
    };

    const attachWheelPan = () => {
      if (wheelListenerActive) return;
      wheelListenerActive = true;
      wrapper.addEventListener("wheel", onWheelWhileMiddle, {
        capture: true,
        passive: false,
      });
    };

    const detachWheelPan = () => {
      if (!wheelListenerActive) return;
      wheelListenerActive = false;
      wrapper.removeEventListener("wheel", onWheelWhileMiddle, { capture: true });
    };

    const releaseMiddlePan = () => {
      middleMouseHeldRef.current = false;
      wrapper.classList.remove("is-middle-panning");
      detachWheelPan();
      clearTimeout(panScrollTimeout);
    };

    const engageMiddlePan = () => {
      middleMouseHeldRef.current = true;
      wrapper.classList.add("is-middle-panning");
      attachWheelPan();
    };

    const onMouseDownCapture = (event: MouseEvent) => {
      if (!(event.target instanceof globalThis.Node) || !wrapper.contains(event.target)) return;
      if (event.button !== 1 && event.button !== 2) return;

      event.preventDefault();

      if (event.button === 1) {
        engageMiddlePan();
      } else {
        rmbStartRef.current = { x: event.clientX, y: event.clientY };
        rmbDragRef.current = false;
        wrapper.classList.add("is-panning");
      }
    };

    /** Usa `event.buttons` — mais confiável que `event.button` no mouseup (Windows). */
    const syncPointerButtons = (event: MouseEvent) => {
      if ((event.buttons & 4) === 0 && middleMouseHeldRef.current) {
        releaseMiddlePan();
      }
      if ((event.buttons & 2) === 0) {
        wrapper.classList.remove("is-panning");
      }
    };

    wrapper.addEventListener("mousedown", onMouseDownCapture, { capture: true });
    window.addEventListener("mouseup", syncPointerButtons);
    window.addEventListener("mousemove", syncPointerButtons);
    window.addEventListener("blur", releaseMiddlePan);

    return () => {
      releaseMiddlePan();
      wrapper.removeEventListener("mousedown", onMouseDownCapture, { capture: true });
      window.removeEventListener("mouseup", syncPointerButtons);
      window.removeEventListener("mousemove", syncPointerButtons);
      window.removeEventListener("blur", releaseMiddlePan);
    };
  }, [getViewport, setViewport]);

  const handleViewportMoveStart = useCallback(
    (event: MouseEvent | TouchEvent | null) => {
      const wrapper = wrapperRef.current;
      if (!wrapper || !event || !("button" in event)) return;
      if (event.button === 1) {
        wrapper.classList.add("is-middle-panning");
      } else if (event.button === 2) {
        wrapper.classList.add("is-panning");
      }
    },
    []
  );

  const handleViewportMoveEnd = useCallback(() => {
    wrapperRef.current?.classList.remove("is-panning");
  }, []);

  return (
    <EditorActionsProvider
      openComments={openCommentsForNode}
      openNodeProperties={openNodeProperties}
      openSubprocessProperties={openSubprocessProperties}
      duplicateNode={duplicateNode}
      removeNode={removeNode}
      changeNodeType={changeNodeType}
      removeEdge={removeEdge}
      changeEdgeType={changeEdgeType}
      toggleEdgeKind={toggleEdgeKind}
      setEdgeLabel={setEdgeLabel}
      setEdgeMarker={setEdgeMarker}
      setEdgeControlPoints={setEdgeControlPoints}
      setEdgeLabelOffset={setEdgeLabelOffset}
      setEdgeTransferFrequency={setEdgeTransferFrequency}
      markNodeReviewed={markNodeReviewed}
      markEdgeReviewed={markEdgeReviewed}
      applyWorkingTreeJson={applyWorkingTreeJson}
    >
      <Card className="overflow-hidden p-3">
        <div className="flex gap-3 h-full" style={{ height }}>
          <div className="h-full shrink-0">
            <FlowToolbar
            onAutoLayout={autoLayout}
            onDeleteSelection={deleteSelection}
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
            busy={busy}
            isDirty={isDirty}
            draftStatusLabel={draftStatusLabel}
            draftSaving={draftStatus === "saving"}
            publishing={publishing}
            onSaveDraft={handleSaveLocal}
            onShareDraft={handleSaveShared}
            onPublish={() => setShowPublishDialog(true)}
            onAddLane={layoutMode === "swimlane" ? onAddLane : undefined}
          />
          </div>
          <div className="flex flex-col flex-1 min-w-0">
            <OperationalMetricsBar
              json={currentJson}
              selectedNodeIds={selectedNodeIds}
              simpleView={simpleView}
              onToggleSimpleView={setSimpleView}
              showTransferAnimations={showTransferAnimationsGlobal}
              onToggleTransferAnimations={setShowTransferAnimationsGlobal}
              animationsDisabled={simpleView}
            />
            <div
            ref={wrapperRef}
            className="flex-1 min-h-0 rounded-md overflow-hidden border border-white/8 cursor-grab"
            onDrop={onDrop}
            onDragOver={onDragOver}
            onMouseEnter={() => {
              canvasActiveRef.current = true;
            }}
            onMouseLeave={() => {
              canvasActiveRef.current = false;
            }}
            style={{
              backgroundColor: "var(--flow-canvas-bg)",
              overscrollBehavior: "contain",
            }}
          >
            <ReactFlow
              nodes={displayNodes}
              edges={displayEdges}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={onConnect}
              onConnectStart={handleConnectStart}
              onConnectEnd={handleConnectEnd}
              onReconnect={onReconnect}
              edgesReconnectable
              reconnectRadius={12}
              onBeforeDelete={handleBeforeDelete}
              onNodeClick={(_, node) => {
                setEdgeToolbarId(null);
                if (node.type !== "lane") onNodeSelect?.(node.id);
              }}
              onEdgeDoubleClick={(_, edge) => setEdgeToolbarId(edge.id)}
              onPaneClick={() => {
                setEdgeToolbarId(null);
                onNodeSelect?.(null);
                closeContextMenu();
                setHelperLines(null);
              }}
              connectionMode={ConnectionMode.Loose}
              connectOnClick={false}
              onMove={closeContextMenu}
              onMoveStart={handleViewportMoveStart}
              onMoveEnd={handleViewportMoveEnd}
              onNodeContextMenu={handleNodeContextMenu}
              onPaneContextMenu={handlePaneContextMenu}
              onNodeDragStart={handleNodeDragStart}
              onNodeDrag={handleNodeDrag}
              onNodeDragStop={handleNodeDragStop}
              nodeTypes={NODE_TYPES}
              edgeTypes={EDGE_TYPES}
              defaultEdgeOptions={{
                type: "smoothstep",
                markerEnd: defaultMarkerEnd(),
                style: { stroke: "var(--flow-edge-default)" },
              }}
              fitView
              proOptions={{ hideAttribution: true }}
              deleteKeyCode={["Delete", "Backspace"]}
              panOnDrag={[1, 2]}
              selectionOnDrag
              panOnScroll={false}
              zoomOnScroll={false}
              preventScrolling={false}
              selectionMode={SelectionMode.Partial}
            >
              <HelperLinesOverlay helperLines={helperLines} />
              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1}
                color="var(--flow-canvas-grid)"
              />
              <MiniMap
                pannable
                zoomable
                maskColor="rgba(0,0,0,0.55)"
                style={{
                  border: "1px solid var(--flow-controls-border)",
                  borderRadius: 8,
                }}
                nodeColor={(n) => {
                  const t = (n.type ?? "action") as FlowNodeType;
                  return NODE_PALETTE[t]?.borderVar ?? "#8b95a8";
                }}
              />
              <Controls />
            </ReactFlow>
          </div>
          </div>
        </div>
      </Card>

      <ActionPropertyPanel
        open={propertyPanelNodeId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPropertyPanelNodeId(null);
            setPropertyPanelAnchor(null);
          }
        }}
        nodeId={propertyPanelNodeId}
        nodeLabel={
          (propertyPanelNode?.data as unknown as FlowNodeData | undefined)
            ?.label ?? ""
        }
        data={
          (propertyPanelNode?.data as unknown as FlowNodeData | undefined) ??
          null
        }
        onSave={saveOperationalNode}
        anchor={propertyPanelAnchor}
      />

      <SubprocessPropertyPanel
        key={subprocessPanelNodeId ?? "closed"}
        open={subprocessPanelNodeId !== null}
        onOpenChange={(open) => {
          if (!open) setSubprocessPanelNodeId(null);
        }}
        processId={processId}
        nodeId={subprocessPanelNodeId}
        nodeLabel={
          (subprocessPanelNode?.data as unknown as FlowNodeData | undefined)
            ?.label ?? ""
        }
        data={
          (subprocessPanelNode?.data as unknown as FlowNodeData | undefined) ??
          null
        }
        metrics={subprocessPanelMetrics}
        onSave={saveSubprocessAutomation}
        onAccentColorChange={setSubprocessAccentColor}
      />

      {contextMenu?.kind === "node" && (
        <NodeContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          nodeId={contextMenu.nodeId}
          nodeType={
            nodes.find((n) => n.id === contextMenu.nodeId)?.type as
              | FlowNodeType
              | undefined
          }
          nodeSource={
            (
              nodes.find((n) => n.id === contextMenu.nodeId)?.data as unknown as
                | FlowNodeData
                | undefined
            )?.source
          }
          onClose={closeContextMenu}
          onOpenComments={openCommentsForNode}
          onOpenNodeProperties={openNodeProperties}
          onStartEditing={(nodeId) => startEditingNode(nodeId)}
          onMarkReviewed={() => markNodeReviewed(contextMenu.nodeId)}
          onDuplicate={duplicateNode}
          onRemove={removeNode}
          onChangeType={changeNodeType}
        />
      )}

      {contextMenu?.kind === "pane" && (
        <PaneContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          flowPosition={contextMenu.flowPosition}
          onClose={closeContextMenu}
          onAddNode={addNodeAt}
          onAutoLayout={autoLayout}
        />
      )}

      {showLocalDraftPrompt && (
        <div className="rounded-md border border-amber-500/40 bg-amber-950/20 px-3 py-2 text-sm text-amber-100 flex flex-wrap items-center gap-2">
          <span>Rascunho local encontrado — restaurar alterações não publicadas?</span>
          <Button size="sm" variant="outline" onClick={handleRestoreLocalDraft}>
            Restaurar
          </Button>
          <Button size="sm" variant="ghost" onClick={handleDiscardLocalDraft}>
            Descartar
          </Button>
        </div>
      )}

      <PublishVersionDialog
        key={`publish-${initialPublishNote ?? "default"}`}
        open={showPublishDialog}
        onOpenChange={(open) => {
          setShowPublishDialog(open);
          onPublishDialogOpenChange?.(open);
        }}
        onConfirm={handlePublishConfirm}
        busy={publishing}
        initialNote={initialPublishNote}
      />

      <AutosaveConflictDialog
        open={conflictPayload !== null}
        payload={conflictPayload}
        onReload={() => void handleReloadFromServer()}
        onKeepMine={() => void handleKeepMineOnPublish()}
      />
    </EditorActionsProvider>
  );
}

