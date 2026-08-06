import { describe, expect, it } from "vitest";
import type { ProcessScore } from "@/types";
import {
  coerceScoreNumber,
  normalizeProcessScore,
} from "./scoring-engine";

const baseScore = {
  id: "s1",
  process_id: "p1",
  stability_score: "1.5",
  data_complexity_score: "2",
  info_quality_score: "3",
  bottleneck_score: "2.5",
  technology_score: "4",
  frequency_score: "1",
  automation_potential: "3.45",
  automation_coverage: "medium" as const,
  fte_weekly: "0.12",
  fte_annual: "6.24",
  roi_annual: "15000.50",
  calculated_at: "2026-01-01T00:00:00Z",
};

describe("normalizeProcessScore", () => {
  it("coerceScoreNumber converte strings PostgreSQL", () => {
    expect(coerceScoreNumber("3.45")).toBe(3.45);
    expect(coerceScoreNumber(null)).toBe(0);
    expect(coerceScoreNumber(undefined)).toBe(0);
  });

  it("normalizeProcessScore permite .toFixed na UI sem crash", () => {
    const normalized = normalizeProcessScore(
      baseScore as unknown as ProcessScore
    );
    expect(() => normalized.automation_potential.toFixed(1)).not.toThrow();
    expect(normalized.automation_potential).toBe(3.45);
    expect(normalized.fte_annual).toBe(6.24);
    expect(normalized.roi_annual).toBe(15000.5);
  });

  it("normalizeProcessScore trata roi_annual null", () => {
    const normalized = normalizeProcessScore({
      ...baseScore,
      roi_annual: null,
      automation_potential: 2,
    } as ProcessScore);
    expect(normalized.roi_annual).toBeNull();
  });
});
