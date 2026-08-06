import type { Workbook, Worksheet } from "exceljs";
import type { ExportFilterContext, FullExportPayload } from "./types";
import {
  COLORS,
  FILL_KPI,
  FILL_TITLE_BAR,
  FONT_DATA,
  FONT_KPI_LABEL,
  FONT_KPI_VALUE,
  FONT_TITLE,
} from "./styles";
import {
  FMT_BRL,
  FMT_DECIMAL_2,
  FMT_INTEGER,
  FMT_PERCENT,
  PIPELINE_LABELS,
} from "./formatting";

const SHEET_NAMES_INDEX: { sheet: string; description: string }[] = [
  { sheet: "1. Capa", description: "Sumário executivo e identificação do relatório" },
  { sheet: "2. Ranking", description: "Todos os processos ordenados por prioridade composta" },
  { sheet: "3. Por Área", description: "KPIs agregados por área/campanha" },
  { sheet: "4. Pipeline", description: "Processos por estágio de automação" },
  { sheet: "5. Processos", description: "Lista detalhada — todas as colunas + ROI + revisão" },
  { sheet: "6. Scores", description: "Decomposição do PA por categoria + business impact" },
  { sheet: "7. Respostas", description: "Long format: uma linha por (processo × pergunta)" },
  { sheet: "8. Fluxograma", description: "Mermaid + sistemas + atores por processo" },
  { sheet: "9. TO-BE", description: "Análise de automação e oportunidades por processo" },
  { sheet: "10. Documentos", description: "Lista de documentos anexados por processo" },
  { sheet: "11. Financeiro", description: "Investimento, payback e ROI 1 e 3 anos" },
  { sheet: "12. Próximos Passos", description: "Roadmap em ondas e quick wins recomendados" },
];

export async function buildCoverSheet(
  wb: Workbook,
  payload: FullExportPayload,
  filters: ExportFilterContext,
  logoBase64?: string
): Promise<Worksheet> {
  const ws = wb.addWorksheet("1. Capa", {
    properties: { defaultRowHeight: 18 },
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
    },
    headerFooter: {
      oddHeader: '&L&"Calibri,Bold"&14Discovery Organizacional&R&D',
      oddFooter: "&CPágina &P de &N",
    },
  });

  ws.columns = [
    { width: 6 },
    { width: 24 },
    { width: 22 },
    { width: 22 },
    { width: 22 },
    { width: 22 },
    { width: 6 },
  ];

  // Faixa decorativa navy nas linhas 1-5
  for (let r = 1; r <= 5; r++) {
    const row = ws.getRow(r);
    row.height = 26;
    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.fill = FILL_TITLE_BAR;
    }
  }

  // Logo (canto superior esquerdo)
  if (logoBase64) {
    const imageId = wb.addImage({
      base64: logoBase64,
      extension: "png",
    });
    ws.addImage(imageId, {
      tl: { col: 1, row: 1 } as unknown as { col: number; row: number },
      ext: { width: 200, height: 60 },
    });
  }

  // Título
  ws.mergeCells("D2:F4");
  const titleCell = ws.getCell("D2");
  titleCell.value = "Relatório de Discovery Organizacional";
  titleCell.font = FONT_TITLE;
  titleCell.alignment = { vertical: "middle", horizontal: "right" };

  // Linha de metadados
  ws.getRow(7).height = 18;
  const metaCell = ws.getCell("B7");
  metaCell.value = `Gerado em ${new Date(payload.generated_at).toLocaleString("pt-BR")}  •  Filtros: ${describeFilters(filters)}`;
  metaCell.font = { ...FONT_DATA, italic: true, color: { argb: COLORS.textMuted } };
  ws.mergeCells("B7:F7");

  // KPIs (linha 9-12) — 4 cards lado a lado
  const totals = computeTotals(payload);
  const kpiRow = 9;
  const kpiCells: { col: string; label: string; value: string | number; fmt?: string; icon: string }[] = [
    { col: "B", label: "PROCESSOS", value: totals.totalProcesses, fmt: FMT_INTEGER, icon: "■" },
    { col: "C", label: "FTE ANUAL", value: totals.totalFte, fmt: FMT_DECIMAL_2, icon: "▲" },
    { col: "D", label: "ROI POTENCIAL", value: totals.totalRoi, fmt: FMT_BRL, icon: "♦" },
    { col: "E", label: "% CONCLUÍDOS", value: totals.completedPct, fmt: FMT_PERCENT, icon: "●" },
  ];

  ws.getRow(kpiRow).height = 18;
  ws.getRow(kpiRow + 1).height = 36;
  ws.getRow(kpiRow + 2).height = 8;

  for (const k of kpiCells) {
    const labelCell = ws.getCell(`${k.col}${kpiRow}`);
    labelCell.value = `${k.icon}  ${k.label}`;
    labelCell.font = FONT_KPI_LABEL;
    labelCell.fill = FILL_KPI;
    labelCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    labelCell.border = { top: { style: "thin", color: { argb: COLORS.borderSubtle } } };

    const valueCell = ws.getCell(`${k.col}${kpiRow + 1}`);
    valueCell.value = k.value;
    if (k.fmt) valueCell.numFmt = k.fmt;
    valueCell.font = FONT_KPI_VALUE;
    valueCell.fill = FILL_KPI;
    valueCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

    const closeCell = ws.getCell(`${k.col}${kpiRow + 2}`);
    closeCell.fill = FILL_KPI;
    closeCell.border = { bottom: { style: "thin", color: { argb: COLORS.borderSubtle } } };
  }

  // Distribuição por estágio
  const distRow = kpiRow + 4;
  const distHeader = ws.getCell(`B${distRow}`);
  distHeader.value = "Distribuição por estágio do pipeline";
  distHeader.font = { name: "Calibri", size: 12, bold: true, color: { argb: COLORS.textNavy } };
  distHeader.alignment = { vertical: "middle" };
  ws.mergeCells(`B${distRow}:F${distRow}`);

  let r = distRow + 1;
  for (const stage of Object.keys(PIPELINE_LABELS)) {
    const labelCell = ws.getCell(`B${r}`);
    labelCell.value = PIPELINE_LABELS[stage];
    labelCell.font = FONT_DATA;
    const countCell = ws.getCell(`C${r}`);
    countCell.value = totals.stageCounts[stage] ?? 0;
    countCell.numFmt = FMT_INTEGER;
    countCell.font = { ...FONT_DATA, bold: true };
    countCell.alignment = { horizontal: "right" };
    r++;
  }

  // Índice das abas (com hyperlinks)
  const indexRow = r + 2;
  const indexHeader = ws.getCell(`B${indexRow}`);
  indexHeader.value = "Índice das abas";
  indexHeader.font = { name: "Calibri", size: 12, bold: true, color: { argb: COLORS.textNavy } };
  ws.mergeCells(`B${indexRow}:F${indexRow}`);

  r = indexRow + 1;
  for (const item of SHEET_NAMES_INDEX) {
    const linkCell = ws.getCell(`B${r}`);
    linkCell.value = {
      text: item.sheet,
      hyperlink: `#'${item.sheet}'!A1`,
    };
    linkCell.font = {
      ...FONT_DATA,
      bold: true,
      color: { argb: COLORS.navyDark },
      underline: true,
    };
    const descCell = ws.getCell(`C${r}`);
    descCell.value = item.description;
    descCell.font = FONT_DATA;
    ws.mergeCells(`C${r}:F${r}`);
    r++;
  }

  return ws;
}

function describeFilters(filters: ExportFilterContext): string {
  const parts: string[] = [];
  if (filters.search) parts.push(`busca "${filters.search}"`);
  if (filters.status && filters.status !== "all")
    parts.push(`status ${filters.status}`);
  if (!parts.length) return "todos os processos";
  return parts.join(", ");
}

function computeTotals(payload: FullExportPayload) {
  let totalFte = 0;
  let totalRoi = 0;
  let completed = 0;
  const stageCounts: Record<string, number> = {};

  for (const p of payload.processes) {
    if (p.scores) {
      totalFte += Number(p.scores.fte_annual) || 0;
      totalRoi += Number(p.scores.roi_annual) || 0;
    }
    if (p.status === "completed") completed++;
    stageCounts[p.pipeline_stage] = (stageCounts[p.pipeline_stage] ?? 0) + 1;
  }

  return {
    totalProcesses: payload.processes.length,
    totalFte,
    totalRoi,
    completedPct: payload.processes.length
      ? completed / payload.processes.length
      : 0,
    stageCounts,
  };
}
