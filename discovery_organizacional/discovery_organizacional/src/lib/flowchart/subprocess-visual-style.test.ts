import { describe, expect, it } from "vitest";
import {
  SUBPROCESS_ACCENT_PRESETS,
  hexToRgba,
  normalizeAccentColor,
  resolveSubprocessBoxStyle,
} from "./subprocess-visual-style";

describe("subprocess-visual-style", () => {
  it("exporta 8 presets com ids, labels pt-BR e hex #RRGGBB", () => {
    expect(SUBPROCESS_ACCENT_PRESETS).toEqual([
      { id: "violet", label: "Violeta", hex: "#a78bfa" },
      { id: "navy", label: "Navy", hex: "#4A5BA8" },
      { id: "orange", label: "Laranja", hex: "#FF6A1F" },
      { id: "cyan", label: "Ciano", hex: "#00C2E0" },
      { id: "green", label: "Verde", hex: "#4ade80" },
      { id: "amber", label: "Âmbar", hex: "#fbbf24" },
      { id: "teal", label: "Teal", hex: "#5eead4" },
      { id: "pink", label: "Rosa", hex: "#f472b6" },
    ]);
    expect(SUBPROCESS_ACCENT_PRESETS).toHaveLength(8);
    expect(
      SUBPROCESS_ACCENT_PRESETS.every((preset) =>
        /^#[0-9A-Fa-f]{6}$/.test(preset.hex)
      )
    ).toBe(true);
  });

  it("normaliza apenas strings hex #RRGGBB", () => {
    expect(normalizeAccentColor("#A78BFA")).toBe("#A78BFA");
    expect(normalizeAccentColor("#a78bfa")).toBe("#a78bfa");
    expect(normalizeAccentColor("nope")).toBeUndefined();
    expect(normalizeAccentColor("#fff")).toBeUndefined();
    expect(normalizeAccentColor(null)).toBeUndefined();
  });

  it("converte hex seguro para rgba com alpha informado", () => {
    expect(hexToRgba("#a78bfa", 0.16)).toBe("rgba(167, 139, 250, 0.16)");
    expect(hexToRgba("#FF6A1F", 0.2)).toBe("rgba(255, 106, 31, 0.2)");
  });

  it("resolve estilo default com tokens CSS do subprocesso", () => {
    expect(
      resolveSubprocessBoxStyle({ selected: false, accentColor: undefined })
    ).toEqual({
      borderRadius: 10,
      borderWidth: 1.5,
      borderStyle: "solid",
      border: "1.5px solid var(--flow-subflow-border)",
      borderColor: "var(--flow-subflow-border)",
      background: "var(--flow-subflow-bg)",
    });
  });

  it("resolve estilo com accent custom seguro", () => {
    expect(
      resolveSubprocessBoxStyle({ selected: false, accentColor: "#a78bfa" })
    ).toEqual({
      borderRadius: 10,
      borderWidth: 1.5,
      borderStyle: "solid",
      border: "1.5px solid #a78bfa",
      borderColor: "#a78bfa",
      background: "rgba(167, 139, 250, 0.16)",
    });
  });

  it("prioriza --c-accent na seleção e mantém fill custom", () => {
    expect(
      resolveSubprocessBoxStyle({ selected: true, accentColor: "#a78bfa" })
    ).toEqual({
      borderRadius: 10,
      borderWidth: 1.5,
      borderStyle: "solid",
      border: "1.5px solid rgb(var(--c-accent))",
      borderColor: "rgb(var(--c-accent))",
      background: "rgba(167, 139, 250, 0.16)",
      boxShadow: "0 0 0 2px rgb(var(--c-accent) / 0.24)",
    });
  });
});
