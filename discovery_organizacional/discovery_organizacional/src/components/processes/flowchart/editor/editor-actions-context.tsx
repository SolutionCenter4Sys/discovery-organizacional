"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import type { FlowNodeType, ReactFlowEdgeType, ReactFlowJson, EdgeTransferFrequency } from "@/types";

/**
 * Ações expostas a componentes filhos do `EditorCanvas` (Feature D / I).
 *
 * Permite que `NodeFrame` (toolbar contextual), o `NodeContextMenu` e o
 * `EditableEdge` (toolbar de edge) acessem operações no canvas sem prop
 * drilling pelos node-types/edge-types.
 */
export interface EditorActions {
  /** Abre o popover de comentários ancorado ao nó. */
  openComments: (nodeId: string) => void;
  /** Abre painel de metadados operacionais (ação/decisão). */
  openNodeProperties: (nodeId: string) => void;
  /** Abre painel de grupo de automação (subprocesso). */
  openSubprocessProperties: (nodeId: string) => void;
  /** Duplica o nó. */
  duplicateNode: (nodeId: string) => void;
  /** Remove o nó (e edges associadas). */
  removeNode: (nodeId: string) => void;
  /** Troca o `type` (forma + cor) do nó. */
  changeNodeType: (nodeId: string, next: FlowNodeType) => void;
  /** Remove a edge (Feature I). */
  removeEdge: (edgeId: string) => void;
  /** Troca o tipo de curva da edge (smoothstep/bezier/straight). */
  changeEdgeType: (edgeId: string, type: ReactFlowEdgeType) => void;
  /** Alterna `data.kind` da edge entre default/exception. */
  toggleEdgeKind: (edgeId: string) => void;
  /** Atualiza o label/texto da edge. */
  setEdgeLabel: (edgeId: string, label: string) => void;
  /** Atualiza markerEnd da edge (tipo, tamanho, cor). */
  setEdgeMarker: (
    edgeId: string,
    preset: "arrow" | "arrowclosed" | "none",
    size?: number,
    colorMode?: "inherit" | "neutral"
  ) => void;
  /** Persiste pontos de controle customizados (EDGE-06). */
  setEdgeControlPoints: (
    edgeId: string,
    controlPoints: Array<{ x: number; y: number }>
  ) => void;
  /** Persiste offset do rótulo ao longo do path (EDGE-09). */
  setEdgeLabelOffset: (
    edgeId: string,
    offset: { x: number; y: number }
  ) => void;
  /** Frequência de transferência na aresta (v2.9). */
  setEdgeTransferFrequency: (
    edgeId: string,
    frequency: EdgeTransferFrequency | null
  ) => void;
  /** Promove nó ai-generated → ai-reviewed no working tree. */
  markNodeReviewed: (nodeId: string) => void;
  /** Promove aresta ai-generated → ai-reviewed no working tree. */
  markEdgeReviewed: (edgeId: string) => void;
  /** Aplica JSON completo no canvas (ex.: marcar tudo no painel Autoria). */
  applyWorkingTreeJson: (json: ReactFlowJson) => void;
}

const EditorActionsContext = createContext<EditorActions | null>(null);

interface ProviderProps extends EditorActions {
  children: ReactNode;
}

export function EditorActionsProvider({
  children,
  openComments,
  openNodeProperties,
  openSubprocessProperties,
  duplicateNode,
  removeNode,
  changeNodeType,
  removeEdge,
  changeEdgeType,
  toggleEdgeKind,
  setEdgeLabel,
  setEdgeMarker,
  setEdgeControlPoints,
  setEdgeLabelOffset,
  setEdgeTransferFrequency,
  markNodeReviewed,
  markEdgeReviewed,
  applyWorkingTreeJson,
}: ProviderProps) {
  const value = useMemo<EditorActions>(
    () => ({
      openComments,
      openNodeProperties,
      openSubprocessProperties,
      duplicateNode,
      removeNode,
      changeNodeType,
      removeEdge,
      changeEdgeType,
      toggleEdgeKind,
      setEdgeLabel,
      setEdgeMarker,
  setEdgeControlPoints,
  setEdgeLabelOffset,
  setEdgeTransferFrequency,
  markNodeReviewed,
      markEdgeReviewed,
      applyWorkingTreeJson,
    }),
    [
      openComments,
      openNodeProperties,
      openSubprocessProperties,
      duplicateNode,
      removeNode,
      changeNodeType,
      removeEdge,
      changeEdgeType,
      toggleEdgeKind,
      setEdgeLabel,
      setEdgeMarker,
  setEdgeControlPoints,
  setEdgeLabelOffset,
  setEdgeTransferFrequency,
  markNodeReviewed,
      markEdgeReviewed,
      applyWorkingTreeJson,
    ]
  );
  return (
    <EditorActionsContext.Provider value={value}>
      {children}
    </EditorActionsContext.Provider>
  );
}

export function useEditorActions(): EditorActions | null {
  return useContext(EditorActionsContext);
}

/**
 * Pequeno helper para sinalizar a um nó específico que ele deve
 * entrar em modo de edição de label. Implementado via CustomEvent
 * (escutado pelo `NodeFrame`) para evitar prop drilling.
 */
export function startEditingNode(nodeId: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("flowchart:start-editing", { detail: { nodeId } })
  );
}

export function useStartEditing() {
  return useCallback((nodeId: string) => startEditingNode(nodeId), []);
}

export const START_EDITING_EVENT = "flowchart:start-editing";
