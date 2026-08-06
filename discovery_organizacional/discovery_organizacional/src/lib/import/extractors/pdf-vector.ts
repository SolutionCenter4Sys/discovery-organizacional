/**

 * Extrator vetorial PDF Skia/Miro — paths bezier + CTM → ImportGraph.

 */

import type { ImportGraph, ImportNode } from "../types";

import {

  addOrphanTextNodes,

  dedupePdfNodes,

  isCardLikePdfShape,

} from "./pdf-node-utils";

import {

  assignTextsToBboxes,

  buildEdgesFromLines,

  filterFlowTexts,

  filterMainFlowComponent,

  inferShapeFromBbox,

  loadPdfPageContext,

  MAX_FLOW_NODE_LABEL_LENGTH,

  type PdfPageContext,

} from "./pdf-page-context";



export interface PdfVectorExtractResult {

  ok: boolean;

  graph?: ImportGraph;

  error?: string;

  context?: PdfPageContext;

}



function isDecorativeNode(label: string): boolean {

  return label.length > MAX_FLOW_NODE_LABEL_LENGTH;

}



export async function extractPdfVectorGraph(

  buffer: Buffer

): Promise<PdfVectorExtractResult> {

  if (!buffer || buffer.length === 0) {

    return { ok: false, error: "Buffer de PDF vazio." };

  }



  try {

    const ctx = await loadPdfPageContext(buffer);

    const flowTexts = filterFlowTexts(ctx.texts);

    const filled = ctx.shapes.filter((s) => s.filled && s.closed);

    const labels = assignTextsToBboxes(

      flowTexts,

      filled.map((s) => s.bbox)

    );



    const fromShapes: ImportNode[] = filled

      .map((s, i) => ({

        id: `pv-${i}`,

        label: labels[i] ?? "",

        shape: inferShapeFromBbox(s.bbox),

        bbox: s.bbox,

      }))

      .filter(

        (n) =>

          isCardLikePdfShape(n.bbox!, n.label) && !isDecorativeNode(n.label)

      );



    const shouldAddOrphanTexts =

      fromShapes.length < 20 && flowTexts.length >= 30;

    const orphanNodes = shouldAddOrphanTexts

      ? addOrphanTextNodes(flowTexts, fromShapes).filter(

          (n) => !isDecorativeNode(n.label)

        )

      : [];



    const nodes = dedupePdfNodes([...fromShapes, ...orphanNodes]);

    const edges = buildEdgesFromLines(ctx.lines, nodes, ctx.viewport);



    const graph = filterMainFlowComponent({

      nodes,

      edges,

      method: "pdf-vector",

      warnings: [],

    });



    return { ok: true, graph, context: ctx };

  } catch (err) {

    return {

      ok: false,

      error: err instanceof Error ? err.message : String(err),

    };

  }

}


