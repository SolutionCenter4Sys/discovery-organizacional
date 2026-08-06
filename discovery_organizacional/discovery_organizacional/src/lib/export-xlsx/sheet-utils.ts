import type { Worksheet, Row } from "exceljs";
import {
  COLORS,
  STYLE_DATA,
  STYLE_HEADER,
  STYLE_HEADER_CENTER,
  STYLE_TOTAL,
} from "./styles";

/**
 * Aplica o estilo de cabeçalho na linha 1 (ou linha indicada).
 * Define altura, freeze pane e o estilo navy + branco bold.
 */
export function styleHeaderRow(
  ws: Worksheet,
  headers: string[],
  rowNumber = 1,
  options: { center?: boolean; height?: number; freeze?: boolean } = {}
): void {
  const row = ws.getRow(rowNumber);
  const style = options.center ? STYLE_HEADER_CENTER : STYLE_HEADER;
  row.values = headers;
  row.height = options.height ?? 28;
  row.eachCell((cell, colNumber) => {
    if (colNumber > headers.length) return;
    cell.style = { ...style };
  });
  if (options.freeze !== false) {
    ws.views = [
      { state: "frozen", xSplit: 0, ySplit: rowNumber, activeCell: "A2" },
    ];
  }
}

/**
 * Aplica zebra-striping (linhas pares com fundo `surfaceZebra`) a partir
 * de uma faixa de linhas. Não toca em fonte/borda — só fill quando a célula
 * ainda não tem fill explícito.
 */
export function applyZebra(
  ws: Worksheet,
  firstDataRow: number,
  lastDataRow: number,
  columnCount: number
): void {
  for (let r = firstDataRow; r <= lastDataRow; r++) {
    if ((r - firstDataRow) % 2 === 1) {
      const row = ws.getRow(r);
      for (let c = 1; c <= columnCount; c++) {
        const cell = row.getCell(c);
        if (!cell.fill || cell.fill.type !== "pattern") {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: COLORS.surfaceZebra },
          };
        }
      }
    }
  }
}

/**
 * Aplica STYLE_DATA + altura padrão a cada linha de dados,
 * preservando o numFmt já setado em cada célula individualmente.
 */
export function styleDataRows(
  ws: Worksheet,
  firstDataRow: number,
  lastDataRow: number,
  columnCount: number
): void {
  for (let r = firstDataRow; r <= lastDataRow; r++) {
    const row = ws.getRow(r);
    row.height = 18;
    for (let c = 1; c <= columnCount; c++) {
      const cell = row.getCell(c);
      const existingNumFmt = cell.numFmt;
      cell.style = {
        ...STYLE_DATA,
        ...(existingNumFmt ? { numFmt: existingNumFmt } : {}),
        ...(cell.alignment ? { alignment: cell.alignment } : STYLE_DATA.alignment ? { alignment: STYLE_DATA.alignment } : {}),
      };
    }
  }
}

/**
 * Aplica estilo de "linha de total" (footer) — bold + fill claro + borda navy.
 */
export function styleTotalRow(
  row: Row,
  columnCount: number
): void {
  for (let c = 1; c <= columnCount; c++) {
    const cell = row.getCell(c);
    const existingNumFmt = cell.numFmt;
    cell.style = {
      ...STYLE_TOTAL,
      ...(existingNumFmt ? { numFmt: existingNumFmt } : {}),
    };
  }
}

/**
 * Habilita auto-filter no header sobre todas as colunas com dados.
 */
export function enableAutoFilter(
  ws: Worksheet,
  headerRow: number,
  lastRow: number,
  columnCount: number
): void {
  if (lastRow <= headerRow) return;
  ws.autoFilter = {
    from: { row: headerRow, column: 1 },
    to: { row: lastRow, column: columnCount },
  };
}

/**
 * Helper para converter número de coluna 1-based em letra ("A", "B", ..., "AA").
 */
export function colLetter(n: number): string {
  let s = "";
  let v = n;
  while (v > 0) {
    const rem = (v - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    v = Math.floor((v - 1) / 26);
  }
  return s;
}
