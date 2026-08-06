import { describe, expect, it } from "vitest";
import { remapPastedSelection } from "./flow-clipboard";
import type { ClipboardEdge, ClipboardNode } from "./flow-clipboard";

describe("flow-clipboard", () => {
  const nodes: ClipboardNode[] = [
    {
      id: "n1",
      selected: true,
      position: { x: 10, y: 20 },
      type: "action",
    },
    {
      id: "n2",
      selected: true,
      position: { x: 100, y: 200 },
      type: "decision",
    },
    {
      id: "n3",
      selected: false,
      position: { x: 0, y: 0 },
      type: "action",
    },
  ];

  const edges: ClipboardEdge[] = [
    {
      id: "e-n1-n2",
      source: "n1",
      target: "n2",
      type: "smoothstep",
    },
    {
      id: "e-n2-n3",
      source: "n2",
      target: "n3",
      type: "smoothstep",
    },
  ];

  it("remapPastedSelection gera IDs novos para nós selecionados", () => {
    let counter = 0;
    const result = remapPastedSelection(nodes, edges, () => `new-${++counter}`);

    expect(result.nodes).toHaveLength(2);
    expect(result.nodes.map((n) => n.id)).toEqual(["new-1", "new-2"]);
    expect(result.nodes.every((n) => n.id !== "n1" && n.id !== "n2")).toBe(true);
  });

  it("aplica offset +40,+40 nas posições coladas", () => {
    const result = remapPastedSelection(nodes, edges);

    expect(result.nodes[0].position).toEqual({ x: 50, y: 60 });
    expect(result.nodes[1].position).toEqual({ x: 140, y: 240 });
  });

  it("copia edge interna quando source e target estão selecionados", () => {
    let seq = 0;
    const result = remapPastedSelection(nodes, edges, () => `id-${++seq}`);

    expect(result.edges).toHaveLength(1);
    expect(result.edges[0].source).toBe("id-1");
    expect(result.edges[0].target).toBe("id-2");
    expect(result.edges[0].id).toMatch(/^e-id-1-id-2-/);
  });

  it("nós não selecionados não entram no paste", () => {
    const onlyUnselected: ClipboardNode[] = [
      { id: "n3", selected: false, position: { x: 0, y: 0 } },
    ];
    const result = remapPastedSelection(onlyUnselected, edges);

    expect(result.nodes).toHaveLength(0);
    expect(result.edges).toHaveLength(0);
  });
});
