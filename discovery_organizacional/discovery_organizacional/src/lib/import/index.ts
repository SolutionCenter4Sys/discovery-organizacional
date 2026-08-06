/**
 * Barrel público do motor de importação topology-first.
 */
export type {
  ImportAnnotation,
  ImportAnnotationKind,
  ImportBBox,
  ImportEdge,
  ImportGraph,
  ImportNode,
  ImportNodeShape,
  ImportLayoutMeta,
} from "./types";
export {
  graphToReactFlow,
  type GraphToReactFlowOptions,
  type GraphToReactFlowResult,
} from "./normalize/graph-to-reactflow";
export {
  resolveImportLayout,
  BBOX_THRESHOLD,
  type LayoutSource,
  type ImportLayoutResult,
} from "./normalize/apply-import-layout";
export {
  normalizeBranchLabel,
  appendBranchLabelWarnings,
} from "./normalize/branch-label";
export { miroItemsToImportGraph } from "./adapters/miro-to-graph";
export type { MiroToGraphOptions } from "./adapters/miro-to-graph";
export {
  extractGraphFromImage,
  type VisionExtractResult,
} from "./extractors/image-vision";
export { extractGraphFromPdf } from "./extractors/pdf-hybrid";
export { extractGraphFromPdfVision } from "./extractors/pdf-vision";
export {
  extractSvgGraph,
  type SvgExtractResult,
} from "./extractors/svg-hybrid";
export { detectImportFormat } from "./detect-format";
export type {
  DetectedFormat,
  ImportPipeline,
  SemanticKind,
  VisualKind,
} from "./detect-format";
export { runImport } from "./import-engine";
export type {
  ImportEngineError,
  ImportEngineInput,
  ImportEngineResult,
  ImportErrorCode,
  SemanticImportEngineSuccess,
  VisualImportEngineSuccess,
} from "./types";
export {
  persistVisualImport,
  type PersistVisualImportInput,
} from "./persist-visual-import";
