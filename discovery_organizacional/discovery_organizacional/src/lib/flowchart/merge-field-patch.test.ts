import { describe, expect, it } from "vitest";
import { mergeFlowchartFieldPatch } from "./merge-field-patch";
import type { ProcessFlowchart, ReactFlowJson } from "@/types";

const manualJson: ReactFlowJson = {
  version: 1,
  nodes: [{ id: "a", type: "action", position: { x: 0, y: 0 }, data: { label: "Manual", source: "human" } }],
  edges: [],
};

const aiJson: ReactFlowJson = {
  version: 1,
  nodes: [{ id: "b", type: "action", position: { x: 0, y: 0 }, data: { label: "IA", source: "ai-generated" } }],
  edges: [],
};

const base = (json: ReactFlowJson): ProcessFlowchart =>
  ({
    id: "fc-1",
    process_id: "p-1",
    version: 2,
    status: "approved",
    edit_generation: 3,
    reactflow_json: json,
    mermaid_definition: "flowchart LR\n  b[IA]",
    consolidated_input: {
      description: "Antes",
      systems: [],
      actors: [],
      triggers: [],
      sources: [],
    },
    systems: [],
    coherence: null,
    review_form: null,
    review_answers: null,
    approved_at: null,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    source_type: "file",
    source_ref: null,
    layout_mode: "flow",
    version_change_note: null,
    published_by: null,
    imported_at: null,
  }) as ProcessFlowchart;

describe("mergeFlowchartFieldPatch", () => {
  it("preserva reactflow_json local ao atualizar metadados", () => {
    const current = base(manualJson);
    const patched = base(aiJson);
    patched.consolidated_input = {
      ...patched.consolidated_input,
      triggers: ["Novo gatilho"],
    };

    const merged = mergeFlowchartFieldPatch(current, patched);

    expect(merged.reactflow_json).toBe(manualJson);
    expect(merged.mermaid_definition).toBe(current.mermaid_definition);
    expect(merged.version).toBe(2);
    expect(merged.edit_generation).toBe(3);
    expect(merged.consolidated_input.triggers).toEqual(["Novo gatilho"]);
  });
});
