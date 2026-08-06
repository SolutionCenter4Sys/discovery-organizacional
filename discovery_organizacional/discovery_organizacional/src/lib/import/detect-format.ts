/**
 * Detecção de formato de importação — roteamento visual vs semântico (D-01–D-06, EXT-01).
 *
 * PDF e imagens sempre seguem pipeline visual (sem pdf-parse prosaico).
 * TXT usa detectFlowchartFormat para distinguir Mermaid nativo (visual) de texto legado (semântico).
 */
import {
  detectFlowchartFormat,
  type FlowchartFormat,
} from "@/lib/detect-flowchart-format";

export type ImportPipeline = "visual" | "semantic";

export type VisualKind = "pdf" | "raster" | "svg" | "mermaid-text";

export type SemanticKind =
  | "prose"
  | "mermaid-legacy-hint"
  | "bpmn_xml"
  | "drawio_xml"
  | "numbered_steps"
  | "transcribed_flowchart"
  | "meeting_transcript";

export interface DetectedFormat {
  pipeline: ImportPipeline;
  visualKind?: VisualKind;
  semanticKind?: SemanticKind;
}

const RASTER_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

function mapFlowchartFormatToSemanticKind(
  fmt: Exclude<FlowchartFormat, "mermaid">
): SemanticKind {
  if (fmt === "prose") return "prose";
  return fmt;
}

function isTextFile(mime: string, fileName: string): boolean {
  return mime === "text/plain" || fileName.toLowerCase().endsWith(".txt");
}

export function detectImportFormat(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): DetectedFormat {
  const mime = mimeType.toLowerCase().trim();
  const lowerName = fileName.toLowerCase();

  if (mime === "application/pdf" || lowerName.endsWith(".pdf")) {
    return { pipeline: "visual", visualKind: "pdf" };
  }

  if (RASTER_MIMES.has(mime)) {
    return { pipeline: "visual", visualKind: "raster" };
  }

  if (mime === "image/svg+xml" || lowerName.endsWith(".svg")) {
    return { pipeline: "visual", visualKind: "svg" };
  }

  if (isTextFile(mime, fileName)) {
    const text = buffer.toString("utf8");
    const fmt = detectFlowchartFormat(text);
    if (fmt === "mermaid") {
      return { pipeline: "visual", visualKind: "mermaid-text" };
    }
    return { pipeline: "semantic", semanticKind: mapFlowchartFormatToSemanticKind(fmt) };
  }

  return { pipeline: "semantic", semanticKind: "prose" };
}
