import { describe, expect, it } from "vitest";
import {
  isQualificationIncomplete,
  migrateFromPerguntas,
  normalizeSchema,
} from "./qualification-form";

describe("qualification-form", () => {
  it("migrateFromPerguntas cria text required", () => {
    const fields = migrateFromPerguntas(["Qual sistema?", "  "]);
    expect(fields).toHaveLength(1);
    expect(fields[0]?.type).toBe("text");
    expect(fields[0]?.required).toBe(true);
  });

  it("normalizeSchema filtra tipos inválidos", () => {
    const schema = normalizeSchema([
      { id: "1", type: "text", label: "A", required: true },
      { id: "2", type: "multi", label: "B", required: true },
      { type: "select", label: "C", required: false, options: ["x", ""] },
    ]);
    expect(schema).toHaveLength(2);
    expect(schema[1]?.options).toEqual(["x"]);
  });

  it("isQualificationIncomplete soft gate", () => {
    const schema = normalizeSchema([
      { id: "a", type: "text", label: "Nome", required: true },
      { id: "b", type: "boolean", label: "OK?", required: false },
    ]);
    expect(isQualificationIncomplete(schema, {})).toBe(true);
    expect(isQualificationIncomplete(schema, { a: "x" })).toBe(false);
    expect(isQualificationIncomplete(schema, { a: "  " })).toBe(true);
  });
});
