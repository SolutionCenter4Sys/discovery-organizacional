import { describe, expect, it } from "vitest";
import {
  calculateAutomationPotential,
  calculateCategoryScore,
  determineAutomationCoverage,
} from "./scoring-engine";

describe("scoring-engine", () => {
  it("calculateCategoryScore retorna 0 sem respostas na categoria", () => {
    expect(calculateCategoryScore("frequency", {})).toBe(0);
  });

  it("calculateAutomationPotential combina categorias ponderadas", () => {
    const pa = calculateAutomationPotential({
      frequency: 4,
      bottleneck: 3,
      info_quality: 3,
      data_complexity: 3,
      technology: 3,
      stability: 0,
      business_impact: 0,
    });
    expect(pa).toBeGreaterThan(0);
    expect(pa).toBeLessThanOrEqual(5);
  });

  it("determineAutomationCoverage classifica low/high", () => {
    const low = determineAutomationCoverage({
      frequency: 1,
      bottleneck: 1,
      info_quality: 1,
      data_complexity: 1,
      technology: 1,
      stability: 0,
      business_impact: 0,
    });
    const high = determineAutomationCoverage({
      frequency: 4,
      bottleneck: 4,
      info_quality: 4,
      data_complexity: 4,
      technology: 4,
      stability: 0,
      business_impact: 0,
    });
    expect(low).toBe("low");
    expect(high).toBe("high");
  });
});
