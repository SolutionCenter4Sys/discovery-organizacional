import { hasSemanticDiff } from "@/lib/flowchart/semantic-diff";
import type { ReactFlowJson } from "@/types";

export { hasSemanticDiff } from "@/lib/flowchart/semantic-diff";

export function draftStorageKey(processId: string): string {
  return `orchestra:flow-draft:${processId}`;
}

export function isFlowDraftDirty(
  json: ReactFlowJson | null,
  baselineJson: ReactFlowJson | null,
  enabled: boolean
): boolean {
  if (!enabled || !json || !baselineJson) return false;
  return hasSemanticDiff(json, baselineJson);
}

export interface StoredDraft {
  json: ReactFlowJson;
  updatedAt: number;
}

export function readStoredDraft(processId: string): StoredDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(draftStorageKey(processId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraft;
    if (!parsed?.json || typeof parsed.updatedAt !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredDraft(processId: string, draft: StoredDraft): void {
  localStorage.setItem(draftStorageKey(processId), JSON.stringify(draft));
}

export function removeStoredDraft(processId: string): void {
  localStorage.removeItem(draftStorageKey(processId));
}
