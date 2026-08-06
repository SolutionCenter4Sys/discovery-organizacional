import type { Worksheet } from "exceljs";
import { COLORS } from "./styles";

export type GradientDirection =
  /** Maior valor = melhor (verde no topo) */
  | "highIsBest"
  /** Menor valor = melhor (verde no menor) */
  | "lowIsBest";

/**
 * 3-color scale nativa do Excel.
 * Vermelho → amarelo → verde, onde o sentido de "melhor" é configurável.
 *
 * @param ws         Worksheet alvo
 * @param ref        Faixa de células sem o header (ex.: "F2:F50")
 * @param direction  highIsBest (padrão) | lowIsBest
 */
export function applyColorScale(
  ws: Worksheet,
  ref: string,
  direction: GradientDirection = "highIsBest"
): void {
  const colors =
    direction === "highIsBest"
      ? [
          { argb: COLORS.danger },
          { argb: COLORS.warning },
          { argb: COLORS.success },
        ]
      : [
          { argb: COLORS.success },
          { argb: COLORS.warning },
          { argb: COLORS.danger },
        ];

  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: "colorScale",
        priority: 1,
        cfvo: [
          { type: "min" },
          { type: "percentile", value: 50 },
          { type: "max" },
        ],
        color: colors,
      },
    ],
  });
}

/**
 * Pequeno utilitário para construir refs do tipo "B2:B<lastRow>".
 */
export function colRange(col: string, firstRow: number, lastRow: number): string {
  return `${col}${firstRow}:${col}${lastRow}`;
}
