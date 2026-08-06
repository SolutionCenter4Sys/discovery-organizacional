import type { Workbook, Worksheet } from "exceljs";
import type { FullExportPayload } from "./types";
import { rankAll, type RankedProcess } from "./helpers";
import {
  COVERAGE_LABELS,
  FMT_BRL,
  FMT_DECIMAL_2,
  FMT_DECIMAL_3,
  FMT_INTEGER,
  autoWidth,
} from "./formatting";
import {
  applyZebra,
  styleDataRows,
} from "./sheet-utils";
import { applyColorScale, colRange } from "./conditional";
import { COLORS, FONT_DATA, STYLE_SECTION } from "./styles";

type Wave = "Onda 1 - Quick wins" | "Onda 2 - ROI alto" | "Onda 3 - Avaliar";

const QUICK_WINS_HEADERS = [
  "#",
  "Processo",
  "Área",
  "PA",
  "Cobertura",
  "ROI Anual",
  "Pré-requisitos",
];
const ROADMAP_HEADERS = [
  "Onda",
  "Processo",
  "Área",
  "PA",
  "ROI Anual",
  "Score Prioridade",
  "Pré-requisitos",
];

function classifyWave(r: RankedProcess): Wave {
  if (r.pa >= 3.5 && r.roiAnnual > 0 && r.coverage !== "low")
    return "Onda 1 - Quick wins";
  if (r.pa >= 2.5 && r.roiAnnual > 0) return "Onda 2 - ROI alto";
  return "Onda 3 - Avaliar";
}

function prerequisites(
  r: RankedProcess,
  hasFlowchart: boolean,
  docsCount: number,
  responseCount: number
): string {
  const items: string[] = [];
  if (responseCount < 25) items.push("Concluir questionário (faltam respostas)");
  if (!hasFlowchart) items.push("Mapear fluxograma AS-IS");
  if (docsCount === 0) items.push("Anexar documentação operacional");
  if (r.coverage === "low")
    items.push("Reavaliar cobertura: revisar questões de tecnologia/dados");
  if (r.businessImpact === 0) items.push("Responder Q35-Q39 (impacto de negócio)");
  if (!items.length) return "Pronto para iniciar";
  return items.join(" • ");
}

export function buildNextStepsSheet(
  wb: Workbook,
  payload: FullExportPayload
): Worksheet {
  const ws = wb.addWorksheet("12. Próximos Passos", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });

  const ranked = rankAll(payload.processes);
  const flowchartIds = new Set(payload.flowcharts.map((f) => f.process_id));
  const docsByProcess: Record<string, number> = {};
  for (const d of payload.documents)
    docsByProcess[d.process_id] = (docsByProcess[d.process_id] ?? 0) + 1;

  const enriched = ranked.map((r) => ({
    ...r,
    wave: classifyWave(r),
    prereq: prerequisites(
      r,
      flowchartIds.has(r.process.id),
      docsByProcess[r.process.id] ?? 0,
      payload.responseCounts[r.process.id] ?? 0
    ),
  }));

  // Section 1: Top 10 Quick Wins
  const titleRow = ws.getRow(1);
  titleRow.values = ["Top 10 Quick Wins"];
  titleRow.getCell(1).style = { ...STYLE_SECTION };
  titleRow.height = 26;
  ws.mergeCells("A1:G1");

  const headerRow = ws.getRow(2);
  headerRow.values = [...QUICK_WINS_HEADERS];
  headerRow.eachCell((cell, colNumber) => {
    if (colNumber > QUICK_WINS_HEADERS.length) return;
    cell.style = {
      font: { name: "Calibri", size: 12, bold: true, color: { argb: "FFFFFFFF" } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navyDark } },
      alignment: { vertical: "middle", horizontal: "left" },
    };
  });
  headerRow.height = 24;
  ws.views = [{ state: "frozen", xSplit: 0, ySplit: 2, activeCell: "A3" }];

  const quickWins = enriched
    .filter((r) => r.wave === "Onda 1 - Quick wins")
    .slice(0, 10);

  if (!quickWins.length) {
    const row = ws.addRow([
      "—",
      "Nenhum quick win identificado com os dados atuais.",
      "",
      "",
      "",
      "",
      "",
    ]);
    row.font = { ...FONT_DATA, italic: true };
  }

  for (const r of quickWins) {
    const row = ws.addRow([
      r.rank,
      r.process.process_name || "",
      r.process.area_name || "",
      r.pa,
      COVERAGE_LABELS[r.coverage] ?? r.coverage,
      r.roiAnnual,
      r.prereq,
    ]);
    row.getCell(1).numFmt = FMT_INTEGER;
    row.getCell(4).numFmt = FMT_DECIMAL_2;
    row.getCell(6).numFmt = FMT_BRL;
    row.alignment = { vertical: "top", wrapText: true };
  }
  const qwLast = ws.lastRow?.number ?? 3;
  if (quickWins.length > 0) {
    styleDataRows(ws, 3, qwLast, QUICK_WINS_HEADERS.length);
    applyZebra(ws, 3, qwLast, QUICK_WINS_HEADERS.length);
    applyColorScale(ws, colRange("D", 3, qwLast));
    applyColorScale(ws, colRange("F", 3, qwLast));
  }

  // Section 2: Roadmap em ondas
  ws.addRow([]);
  const roadmapTitle = ws.addRow(["Roadmap em Ondas"]);
  roadmapTitle.getCell(1).style = { ...STYLE_SECTION };
  roadmapTitle.height = 26;
  ws.mergeCells(`A${roadmapTitle.number}:G${roadmapTitle.number}`);

  const roadmapHeader = ws.addRow(ROADMAP_HEADERS);
  roadmapHeader.eachCell((cell, colNumber) => {
    if (colNumber > ROADMAP_HEADERS.length) return;
    cell.style = {
      font: { name: "Calibri", size: 12, bold: true, color: { argb: "FFFFFFFF" } },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navyDark } },
      alignment: { vertical: "middle", horizontal: "left" },
    };
  });
  roadmapHeader.height = 24;
  const roadmapFirstData = roadmapHeader.number + 1;

  const waves: Wave[] = [
    "Onda 1 - Quick wins",
    "Onda 2 - ROI alto",
    "Onda 3 - Avaliar",
  ];
  for (const w of waves) {
    const list = enriched.filter((r) => r.wave === w);
    if (!list.length) continue;
    for (const r of list) {
      const row = ws.addRow([
        w,
        r.process.process_name || "",
        r.process.area_name || "",
        r.pa,
        r.roiAnnual,
        r.priority,
        r.prereq,
      ]);
      row.getCell(4).numFmt = FMT_DECIMAL_2;
      row.getCell(5).numFmt = FMT_BRL;
      row.getCell(6).numFmt = FMT_DECIMAL_3;
      row.alignment = { vertical: "top", wrapText: true };
    }
  }
  const roadmapLast = ws.lastRow?.number ?? roadmapFirstData;
  if (roadmapLast >= roadmapFirstData) {
    styleDataRows(ws, roadmapFirstData, roadmapLast, ROADMAP_HEADERS.length);
    applyZebra(ws, roadmapFirstData, roadmapLast, ROADMAP_HEADERS.length);
    applyColorScale(ws, colRange("D", roadmapFirstData, roadmapLast));
    applyColorScale(ws, colRange("E", roadmapFirstData, roadmapLast));
    applyColorScale(ws, colRange("F", roadmapFirstData, roadmapLast));
  }

  // Section 3: Recomendações estratégicas
  ws.addRow([]);
  const recTitle = ws.addRow(["Recomendações Estratégicas"]);
  recTitle.getCell(1).style = { ...STYLE_SECTION };
  recTitle.height = 26;
  ws.mergeCells(`A${recTitle.number}:G${recTitle.number}`);

  const recommendations = [
    "1. Comece pelos Quick Wins para gerar resultado rápido e construir caso de negócio.",
    "2. Para Onda 2, alinhe arquitetura e infraestrutura para suportar o volume.",
    "3. Use a aba 'Fluxograma AS-IS' para gerar especificações técnicas para o squad.",
    "4. Use a aba 'Financeiro' para validar payback e ROI 3 anos com finanças.",
    "5. Para processos da Onda 3, decida se vale aprofundar discovery ou descontinuar.",
  ];
  for (const r of recommendations) {
    const row = ws.addRow([r]);
    row.getCell(1).font = FONT_DATA;
    row.alignment = { vertical: "middle" };
    ws.mergeCells(`A${row.number}:G${row.number}`);
  }

  autoWidth(ws, { min: 14, max: 60 });
  if (ws.columns?.[6]) ws.columns[6].width = 60;
  return ws;
}
