import type { ImportProgressEvent } from "./import-progress";
import type { ImportStreamEvent } from "./import-progress";

/** Converte evento de progresso interno para evento NDJSON. */
export function progressToStreamEvent(
  event: ImportProgressEvent
): ImportStreamEvent {
  return {
    type: "progress",
    stage: event.stage,
    label: event.label,
    percent: event.percent,
  };
}
