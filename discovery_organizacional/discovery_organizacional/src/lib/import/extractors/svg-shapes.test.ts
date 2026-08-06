import { describe, expect, it } from "vitest";
import { classifySvgElement, isRhombusPolygon } from "./svg-shapes";

describe("classifySvgElement", () => {
  it("mapeia rect para rectangle", () => {
    expect(classifySvgElement("rect", {})).toBe("rectangle");
  });

  it("mapeia ellipse para ellipse", () => {
    expect(classifySvgElement("ellipse", {})).toBe("ellipse");
  });

  it("mapeia polygon losango para rhombus", () => {
    expect(
      isRhombusPolygon("300,150 350,200 300,250 250,200")
    ).toBe(true);
    expect(
      classifySvgElement("polygon", {}, "300,150 350,200 300,250 250,200")
    ).toBe("rhombus");
  });

  it("foreignObject com fill amarelo vira sticky", () => {
    expect(classifySvgElement("foreignObject", { fill: "yellow" })).toBe(
      "sticky"
    );
  });

  it("foreignObject denso vira card", () => {
    expect(classifySvgElement("foreignObject", {})).toBe("card");
  });
});
