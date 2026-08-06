import { describe, expect, it } from "vitest";
import { VISION_SYSTEM_PROMPT } from "./vision-prompts";

describe("vision-prompts", () => {
  it("não referencia fluxos ou casos de teste específicos", () => {
    const forbidden = [
      "Account Plan",
      "Account Review",
      "Qualificação",
      "Prospecção institucional",
      "Upselling",
      "Crosselling",
      "Gerar proposta",
      "golden",
    ];
    for (const term of forbidden) {
      expect(VISION_SYSTEM_PROMPT).not.toContain(term);
    }
  });

  it("instrui fidelidade literal ao diagrama visível", () => {
    expect(VISION_SYSTEM_PROMPT).toMatch(/TAL COMO ESTÁ/i);
    expect(VISION_SYSTEM_PROMPT).toMatch(/não invente/i);
    expect(VISION_SYSTEM_PROMPT).toMatch(/paralelos/i);
  });
});
