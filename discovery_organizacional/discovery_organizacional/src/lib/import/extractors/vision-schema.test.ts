import { describe, expect, it } from "vitest";
import mockFixture from "../__fixtures__/vision-llm-response-mock.json";
import type { ImportNodeShape } from "../types";
import { visionGraphLlmSchema } from "./vision-schema";
import { VISION_SYSTEM_PROMPT, buildVisionUserPrompt } from "./vision-prompts";

const ALL_IMPORT_NODE_SHAPES: ImportNodeShape[] = [
  "rectangle",
  "sticky",
  "rhombus",
  "ellipse",
  "card",
  "parallelogram",
  "trapezoid",
  "cloud",
  "unknown",
];

const PROSA_FORBIDDEN = ["GATILHO", "ETAPAS NUMERADAS", "Transcreva"];

describe("visionGraphLlmSchema", () => {
  it("parse do fixture mock não lança", () => {
    expect(() => visionGraphLlmSchema.parse(mockFixture)).not.toThrow();
  });

  it("enum Zod cobre todos os 9 literais de ImportNodeShape", () => {
    for (const shape of ALL_IMPORT_NODE_SHAPES) {
      const minimal = {
        nodes: [{ id: "n1", label: "x", shape, bbox: null }],
        edges: [],
      };
      expect(() => visionGraphLlmSchema.parse(minimal)).not.toThrow();
    }
  });

  it("rejeita shape inválida (ex.: decision)", () => {
    const invalid = {
      nodes: [{ id: "n1", label: "x", shape: "decision", bbox: null }],
      edges: [],
    };
    expect(() => visionGraphLlmSchema.parse(invalid)).toThrow();
  });

  it("aceita bbox null em nós", () => {
    const parsed = visionGraphLlmSchema.parse(mockFixture);
    const sticky = parsed.nodes.find((n) => n.shape === "sticky");
    expect(sticky?.bbox).toBeNull();
    expect(sticky?.label).toBe("");
  });

  it("aceita edge com label null e style dashed", () => {
    const parsed = visionGraphLlmSchema.parse(mockFixture);
    const dashed = parsed.edges.find((e) => e.style === "dashed");
    expect(dashed).toBeDefined();
    expect(dashed?.label).toBeNull();
  });

  it("parse sem annotations é backward-compatible (annotations undefined)", () => {
    const minimal = {
      nodes: [{ id: "n1", label: "x", shape: "rectangle" as const, bbox: null }],
      edges: [],
    };
    const result = visionGraphLlmSchema.parse(minimal);
    expect(result.annotations).toBeUndefined();
  });

  it("parse com annotations contextuais válidas", () => {
    const withAnnotations = {
      nodes: [{ id: "n1", label: "x", shape: "rectangle" as const, bbox: null }],
      edges: [],
      annotations: [{ text: "Citação", kind: "contextual" as const, bbox: null }],
    };
    const result = visionGraphLlmSchema.parse(withAnnotations);
    expect(result.annotations).toHaveLength(1);
    expect(result.annotations?.[0]?.kind).toBe("contextual");
  });

  it("annotations sem attachToNodeId passam round-trip strict", () => {
    const withAnnotations = {
      nodes: [{ id: "n1", label: "x", shape: "rectangle" as const, bbox: null }],
      edges: [],
      annotations: [{ text: "Bullet", kind: "contextual" as const }],
    };
    expect(() => visionGraphLlmSchema.parse(withAnnotations)).not.toThrow();
  });

  it("rejeita kind inválido em annotations (Zod strict)", () => {
    const invalid = {
      nodes: [{ id: "n1", label: "x", shape: "rectangle" as const, bbox: null }],
      edges: [],
      annotations: [{ text: "x", kind: "invalid-kind" }],
    };
    expect(() => visionGraphLlmSchema.parse(invalid)).toThrow();
  });
});

describe("VISION_SYSTEM_PROMPT", () => {
  it("não contém strings prosaicas (GATILHO, ETAPAS NUMERADAS, Transcreva)", () => {
    for (const forbidden of PROSA_FORBIDDEN) {
      expect(VISION_SYSTEM_PROMPT).not.toContain(forbidden);
    }
  });
});

describe("buildVisionUserPrompt", () => {
  it("sanitiza newlines e trunca fileName a 120 chars", () => {
    const longName = "a".repeat(150);
    const withNewlines = "arquivo\nmalicioso\r\n.pdf";
    const longResult = buildVisionUserPrompt(longName);
    const newlineResult = buildVisionUserPrompt(withNewlines);
    const fileNameInLong = longResult.split("Arquivo de referência: ")[1] ?? "";
    const fileNameInNewline = newlineResult.split("Arquivo de referência: ")[1] ?? "";
    expect(fileNameInLong.length).toBeLessThanOrEqual(120);
    expect(fileNameInLong).not.toContain("\n");
    expect(fileNameInNewline).not.toContain("\n");
    expect(fileNameInNewline).not.toContain("\r");
  });
});
