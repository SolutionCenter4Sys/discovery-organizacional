import type { CSSProperties } from "react";

const ACCENT_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
const SELECTED_ACCENT = "rgb(var(--c-accent))";
const SUBPROCESS_BORDER = "var(--flow-subflow-border)";
const SUBPROCESS_BACKGROUND = "var(--flow-subflow-bg)";

export interface SubprocessAccentPreset {
  id: string;
  label: string;
  hex: string;
}

export interface ResolveSubprocessBoxStyleOptions {
  accentColor?: string | null;
  selected: boolean;
}

export const SUBPROCESS_ACCENT_PRESETS = [
  { id: "violet", label: "Violeta", hex: "#a78bfa" },
  { id: "navy", label: "Navy", hex: "#4A5BA8" },
  { id: "orange", label: "Laranja", hex: "#FF6A1F" },
  { id: "cyan", label: "Ciano", hex: "#00C2E0" },
  { id: "green", label: "Verde", hex: "#4ade80" },
  { id: "amber", label: "Âmbar", hex: "#fbbf24" },
  { id: "teal", label: "Teal", hex: "#5eead4" },
  { id: "pink", label: "Rosa", hex: "#f472b6" },
] as const satisfies readonly SubprocessAccentPreset[];

export function normalizeAccentColor(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !ACCENT_COLOR_PATTERN.test(raw)) {
    return undefined;
  }

  return raw;
}

export function hexToRgba(hex: string, alpha: number): string {
  const normalized = normalizeAccentColor(hex);
  if (!normalized) {
    throw new Error("accentColor deve estar no formato #RRGGBB");
  }

  const safeAlpha = Number.isFinite(alpha)
    ? Math.min(1, Math.max(0, alpha))
    : 0;
  const red = Number.parseInt(normalized.slice(1, 3), 16);
  const green = Number.parseInt(normalized.slice(3, 5), 16);
  const blue = Number.parseInt(normalized.slice(5, 7), 16);

  return `rgba(${red}, ${green}, ${blue}, ${safeAlpha})`;
}

export function resolveSubprocessBoxStyle({
  accentColor,
  selected,
}: ResolveSubprocessBoxStyleOptions): CSSProperties {
  const normalizedAccent = normalizeAccentColor(accentColor);
  const borderColor = selected
    ? SELECTED_ACCENT
    : normalizedAccent ?? SUBPROCESS_BORDER;
  const background = normalizedAccent
    ? hexToRgba(normalizedAccent, 0.16)
    : SUBPROCESS_BACKGROUND;

  return {
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: "solid",
    border: `1.5px solid ${borderColor}`,
    borderColor,
    background,
    ...(selected
      ? { boxShadow: "0 0 0 2px rgb(var(--c-accent) / 0.24)" }
      : {}),
  };
}
