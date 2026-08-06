/**
 * Tipos compartilhados do editor React Flow (Épico 02).
 *
 * Estes tipos modelam o conteúdo do `process_flowcharts.reactflow_json` e
 * trafegam tanto no servidor (queries, normalizadores) quanto no cliente
 * (componentes de canvas). Espelham a forma do `@xyflow/react` mas com
 * `data` tipado de acordo com nossas convenções BPM.
 */

export type SourceAttribution = "ai-generated" | "ai-reviewed" | "human";

export type FlowNodeType =
  | "start"
  | "end"
  | "action"
  | "decision"
  | "subprocess"
  | "system"
  | "data"
  | "denseCard"
  | "lane";

/** Frequência de transferência de dados/trabalho em uma aresta (v2.9). */
export type EdgeTransferFrequency = {
  count: number;
  period: "hour" | "day" | "week";
};

/** Metadados de grupo de automação parcial em subprocesso (v2.9). */
export interface AutomationGroupMeta {
  /** Sugestão 1–5 (espelha escala PA); preenchida por heurística ou manual. */
  suggested_pa?: number | null;
  /** Escopo declarado pelo analista. */
  scope?: "partial" | "full_block";
  /** Notas livres no header do grupo. */
  notes?: string;
  /** Processo vinculado (linked process) — opcional. */
  linked_process_id?: string | null;
}

export interface FlowNodeData {
  /** Rótulo curto exibido no nó. Sentence case, pt-BR. */
  label: string;
  /** Origem do conteúdo deste nó (Feature 02.07). */
  source: SourceAttribution;
  /** UUID da execução do agente que gerou — rastreabilidade. */
  ai_run_id?: string;
  /** Nome do modelo IA usado (ex.: "gpt-4o"). */
  ai_model?: string;
  /** Responsável (texto livre legado / display quando catálogo ausente). */
  responsavel?: string;
  /** UUIDs CatalogResponsible — múltiplos responsáveis por etapa (v2.9). */
  responsible_ids?: string[];
  /** Lane/área associada (Feature 02.06). */
  area_id?: string | null;
  /** Sistemas mencionados pelo nó (denseCard do Miro, labels display). */
  systems?: string[];
  /** UUIDs CatalogSystem (v2.9). */
  system_ids?: string[];
  /** HTML original do Miro, preservado como fallback. */
  raw?: string;
  /** Tempo médio da etapa em minutos — action/decision (v2.9). */
  duration_minutes?: number;
  /** SLA / prazo máximo da etapa em minutos (v2.9). */
  sla_minutes?: number;
  /** Metadados de grupo de automação — só em type=subprocess (v2.9). */
  automation_group?: AutomationGroupMeta;
  /**
   * Cor de destaque opcional do subprocesso nesta fase.
   * Aceita apenas hex `#RRGGBB`; ausente usa `--flow-subflow-*` e não mapeia Mermaid.
   */
  accent_color?: string;
  /** Preferência por nó: exibir animações de transferência nas edges conectadas. */
  show_transfer_animations?: boolean;
}

/** Modo de renderização do path da aresta (subset da API React Flow). */
export type EdgePathMode =
  | "bezier"
  | "straight"
  | "step"
  | "smoothstep"
  | "catmullrom";

export interface FlowEdgeData {
  label?: string;
  source: SourceAttribution;
  kind: "default" | "exception";
  ai_run_id?: string;
  /** Pontos de controle customizados para path editável (EDGE-06). */
  controlPoints?: Array<{ x: number; y: number }>;
  /** Modo de path quando control points customizados estão ativos. */
  edgePathMode?: EdgePathMode | "custom";
  /** Offset do label em relação ao path (scaffold v2 — UI na Phase 14). */
  labelOffset?: { x: number; y: number };
  /** Frequência de transferência nesta aresta (v2.9). */
  transfer_frequency?: EdgeTransferFrequency;
  /** Override por aresta: animar transferência quando frequência definida. */
  show_transfer_animation?: boolean;
}

/** Configuração de marcador de aresta (subset da API React Flow). */
export interface EdgeMarkerConfig {
  type?: string;
  width?: number;
  height?: number;
  color?: string;
}

export interface ReactFlowNode {
  id: string;
  type: FlowNodeType;
  position: { x: number; y: number };
  data: FlowNodeData;
  /** Quando o nó vive dentro de uma lane (Feature 02.06). */
  parentNode?: string;
  /** Alias v2 de parentNode — normalizado pelo migrador. */
  parentId?: string;
  /** Conteúdo rich text opcional (v2). */
  richtextContent?: string;
  /** Restringe drag do filho aos bounds do pai (React Flow sub-flows). */
  extent?: "parent" | [[number, number], [number, number]];
  /** Larguras explícitas (lanes ocupam toda a largura). */
  width?: number;
  height?: number;
  /** Para lanes: bloqueia drag externo, permite dropTarget. */
  draggable?: boolean;
  selectable?: boolean;
}

export type ReactFlowEdgeType =
  | "smoothstep"
  | "default"
  | "bezier"
  | "straight"
  | "step";

export interface ReactFlowEdge {
  id: string;
  source: string;
  target: string;
  type: ReactFlowEdgeType;
  label?: string;
  animated?: boolean;
  data: FlowEdgeData;
  /** Handle de origem (v2). */
  sourceHandle?: string;
  /** Handle de destino (v2). */
  targetHandle?: string;
  /** Marcador no fim da aresta (v2). `null` = sem seta explícita (EDGE-03). */
  markerEnd?: EdgeMarkerConfig | string | null;
  /** Marcador no início da aresta (v2). */
  markerStart?: EdgeMarkerConfig | string;
  /** Pontos de controle customizados (v2). */
  controlPoints?: Array<{ x: number; y: number }>;
  /** Modo de path da aresta (v2). */
  edgePathMode?: EdgePathMode;
  /** Offset do label (v2 scaffold). */
  labelOffset?: { x: number; y: number };
}

export interface ReactFlowJson {
  /** Versão do schema serializado — usado para migrações futuras. */
  version: 1 | 2;
  nodes: ReactFlowNode[];
  edges: ReactFlowEdge[];
  viewport?: { x: number; y: number; zoom: number };
}

/** Comentário em nó (Feature 02.03). */
export type CommentType =
  | "nota"
  | "regra_de_negocio"
  | "sla"
  | "excecao"
  | "pergunta";

export interface FlowReference {
  type: "system" | "area" | "document";
  id: string;
  label: string;
}

export interface FlowNodeComment {
  id: string;
  flowchart_id: string;
  /** Quando NULL, é comentário global do fluxo (não vinculado a nó). */
  node_id: string | null;
  text: string;
  type: CommentType | null;
  source: SourceAttribution;
  author_id: string | null;
  references_jsonb: FlowReference[];
  created_at: string;
  updated_at: string;
}

/** Lane (Feature 02.06). */
export type LaneType = "area" | "actor" | "system";

export interface FlowLane {
  id: string;
  flowchart_id: string;
  area_id: string | null;
  label: string;
  order_index: number;
  height_px: number;
  lane_type: LaneType;
  created_at: string;
  updated_at: string;
}

export type LayoutMode = "flow" | "swimlane" | "mindmap";
