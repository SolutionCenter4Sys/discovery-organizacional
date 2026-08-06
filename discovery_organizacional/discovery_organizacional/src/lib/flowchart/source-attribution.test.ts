import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/flowchart/layout-dagre", () => ({
  applyDagreLayout: vi.fn(
    <T extends { position: { x: number; y: number } }>(nodes: T[]) =>
      nodes.map((n, i) => ({
        ...n,
        position: { x: i * 200, y: 0 },
      }))
  ),
}));

import sampleFixture from "../import/__fixtures__/sample-import-graph.json";
import type { ImportGraph } from "../import/types";
import { graphToReactFlow } from "../import/normalize/graph-to-reactflow";
import { migrateReactFlowJson } from "./migrate-reactflow-json";
import type { ReactFlowJson } from "@/types/flowchart";

const fixture = sampleFixture as ImportGraph;

const CANVAS_SRC = readFileSync(
  join(process.cwd(), "src/components/processes/flowchart/editor/canvas.tsx"),
  "utf8"
);
const MERMAID_GEN_SRC = readFileSync(
  join(process.cwd(), "src/lib/agents/mermaid-generator.ts"),
  "utf8"
);

describe("source attribution paths (DSGN-04)", () => {
  it("graphToReactFlow — todos os nós têm source ai-generated", () => {
    const { json } = graphToReactFlow(fixture);
    for (const node of json.nodes) {
      expect(node.data.source).toBe("ai-generated");
    }
  });

  it("graphToReactFlow — todas as arestas têm source ai-generated", () => {
    const { json } = graphToReactFlow(fixture);
    for (const edge of json.edges) {
      expect(edge.data?.source).toBe("ai-generated");
    }
  });

  it("mermaid-generator.ts declara defaultSource ai-generated", () => {
    expect(MERMAID_GEN_SRC).toMatch(/defaultSource:\s*"ai-generated"/);
  });

  it("canvas.tsx onDrop cria FlowNodeData com source human", () => {
    expect(CANVAS_SRC).toMatch(/source:\s*"human"/);
    expect(CANVAS_SRC).toMatch(/onDrop/);
  });

  it("migrateReactFlowJson — nó sem source vira human", () => {
    const legacy: ReactFlowJson = {
      version: 1,
      nodes: [
        {
          id: "n1",
          type: "action",
          position: { x: 0, y: 0 },
          data: { label: "Legado" },
        },
      ],
      edges: [],
    };
    const migrated = migrateReactFlowJson(legacy);
    expect(migrated.nodes[0]?.data.source).toBe("human");
  });
});
