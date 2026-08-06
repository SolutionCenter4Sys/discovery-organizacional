import type { Borders, Fill, Font, Style } from "exceljs";

/**
 * Paleta extraída do design system Foursys (src/app/globals.css).
 * exceljs usa cores ARGB de 8 dígitos (FF prefix = opacidade total).
 */
export const COLORS = {
  navyDark: "FF3A4888",
  navyDarkest: "FF1A1F36",
  navyMedium: "FF4A5BA8",
  white: "FFFFFFFF",
  textNavy: "FF1A1F36",
  textMuted: "FF7A8099",
  accent: "FFFF6A1F",
  accentDark: "FFE55A14",
  surfaceLight: "FFF4F5FA",
  surfaceZebra: "FFFAFBFE",
  borderSubtle: "FFE2E5F0",
  success: "FF4ADE80",
  warning: "FFFBBF24",
  danger: "FFF87171",
} as const;

const baseBorder = {
  style: "thin" as const,
  color: { argb: COLORS.borderSubtle },
};

export const BORDERS_ALL: Partial<Borders> = {
  top: baseBorder,
  left: baseBorder,
  bottom: baseBorder,
  right: baseBorder,
};

export const BORDER_BOTTOM_NAVY: Partial<Borders> = {
  bottom: { style: "medium", color: { argb: COLORS.navyDarkest } },
};

export const FONT_HEADER: Partial<Font> = {
  name: "Calibri",
  size: 13,
  bold: true,
  color: { argb: COLORS.white },
};

export const FONT_SECTION: Partial<Font> = {
  name: "Calibri",
  size: 12,
  bold: true,
  color: { argb: COLORS.textNavy },
};

export const FONT_DATA: Partial<Font> = {
  name: "Calibri",
  size: 11,
  color: { argb: COLORS.textNavy },
};

export const FONT_DATA_BOLD: Partial<Font> = {
  ...FONT_DATA,
  bold: true,
};

export const FONT_TOTAL: Partial<Font> = {
  name: "Calibri",
  size: 11,
  bold: true,
  color: { argb: COLORS.textNavy },
};

export const FONT_TITLE: Partial<Font> = {
  name: "Calibri",
  size: 22,
  bold: true,
  color: { argb: COLORS.white },
};

export const FONT_KPI_VALUE: Partial<Font> = {
  name: "Calibri",
  size: 18,
  bold: true,
  color: { argb: COLORS.textNavy },
};

export const FONT_KPI_LABEL: Partial<Font> = {
  name: "Calibri",
  size: 10,
  bold: true,
  color: { argb: COLORS.accent },
};

export const FONT_ACCENT_BOLD: Partial<Font> = {
  name: "Calibri",
  size: 12,
  bold: true,
  color: { argb: COLORS.white },
};

export const FILL_HEADER: Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: COLORS.navyDark },
};

export const FILL_SECTION: Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: COLORS.surfaceLight },
};

export const FILL_TOTAL: Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: COLORS.surfaceLight },
};

export const FILL_ACCENT: Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: COLORS.accent },
};

export const FILL_ZEBRA: Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: COLORS.surfaceZebra },
};

export const FILL_TITLE_BAR: Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: COLORS.navyDark },
};

export const FILL_KPI: Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: COLORS.surfaceLight },
};

export const STYLE_HEADER: Partial<Style> = {
  font: FONT_HEADER,
  fill: FILL_HEADER,
  alignment: { vertical: "middle", horizontal: "left", wrapText: true },
  border: BORDER_BOTTOM_NAVY,
};

export const STYLE_HEADER_CENTER: Partial<Style> = {
  ...STYLE_HEADER,
  alignment: { vertical: "middle", horizontal: "center", wrapText: true },
};

export const STYLE_DATA: Partial<Style> = {
  font: FONT_DATA,
  alignment: { vertical: "middle", wrapText: false },
  border: BORDERS_ALL,
};

export const STYLE_DATA_WRAP: Partial<Style> = {
  ...STYLE_DATA,
  alignment: { vertical: "top", wrapText: true },
};

export const STYLE_TOTAL: Partial<Style> = {
  font: FONT_TOTAL,
  fill: FILL_TOTAL,
  alignment: { vertical: "middle" },
  border: {
    top: { style: "medium", color: { argb: COLORS.navyDarkest } },
    bottom: baseBorder,
    left: baseBorder,
    right: baseBorder,
  },
};

export const STYLE_SECTION: Partial<Style> = {
  font: FONT_SECTION,
  fill: FILL_SECTION,
  alignment: { vertical: "middle", horizontal: "left" },
  border: BORDER_BOTTOM_NAVY,
};

export const STYLE_ACCENT: Partial<Style> = {
  font: FONT_ACCENT_BOLD,
  fill: FILL_ACCENT,
  alignment: { vertical: "middle", horizontal: "left" },
};
