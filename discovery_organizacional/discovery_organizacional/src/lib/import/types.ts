/**
 * Contrato ImportGraph — domínio puro entre extractores visuais e o normalizer.
 *
 * Modela a estrutura intermediária produzida por Miro API, parser SVG ou visão
 * antes da conversão para ReactFlowJson. Sem React, sem DB.
 *
 * O campo `shape` descreve a geometria da fonte (retângulo, losango, etc.) e
 * não deve ser confundido com `FlowNodeType` do canvas BPM.
 */
import type { ReactFlowJson } from "@/types";
import type { LayoutSource } from "./normalize/apply-import-layout";
import type { VisionTokenUsage } from "./extractors/vision-model";
import type { ImportProgressEvent } from "./import-progress";

export type { LayoutSource };

/** Metadado de layout do import visual (D-07). */
export interface ImportLayoutMeta {
  layoutSource: LayoutSource;
  bboxCoverage: number;
}

/** Geometria visual do nó na fonte (Miro, SVG, visão). */
export type ImportNodeShape =
  | "rectangle"
  | "sticky"
  | "rhombus"
  | "ellipse"
  | "card"
  | "parallelogram"
  | "trapezoid"
  | "cloud"
  | "unknown";

/** Bounding box opcional extraída da fonte (coordenadas da página/frame). */
export interface ImportBBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImportNode {
  id: string;
  label: string;
  shape: ImportNodeShape;
  bbox?: ImportBBox;
  /** HTML bruto do card (ex.: dense card Miro), preservado como fallback. */
  rawHtml?: string;
  /** Responsável extraído de card denso Miro (parseDenseCard). */
  responsavel?: string;
  /** Sistemas extraídos de card denso Miro (parseDenseCard). */
  systems?: string[];
}

export interface ImportEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  style?: "solid" | "dashed";
}

/** Tipo de anotação contextual separada do esqueleto do fluxo. Extensível por adição de literais. */
export type ImportAnnotationKind = "contextual";

/**
 * Texto contextual (citações, bullets) anexado a um nó do fluxo.
 * `attachToNodeId` é resolvido na Phase 18 por proximidade espacial.
 */
export interface ImportAnnotation {
  text: string;
  kind: ImportAnnotationKind;
  /** ID do nó alvo — opcional na extração, resolvido no normalizer. */
  attachToNodeId?: string;
  bbox?: ImportBBox;
}

export interface ImportGraph {
  nodes: ImportNode[];
  edges: ImportEdge[];
  /** Origem do grafo — metadado para rastreabilidade e testes. */
  method?:
    | "miro-api"
    | "svg-parser"
    | "pdf-text"
    | "pdf-vector"
    | "pdf-fusion"
    | "vision"
    | "mock";
  /** Avisos não bloqueantes da extração (pt-BR). */
  warnings?: string[];
  /** Anotações contextuais separadas do esqueleto do fluxo (LAY-04). */
  annotations?: ImportAnnotation[];
  /** Tokens/custo OpenAI visão agregados nesta extração. */
  visionUsage?: VisionTokenUsage;
}

/** Entrada do motor de importação unificado (domínio puro, sem HTTP/DB). */
export interface ImportEngineInput {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  aiRunId?: string;
  onProgress?: (event: ImportProgressEvent) => void;
}

export type ImportErrorCode =
  | "TOPOLOGY_INVALID"
  | "UNSUPPORTED_FORMAT"
  | "EXTRACTION_FAILED";

export interface ImportEngineErrorDetail {
  message: string;
  nodeId?: string;
  code?: string;
}

export interface ImportEngineError {
  ok: false;
  code: ImportErrorCode;
  error: string;
  details: ImportEngineErrorDetail[];
}

export interface VisualImportEngineSuccess {
  ok: true;
  pipeline: "visual";
  json: ReactFlowJson;
  mermaid: string;
  warnings: string[];
  importGraph?: ImportGraph;
  importMeta: {
    method: NonNullable<ImportGraph["method"]>;
    fileName: string;
    mimeType: string;
    ai_run_id: string;
    layoutSource: LayoutSource;
    bboxCoverage: number;
    visionUsage?: VisionTokenUsage;
  };
}

export interface SemanticImportEngineSuccess {
  ok: true;
  pipeline: "semantic";
  extractedText: string;
}

export type ImportEngineResult =
  | VisualImportEngineSuccess
  | SemanticImportEngineSuccess
  | ImportEngineError;
