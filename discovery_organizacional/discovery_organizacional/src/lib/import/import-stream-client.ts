import type { ImportProgressEvent, ImportStreamEvent } from "./import-progress";
import { IMPORT_NDJSON_CONTENT_TYPE } from "./import-progress";

export class ImportStreamError extends Error {
  code?: string;
  details: Array<{ message: string; nodeId?: string; code?: string }>;

  constructor(
    message: string,
    options?: {
      code?: string;
      details?: Array<{ message: string; nodeId?: string; code?: string }>;
    }
  ) {
    super(message);
    this.name = "ImportStreamError";
    this.code = options?.code;
    this.details = options?.details ?? [];
  }
}

export function isImportNdjsonResponse(res: Response): boolean {
  const ct = res.headers.get("content-type") ?? "";
  return ct.includes(IMPORT_NDJSON_CONTENT_TYPE) || ct.includes("x-ndjson");
}

/**
 * Consome resposta NDJSON do pipeline de importação.
 */
export async function consumeImportNdjsonStream<T>(
  response: Response,
  onProgress?: (event: ImportProgressEvent) => void
): Promise<T> {
  if (!response.ok && !isImportNdjsonResponse(response)) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string; code?: string; details?: ImportStreamError["details"] }
      | null;
    throw new ImportStreamError(body?.error ?? response.statusText, {
      code: body?.code,
      details: body?.details,
    });
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new ImportStreamError("Resposta de importação sem corpo.");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let lastComplete: T | null = null;
  let streamError: ImportStreamError | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const event = JSON.parse(trimmed) as ImportStreamEvent;
      switch (event.type) {
        case "progress":
          onProgress?.({
            stage: event.stage,
            label: event.label,
            percent: event.percent,
          });
          break;
        case "complete":
          lastComplete = event.payload as T;
          break;
        case "error":
          streamError = new ImportStreamError(event.error, {
            code: event.code,
            details: event.details,
          });
          break;
        default: {
          const _exhaustive: never = event;
          void _exhaustive;
        }
      }
    }
  }

  if (buffer.trim()) {
    const event = JSON.parse(buffer.trim()) as ImportStreamEvent;
    if (event.type === "complete") lastComplete = event.payload as T;
    if (event.type === "error") {
      streamError = new ImportStreamError(event.error, {
        code: event.code,
        details: event.details,
      });
    }
    if (event.type === "progress") onProgress?.(event);
  }

  if (streamError) throw streamError;
  if (lastComplete === null) {
    throw new ImportStreamError("Importação encerrada sem resultado.");
  }
  return lastComplete;
}
