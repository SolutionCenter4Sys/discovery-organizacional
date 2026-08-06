import { describe, expect, it } from "vitest";
import {
  computeAutomationGroupAggregate,
  computeCriticalPathMinutes,
  computeProcessOperationalAggregate,
  computeSelectionOperationalAggregate,
  sumAllActionDurations,
} from "./operational-aggregates";
import type { ReactFlowJson } from "@/types/flowchart";

function flow(
  nodes: ReactFlowJson["nodes"],
  edges: ReactFlowJson["edges"] = []
): ReactFlowJson {
  return { version: 2, nodes, edges };
}

describe("operational-aggregates", () => {
  it("sumAllActionDurations soma action e decision com duração", () => {
    const json = flow([
      { id: "a1", type: "action", position: { x: 0, y: 0 }, data: { label: "A", source: "human", duration_minutes: 10 } },
      { id: "d1", type: "decision", position: { x: 0, y: 0 }, data: { label: "D", source: "human", duration_minutes: 5 } },
      { id: "s1", type: "start", position: { x: 0, y: 0 }, data: { label: "S", source: "human" } },
    ]);
    expect(sumAllActionDurations(json.nodes)).toBe(15);
  });

  it("computeCriticalPathMinutes escolhe maior caminho default", () => {
    const json = flow(
      [
        { id: "start", type: "start", position: { x: 0, y: 0 }, data: { label: "Início", source: "human" } },
        { id: "a1", type: "action", position: { x: 0, y: 0 }, data: { label: "A", source: "human", duration_minutes: 10 } },
        { id: "a2", type: "action", position: { x: 0, y: 0 }, data: { label: "B", source: "human", duration_minutes: 30 } },
        { id: "end", type: "end", position: { x: 0, y: 0 }, data: { label: "Fim", source: "human" } },
      ],
      [
        { id: "e1", source: "start", target: "a1", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e2", source: "start", target: "a2", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e3", source: "a1", target: "end", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e4", source: "a2", target: "end", type: "smoothstep", data: { source: "human", kind: "default" } },
      ]
    );
    const { minutes, nodeIds } = computeCriticalPathMinutes(json.nodes, json.edges);
    expect(minutes).toBe(30);
    expect(nodeIds).toEqual(["start", "a2", "end"]);
  });

  it("computeProcessOperationalAggregate retorna esforço e critical path", () => {
    const json = flow(
      [
        { id: "start", type: "start", position: { x: 0, y: 0 }, data: { label: "Início", source: "human" } },
        { id: "a1", type: "action", position: { x: 0, y: 0 }, data: { label: "A", source: "human", duration_minutes: 10 } },
        { id: "end", type: "end", position: { x: 0, y: 0 }, data: { label: "Fim", source: "human" } },
      ],
      [
        { id: "e1", source: "start", target: "a1", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e2", source: "a1", target: "end", type: "smoothstep", data: { source: "human", kind: "default" } },
      ]
    );
    const agg = computeProcessOperationalAggregate(json);
    expect(agg.effort_sum_minutes).toBe(10);
    expect(agg.critical_path_minutes).toBe(10);
    expect(agg.coverage).toEqual({ nodesWithDuration: 1, eligibleNodes: 1 });
  });

  it("computeAutomationGroupAggregate agrega filhos do subprocesso", () => {
    const json = flow([
      { id: "sub", type: "subprocess", position: { x: 0, y: 0 }, data: { label: "Bloco", source: "human" } },
      { id: "a1", type: "action", position: { x: 0, y: 0 }, parentId: "sub", data: { label: "A", source: "human", duration_minutes: 20, system_ids: ["sys-1"] } },
      { id: "a2", type: "action", position: { x: 0, y: 0 }, data: { label: "Fora", source: "human", duration_minutes: 80 } },
    ]);
    const agg = computeAutomationGroupAggregate(json, "sub");
    expect(agg?.child_action_count).toBe(1);
    expect(agg?.duration_sum_minutes).toBe(20);
    expect(agg?.action_share_pct).toBe(50);
    expect(agg?.suggested_pa_source).toBe("heuristic");
  });

  describe("computeSelectionOperationalAggregate", () => {
    const fullGraph = flow(
      [
        { id: "start", type: "start", position: { x: 0, y: 0 }, data: { label: "Início", source: "human" } },
        { id: "a1", type: "action", position: { x: 0, y: 0 }, data: { label: "A", source: "human", duration_minutes: 10 } },
        { id: "a2", type: "action", position: { x: 0, y: 0 }, data: { label: "B", source: "human", duration_minutes: 30 } },
        { id: "a3", type: "action", position: { x: 0, y: 0 }, data: { label: "C", source: "human", duration_minutes: 50 } },
        { id: "end", type: "end", position: { x: 0, y: 0 }, data: { label: "Fim", source: "human" } },
      ],
      [
        { id: "e1", source: "start", target: "a1", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e2", source: "a1", target: "a2", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e3", source: "a2", target: "end", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e4", source: "start", target: "a3", type: "smoothstep", data: { source: "human", kind: "default" } },
        { id: "e5", source: "a3", target: "end", type: "smoothstep", data: { source: "human", kind: "default" } },
      ]
    );

    it("soma esforço só dos IDs selecionados", () => {
      const agg = computeSelectionOperationalAggregate(fullGraph, ["a1", "a2"]);
      expect(agg.effort_sum_minutes).toBe(40);
      expect(agg.coverage).toEqual({ nodesWithDuration: 2, eligibleNodes: 2 });
    });

    it("critical path ignora ramo fora da seleção", () => {
      // Seleção start→a1→a2→end (ramo curto); a3=50 fica fora
      const agg = computeSelectionOperationalAggregate(fullGraph, [
        "start",
        "a1",
        "a2",
        "end",
      ]);
      expect(agg.effort_sum_minutes).toBe(40);
      expect(agg.critical_path_minutes).toBe(40);
      expect(agg.critical_path_node_ids).toEqual(["start", "a1", "a2", "end"]);
    });

    it("fallback lead = esforço quando não há start→end", () => {
      const agg = computeSelectionOperationalAggregate(fullGraph, ["a1", "a2"]);
      expect(agg.effort_sum_minutes).toBe(40);
      expect(agg.critical_path_minutes).toBe(40);
    });

    it("coverage N/M só da seleção", () => {
      const agg = computeSelectionOperationalAggregate(fullGraph, [
        "a1",
        "a3",
        "start",
      ]);
      // a1 e a3 elegíveis com duração; start não conta
      expect(agg.coverage).toEqual({ nodesWithDuration: 2, eligibleNodes: 2 });
      expect(agg.effort_sum_minutes).toBe(60);
    });
  });
});
