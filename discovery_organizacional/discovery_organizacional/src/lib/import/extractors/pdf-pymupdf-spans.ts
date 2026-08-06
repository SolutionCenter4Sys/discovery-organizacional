/**
 * Extrai spans de texto com bbox via PyMuPDF (subprocess Python).
 * Mesmo pipeline do chat: fitz → get_text('dict') → spans (y, x, texto).
 */
import { resolvePythonScript, runPythonScript } from "./pdf-python";

export interface PdfTextSpan {
  x: number;
  y: number;
  x1: number;
  y1: number;
  text: string;
}

export interface PdfPyMuPdfSpansResult {
  ok: boolean;
  pageCount?: number;
  page?: { width: number; height: number };
  spanCount?: number;
  spans?: PdfTextSpan[];
  error?: string;
}

/** Extrai spans; retorna null se Python/PyMuPDF indisponível. */
export async function extractPdfSpansWithPyMuPDF(
  buffer: Buffer
): Promise<PdfPyMuPdfSpansResult | null> {
  const scriptPath = resolvePythonScript("pdf-extract-spans.py");
  if (!scriptPath) {
    return null;
  }

  try {
    const stdout = await runPythonScript(scriptPath, [], buffer);
    return JSON.parse(stdout) as PdfPyMuPdfSpansResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function isPyMuPdfAvailable(result: PdfPyMuPdfSpansResult | null): boolean {
  return Boolean(result?.ok && result.spans && result.spans.length > 0);
}
