import { describe, expect, it } from "vitest";
import draft from "../__fixtures__/003-negocios-account-plan.draft.json";
import type { ImportGraph } from "../types";
import { promoteDraftToGolden } from "./promote-golden-draft";
import { normalizeLabel } from "./normalize-label";

describe("promoteDraftToGolden", () => {
  it("deduplica labels e gera ids g-", () => {
    const golden = promoteDraftToGolden(draft as ImportGraph, {
      version: 1,
      sourceFile: "003 Negócios 1.pdf",
      flowName: "Account Plan",
      curatedAt: "2026-06-25T00:00:00.000Z",
      curatedBy: "GOLDEN_EXTRACT",
    });

    expect(golden.nodes.length).toBeGreaterThanOrEqual(17);
    for (const node of golden.nodes) {
      expect(node.id.startsWith("g-")).toBe(true);
    }
    const normalized = golden.nodes.map((n) => normalizeLabel(n.label));
    expect(new Set(normalized).size).toBe(normalized.length);
  });
});
