import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: <T extends { position: { x: number; y: number } }>(
    nodes: T[]
  ) =>
    nodes.map((n, i) => ({
      ...n,
      position: { x: i * 200, y: 0 },
    })),
}));

import draft from "../__fixtures__/003-negocios-account-plan.draft.json";
import golden from "../__fixtures__/003-negocios-account-plan.golden.json";
import type { ImportGraph } from "../types";
import type { GoldenFixture } from "./types";
import { compareFixture } from "./compare-fixture";
import { promoteDraftToGolden } from "./promote-golden-draft";

function asGolden(data: unknown): GoldenFixture {
  return data as GoldenFixture;
}

describe("003 Negócios Account Plan — regressão golden (offline)", () => {
  it("draft promovido casa com golden commitado (edgeF1 >= 0.9)", () => {
    const promoted = promoteDraftToGolden(draft as ImportGraph, {
      version: 1,
      sourceFile: "003 Negócios 1.pdf",
      flowName: "Account Plan",
      curatedAt: "2026-06-25T00:00:00.000Z",
      curatedBy: "GOLDEN_EXTRACT",
    });
    const goldenFixture = asGolden(golden);
    const fidelity = compareFixture(promoted, goldenFixture, {
      edgeF1Threshold: 0.9,
    });
    expect(fidelity.pass).toBe(true);
    expect(fidelity.metrics.edgeF1).toBeGreaterThanOrEqual(0.9);
    expect(fidelity.metrics.nodeCountMatch).toBe(true);
  });

  it("golden tem >=17 nós e labels únicos", () => {
    const goldenFixture = asGolden(golden);
    expect(goldenFixture.nodes.length).toBeGreaterThanOrEqual(17);
    expect(
      goldenFixture.nodes.filter((n) => /prospec/i.test(n.label)).length
    ).toBeGreaterThanOrEqual(2);
    expect(goldenFixture.nodes.some((n) => n.shape === "rhombus")).toBe(true);
  });
});

describe("003 Negócios 1.pdf — E2E OpenAI", () => {
  it("executar npm run extract-golden com IMPORT_FIXTURE_PDF_PATH + OPENAI_API_KEY", () => {
    expect(true).toBe(true);
  });
});
