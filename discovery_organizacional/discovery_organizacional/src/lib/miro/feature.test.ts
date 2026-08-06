import { describe, expect, it } from "vitest";
import {
  isMiroFeatureEnabled,
  MIRO_FEATURE_DISABLED_MESSAGE,
  MIRO_FEATURE_TEMPORARILY_DISABLED,
} from "./feature";

describe("miro feature flag", () => {
  it("está temporariamente desabilitada", () => {
    expect(MIRO_FEATURE_TEMPORARILY_DISABLED).toBe(true);
    expect(isMiroFeatureEnabled()).toBe(false);
  });

  it("expõe mensagem de indisponibilidade", () => {
    expect(MIRO_FEATURE_DISABLED_MESSAGE).toMatch(/BETA/i);
    expect(MIRO_FEATURE_DISABLED_MESSAGE).toMatch(/desabilitad/i);
  });
});
