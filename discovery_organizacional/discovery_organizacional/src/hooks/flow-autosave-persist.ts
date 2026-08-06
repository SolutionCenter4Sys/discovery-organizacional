import type { ReactFlowJson } from "@/types";
import type { AutosaveConflictPayload } from "./use-flow-autosave";

export interface PersistFlowAutosaveInput {
  processId: string;
  payload: ReactFlowJson;
  generation: number;
  signal?: AbortSignal;
  fetchFn?: typeof fetch;
}

export type PersistFlowAutosaveResult =
  | { ok: true; edit_generation: number }
  | { ok: false; kind: "conflict"; payload: AutosaveConflictPayload }
  | { ok: false; kind: "http_error"; status: number }
  | { ok: false; kind: "aborted" };

export async function persistFlowAutosave(
  input: PersistFlowAutosaveInput
): Promise<PersistFlowAutosaveResult> {
  const fetchImpl = input.fetchFn ?? fetch;

  try {
    const res = await fetchImpl(
      `/api/processes/${input.processId}/flowchart/reactflow`,
      {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        signal: input.signal,
        body: JSON.stringify({
          reactflow_json: input.payload,
          expected_generation: input.generation,
        }),
      }
    );

    if (res.status === 409) {
      const payload = (await res.json()) as AutosaveConflictPayload;
      return { ok: false, kind: "conflict", payload };
    }

    if (!res.ok) {
      return { ok: false, kind: "http_error", status: res.status };
    }

    const saved = (await res.json()) as { edit_generation?: number };
    return {
      ok: true,
      edit_generation:
        typeof saved.edit_generation === "number" ? saved.edit_generation : input.generation + 1,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, kind: "aborted" };
    }
    throw err;
  }
}
