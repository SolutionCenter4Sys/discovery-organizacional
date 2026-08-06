/**
 * Renderiza a página 1 do PDF em faixas horizontais sobrepostas em alto DPI
 * (PyMuPDF). Diagramas Miro densos (raias horizontais) ficam ilegíveis numa
 * única imagem; os recortes seccionais elevam a fidelidade da leitura visual.
 */
import { resolvePythonScript, runPythonScript } from "./pdf-python";

export interface PdfStrip {
  /** Offset do recorte em pixels da imagem cheia (page * scale). */
  ox: number;
  oy: number;
  w: number;
  h: number;
  /** PNG do recorte em base64. */
  b64: string;
}

export interface PdfStripsResult {
  ok: boolean;
  page?: { w: number; h: number };
  full?: { w: number; h: number };
  scale?: number;
  strips?: PdfStrip[];
  error?: string;
}

export interface RenderStripsOptions {
  scale?: number;
  nstrips?: number;
  overlap?: number;
}

/** Renderiza strips; retorna null se Python/PyMuPDF indisponível. */
export async function renderPdfStrips(
  buffer: Buffer,
  { scale = 7, nstrips = 4, overlap = 0.14 }: RenderStripsOptions = {}
): Promise<PdfStripsResult | null> {
  const scriptPath = resolvePythonScript("pdf-render-strips.py");
  if (!scriptPath) {
    return null;
  }

  try {
    const stdout = await runPythonScript(
      scriptPath,
      [String(scale), String(nstrips), String(overlap)],
      buffer
    );
    return JSON.parse(stdout) as PdfStripsResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function isStripsAvailable(result: PdfStripsResult | null): boolean {
  return Boolean(result?.ok && result.strips && result.strips.length > 0);
}

export interface PdfFullPageResult {
  ok: boolean;
  page?: { w: number; h: number };
  scale?: number;
  width?: number;
  height?: number;
  b64?: string;
  error?: string;
}

/** Renderiza página 1 inteira via PyMuPDF (preferível a pdf-to-img para diagramas Miro). */
export async function renderPdfFullPage(
  buffer: Buffer,
  scale = 4
): Promise<PdfFullPageResult | null> {
  const scriptPath = resolvePythonScript("pdf-render-page.py");
  if (!scriptPath) {
    return null;
  }

  try {
    const stdout = await runPythonScript(scriptPath, [String(scale)], buffer);
    return JSON.parse(stdout) as PdfFullPageResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function isFullPageAvailable(
  result: PdfFullPageResult | null
): result is PdfFullPageResult & { b64: string } {
  return Boolean(result?.ok && result.b64);
}
