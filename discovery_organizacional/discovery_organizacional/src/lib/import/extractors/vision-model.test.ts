import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_VISION_MODEL,
  estimateVisionCostUsd,
  getVisionModel,
  mergeVisionUsages,
} from "./vision-model";

describe("vision-model", () => {
  it("getVisionModel usa OPENAI_VISION_MODEL ou default gpt-4.1-mini", () => {
    vi.stubEnv("OPENAI_VISION_MODEL", "gpt-4o-mini");
    expect(getVisionModel()).toBe("gpt-4o-mini");
    vi.stubEnv("OPENAI_VISION_MODEL", "");
    expect(getVisionModel()).toBe(DEFAULT_VISION_MODEL);
    expect(DEFAULT_VISION_MODEL).toBe("gpt-4.1-mini");
    vi.unstubAllEnvs();
  });

  it("estimateVisionCostUsd calcula input+output", () => {
    const cost = estimateVisionCostUsd("gpt-4o", 2737, 827);
    expect(cost).toBeCloseTo(0.0151, 3);
  });

  it("mergeVisionUsages soma chamadas", () => {
    const merged = mergeVisionUsages([
      {
        model: "gpt-4o",
        prompt_tokens: 1000,
        completion_tokens: 200,
        total_tokens: 1200,
        estimated_cost_usd: 0.004,
        call_count: 1,
      },
      {
        model: "gpt-4o",
        prompt_tokens: 500,
        completion_tokens: 100,
        total_tokens: 600,
        estimated_cost_usd: 0.002,
        call_count: 1,
      },
    ]);
    expect(merged.total_tokens).toBe(1800);
    expect(merged.call_count).toBe(2);
    expect(merged.estimated_cost_usd).toBeCloseTo(0.006, 4);
  });
});
