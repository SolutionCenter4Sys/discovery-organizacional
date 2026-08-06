import { describe, expect, it } from "vitest";
import {
  importProgressBarColor,
  importStagesForUi,
  toProgressEvent,
} from "./import-progress";

describe("importProgressBarColor", () => {
  it("retorna vermelho em 0% e verde em 100%", () => {
    expect(importProgressBarColor(0)).toBe("hsl(0, 68%, 48%)");
    expect(importProgressBarColor(100)).toBe("hsl(142, 80%, 48%)");
  });

  it("retorna danger em falha", () => {
    expect(importProgressBarColor(50, true)).toBe("rgb(var(--c-danger))");
  });
});

describe("toProgressEvent", () => {
  it("mapeia etapa extract", () => {
    const event = toProgressEvent("extract");
    expect(event.percent).toBe(55);
    expect(event.label).toContain("Extraindo");
  });
});

describe("importStagesForUi", () => {
  it("omite persist quando preview", () => {
    const stages = importStagesForUi(false);
    expect(stages.some((s) => s.id === "persist")).toBe(false);
  });

  it("inclui persist em from-import", () => {
    const stages = importStagesForUi(true);
    expect(stages.some((s) => s.id === "persist")).toBe(true);
  });
});
