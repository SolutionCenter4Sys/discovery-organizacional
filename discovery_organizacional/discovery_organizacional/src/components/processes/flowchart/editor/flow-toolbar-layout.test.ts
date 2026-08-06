import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const TOOLBAR_SRC = readFileSync(
  join(process.cwd(), "src/components/processes/flowchart/editor/toolbar.tsx"),
  "utf8"
);
const CANVAS_SRC = readFileSync(
  join(process.cwd(), "src/components/processes/flowchart/editor/canvas.tsx"),
  "utf8"
);

describe("FlowToolbar layout (UI-03)", () => {
  it("toolbar.tsx não usa borderTop nos botões da paleta", () => {
    expect(TOOLBAR_SRC.toLowerCase()).not.toMatch(/bordertop/);
  });

  it("toolbar.tsx tem overflow-y-auto na região scrollável", () => {
    expect(TOOLBAR_SRC).toMatch(/overflow-y-auto/);
  });

  it("toolbar.tsx expõe seção Publicação com Lançar versão ou onPublish", () => {
    expect(TOOLBAR_SRC).toMatch(/Publicação/);
    expect(
      TOOLBAR_SRC.includes("Lançar versão") || TOOLBAR_SRC.includes("onPublish")
    ).toBe(true);
  });

  it("canvas.tsx envolve FlowToolbar com altura total (h-full)", () => {
    expect(CANVAS_SRC).toMatch(/FlowToolbar/);
    expect(
      CANVAS_SRC.includes("h-full") || TOOLBAR_SRC.includes("h-full")
    ).toBe(true);
  });
});
