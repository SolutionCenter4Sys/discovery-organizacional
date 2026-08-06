/**
 * Persistência compartilhada de importação visual — versão `approved` com source_type file.
 * Espelha o padrão de import-miro; chamado pelas rotas após runImport visual com sucesso.
 */
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  insertDocument,
} from "@/lib/db/flowchart-queries";
import { createFlowComment } from "@/lib/db/flow-comments-queries";
import { promoteProcessToMapped } from "@/lib/db/queries";
import { resolveImportedConsolidated } from "./consolidate-imported-flow";
import type { ImportAnnotation, ImportGraph, LayoutSource } from "./types";
import type { CommentType, ProcessFlowchart, ReactFlowJson } from "@/types";

export interface PersistVisualImportInput {
  processId: string;
  userId: string;
  json: ReactFlowJson;
  mermaid: string;
  warnings: string[];
  fileName: string;
  mimeType: string;
  method: NonNullable<ImportGraph["method"]>;
  layoutSource: LayoutSource;
  bboxCoverage: number;
  importMeta?: { ai_run_id: string };
  annotations?: ImportAnnotation[];
}

/** Mapeia kind da annotation para CommentType do banco. */
function mapAnnotationKindToCommentType(kind: string): CommentType {
  switch (kind) {
    case "sla":
      return "sla";
    case "rule":
      return "regra_de_negocio";
    case "exception":
      return "excecao";
    default:
      return "nota";
  }
}

export async function persistVisualImport(
  input: PersistVisualImportInput
): Promise<{ flowchart: ProcessFlowchart; warnings: string[] }> {
  const {
    processId,
    userId,
    json,
    mermaid,
    warnings,
    fileName,
    mimeType,
    method,
    importMeta,
    layoutSource,
    bboxCoverage,
    annotations,
  } = input;

  const importedAt = new Date().toISOString();
  const current = await getCurrentFlowchart(processId);
  const consolidated = await resolveImportedConsolidated({
    current: current?.consolidated_input,
    json,
    mermaid,
    sourceLabel: `Arquivo ${fileName}`,
    sourceKind: "file",
  });

  const flowchart = await appendFlowchartVersion({
    process_id: processId,
    status: "approved",
    consolidated_input: consolidated,
    coherence: current?.coherence ?? null,
    review_form: current?.review_form ?? null,
    review_answers: current?.review_answers ?? null,
    mermaid_definition: mermaid,
    systems:
      consolidated.systems.length > 0
        ? consolidated.systems
        : (current?.systems ?? []),
    approved: true,
    reactflow_json: json,
    source_type: "file",
    source_ref: {
      fileName,
      method,
      mimeType,
      importedAt,
      layoutSource,
      bboxCoverage,
      ...(importMeta?.ai_run_id ? { ai_run_id: importMeta.ai_run_id } : {}),
    },
    imported_at: importedAt,
    version_change_note: `Importado de ${fileName}`,
  });

  // attachToNodeId === id do nó ReactFlow (graph-to-reactflow.ts usa node.id do ImportGraph)
  const extraWarnings: string[] = [];
  for (const annotation of annotations ?? []) {
    if (annotation.attachToNodeId) {
      await createFlowComment({
        flowchart_id: flowchart.id,
        node_id: annotation.attachToNodeId,
        text: annotation.text,
        type: mapAnnotationKindToCommentType(annotation.kind),
        source: "ai-generated",
        author_id: null,
      });
    } else {
      extraWarnings.push(`Anotação sem nó pai: ${annotation.text}`);
    }
  }

  const finalWarnings = [...warnings, ...extraWarnings];

  await promoteProcessToMapped(processId, userId, "Fluxograma importado");

  await insertDocument({
    process_id: processId,
    file_name: fileName,
    file_url: "",
      extracted_text: JSON.stringify({
      kind: "visual-import",
      fileName,
      method,
      importedAt,
      layoutSource,
      bboxCoverage,
      ...(importMeta?.ai_run_id ? { ai_run_id: importMeta.ai_run_id } : {}),
    }),
  });

  return { flowchart, warnings: finalWarnings };
}
