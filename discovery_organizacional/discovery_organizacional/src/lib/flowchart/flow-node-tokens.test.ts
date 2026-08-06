import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const GLOBALS_CSS = readFileSync(
  join(process.cwd(), "src/app/globals.css"),
  "utf8"
);
const NODE_PALETTE_SRC = readFileSync(
  join(process.cwd(), "src/lib/flowchart/node-palette.ts"),
  "utf8"
);

const FLOW_NODE_TYPES = [
  "start",
  "end",
  "action",
  "decision",
  "subprocess",
  "system",
  "data",
  "exception",
  "lane",
] as const;

const SEMANTIC_FILL_TYPES = [
  "action",
  "decision",
  "subprocess",
  "system",
  "data",
  "exception",
] as const;

/** Fills de cards de processo — devem ser opacos (lane pode ficar translúcida). */
const OPAQUE_FILL_TYPES = ["start", "end", ...SEMANTIC_FILL_TYPES] as const;

function tokenValue(css: string, token: string): string | null {
  const match = css.match(new RegExp(`--flow-node-${token}:\\s*([^;]+);`));
  return match?.[1]?.trim() ?? null;
}

function parseRgba(value: string): {
  r: number;
  g: number;
  b: number;
  a: number;
} | null {
  const match = value.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/
  );
  if (!match) return null;
  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
    a: match[4] !== undefined ? Number(match[4]) : 1,
  };
}

function parseHex(value: string): { r: number; g: number; b: number } | null {
  const match = value.match(/^#([0-9a-fA-F]{6})$/);
  if (!match) return null;
  const hex = match[1];
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
  };
}

/** Hex `#RRGGBB`, `rgb(...)` ou `rgba(..., 1)` — alpha efetivo = 1. */
function isOpaqueFill(value: string): boolean {
  if (parseHex(value)) return true;
  const rgba = parseRgba(value);
  if (!rgba) return false;
  return rgba.a === 1;
}

function isMutedWhiteFill(value: string): boolean {
  const rgba = parseRgba(value);
  if (rgba) {
    return rgba.r === 255 && rgba.g === 255 && rgba.b === 255 && rgba.a < 0.1;
  }
  const hex = parseHex(value);
  if (!hex) return false;
  return hex.r === 255 && hex.g === 255 && hex.b === 255;
}

function hasSaturatedFill(value: string): boolean {
  const rgba = parseRgba(value);
  if (rgba) {
    const notWhiteOnly = !(rgba.r === 255 && rgba.g === 255 && rgba.b === 255);
    return notWhiteOnly || rgba.a >= 0.1;
  }
  const hex = parseHex(value);
  if (!hex) return false;
  return !(hex.r === 255 && hex.g === 255 && hex.b === 255);
}

describe("flow-node CSS tokens (DSGN-03)", () => {
  it("define todos os tokens --flow-node-* esperados em globals.css", () => {
    for (const type of FLOW_NODE_TYPES) {
      expect(tokenValue(GLOBALS_CSS, type)).not.toBeNull();
    }
  });

  it("fills semânticos usam tint saturado opaco (hex/rgb ou rgba alpha 1)", () => {
    for (const type of SEMANTIC_FILL_TYPES) {
      const value = tokenValue(GLOBALS_CSS, type);
      expect(value, `--flow-node-${type} ausente`).not.toBeNull();
      expect(
        hasSaturatedFill(value!),
        `--flow-node-${type}=${value} ainda muted (rgba branco 0.04–0.05)`
      ).toBe(true);
      expect(
        isMutedWhiteFill(value!),
        `--flow-node-${type}=${value} é fill branco muted`
      ).toBe(false);
    }
  });

  it("fills de cards (start/end + semânticos) são opacos — alpha efetivo 1", () => {
    for (const type of OPAQUE_FILL_TYPES) {
      const value = tokenValue(GLOBALS_CSS, type);
      expect(value, `--flow-node-${type} ausente`).not.toBeNull();
      expect(
        isOpaqueFill(value!),
        `--flow-node-${type}=${value} não é opaco (hex #RRGGBB, rgb, ou rgba a=1)`
      ).toBe(true);
    }
  });

  it("mantém bloco --flow-diff-* com --flow-diff-added-border", () => {
    expect(GLOBALS_CSS).toMatch(/--flow-diff-added:/);
    expect(GLOBALS_CSS).toMatch(/--flow-diff-added-border:/);
    expect(GLOBALS_CSS).toMatch(/--flow-diff-removed-border:/);
    expect(GLOBALS_CSS).toMatch(/--flow-diff-changed-border:/);
  });

  it("NODE_PALETTE referencia var(--flow-node-*) exceto denseCard (reusa action)", () => {
    const colorVars = [
      ...NODE_PALETTE_SRC.matchAll(/colorVar:\s*"var\(--flow-node-([^"]+)\)"/g),
    ].map((m) => `var(--flow-node-${m[1]})`);
    const borderVars = [
      ...NODE_PALETTE_SRC.matchAll(/borderVar:\s*"var\(--flow-node-([^"]+)\)"/g),
    ].map((m) => `var(--flow-node-${m[1]})`);

    expect(colorVars.length).toBeGreaterThanOrEqual(9);
    for (const v of colorVars) {
      expect(v).toMatch(/^var\(--flow-node-/);
    }
    for (const v of borderVars) {
      expect(v).toMatch(/^var\(--flow-node-/);
    }
    expect(NODE_PALETTE_SRC).toMatch(
      /denseCard:[\s\S]*?colorVar:\s*"var\(--flow-node-action\)"/
    );
  });
});
