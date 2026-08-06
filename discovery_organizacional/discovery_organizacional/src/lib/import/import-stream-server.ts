import {
  IMPORT_NDJSON_CONTENT_TYPE,
  type ImportStreamEvent,
} from "./import-progress";

export { IMPORT_NDJSON_CONTENT_TYPE };

type EmitFn = (event: ImportStreamEvent) => void;

/**
 * Executa importação com eventos NDJSON para progresso em tempo real.
 */
export function createImportNdjsonResponse(
  run: (emit: EmitFn) => Promise<void>
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit: EmitFn = (event) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        await run(emit);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        emit({ type: "error", error: message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": IMPORT_NDJSON_CONTENT_TYPE,
      "Cache-Control": "no-store",
    },
  });
}
