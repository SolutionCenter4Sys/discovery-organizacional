import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ReactFlowJson } from "@/types";

import {

  draftStorageKey,

  isFlowDraftDirty,

  readStoredDraft,

  removeStoredDraft,

  writeStoredDraft,

} from "./flow-draft-utils";



const store = new Map<string, string>();



const baseline: ReactFlowJson = {
  version: 1,
  nodes: [
    {
      id: "a",
      type: "action",
      position: { x: 0, y: 0 },
      data: { label: "A", source: "human" },
    },
  ],
  edges: [],
};

const modified: ReactFlowJson = {
  ...baseline,
  nodes: [
    ...baseline.nodes,
    {
      id: "b",
      type: "action",
      position: { x: 100, y: 0 },
      data: { label: "B", source: "human" },
    },
  ],
};

const positionOnly: ReactFlowJson = {
  version: 1,
  nodes: [
    {
      id: "a",
      type: "action",
      position: { x: 50, y: 20 },
      data: { label: "A", source: "human" },
    },
  ],
  edges: [],
};



describe("flow-draft-utils", () => {

  beforeEach(() => {

    store.clear();

    vi.stubGlobal("localStorage", {

      getItem: (key: string) => store.get(key) ?? null,

      setItem: (key: string, value: string) => {

        store.set(key, value);

      },

      removeItem: (key: string) => {

        store.delete(key);

      },

      clear: () => store.clear(),

    });

  });



  it("isFlowDraftDirty returns false when json matches baseline", () => {

    expect(isFlowDraftDirty(baseline, baseline, true)).toBe(false);

  });



  it("isFlowDraftDirty returns true when json differs from baseline", () => {
    expect(isFlowDraftDirty(modified, baseline, true)).toBe(true);
  });

  it("isFlowDraftDirty returns true when only position changes", () => {
    expect(isFlowDraftDirty(positionOnly, baseline, true)).toBe(true);
  });

  it("isFlowDraftDirty returns false when only volatile RF fields differ", () => {
    const withVolatile: ReactFlowJson = {
      ...baseline,
      nodes: [
        {
          ...baseline.nodes[0],
          width: 120,
          height: 60,
        },
      ],
    };
    expect(isFlowDraftDirty(withVolatile, baseline, true)).toBe(false);
  });



  it("removeStoredDraft clears localStorage entry", () => {

    writeStoredDraft("proc-2", { json: modified, updatedAt: Date.now() });

    expect(localStorage.getItem(draftStorageKey("proc-2"))).not.toBeNull();

    removeStoredDraft("proc-2");

    expect(localStorage.getItem(draftStorageKey("proc-2"))).toBeNull();

  });



  it("clearDraft prevents debounced re-write — storage stays empty after remove", () => {

    writeStoredDraft("proc-1", { json: modified, updatedAt: Date.now() });

    removeStoredDraft("proc-1");

    expect(readStoredDraft("proc-1")).toBeNull();

    writeStoredDraft("proc-1", { json: modified, updatedAt: Date.now() + 1 });

    removeStoredDraft("proc-1");

    expect(readStoredDraft("proc-1")).toBeNull();

  });

});

