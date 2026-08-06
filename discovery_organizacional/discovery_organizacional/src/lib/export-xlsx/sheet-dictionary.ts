import type { Workbook, Worksheet } from "exceljs";
import { autoWidth } from "./formatting";
import {
  applyZebra,
  styleDataRows,
  styleHeaderRow,
} from "./sheet-utils";

const HEADERS = [
  "Campo",
  "Significado",
  "Como é calculado / origem",
] as const;

const ENTRIES: [string, string, string][] = [
  [
    "PA (Potencial de Automação)",
    "Score 0-5 que indica o quão adequado o processo é para automação.",
    "Soma ponderada de scores de categoria. Pesos: Complexidade Dados 45%, Qualidade Info 28%, Tecnologia 12%, Gargalos 10%, Frequência 5%. Estabilidade e Impacto Negócio entram com peso 0% no PA.",
  ],
  [
    "Cobertura",
    "Profundidade de automação possível: Baixa, Média, Alta.",
    "Média das 6 categorias de score: ≥3.5 = Alta, ≥2.5 = Média, <2.5 = Baixa.",
  ],
  [
    "Estabilidade (Q9-Q10)",
    "Quão estável o processo está hoje e nos próximos 12 meses.",
    "Q10 (mudanças futuras) tem peso 0.8 e Q9 (mudanças passadas) 0.2.",
  ],
  [
    "Complexidade dos Dados (Q13, Q16, Q17, Q19, Q21, Q24)",
    "Estrutura, padronização e fluxos de dados do processo.",
    "Soma ponderada das questões: Q13 (0.25), Q21 (0.25), Q24 (0.25), Q19 (0.15), Q16 (0.05), Q17 (0.05).",
  ],
  [
    "Qualidade da Informação (Q14, Q15, Q26)",
    "Como as informações chegam, sua padronização e o controle de acesso.",
    "Q15 (0.4), Q14 (0.3), Q26 (0.3).",
  ],
  [
    "Gargalos (Q20, Q22)",
    "Frequência de exceções e pausas que travam o processo.",
    "Q20 (0.7), Q22 (0.3).",
  ],
  [
    "Tecnologia (Q23, Q25)",
    "Quantidade e estabilidade dos sistemas utilizados.",
    "Q23 (0.6), Q25 (0.4).",
  ],
  [
    "Frequência (Q27, Q28, Q29)",
    "SLA, sazonalidade e modo de execução (lote/tempo real).",
    "Q27 (0.6), Q28 (0.3), Q29 (0.1).",
  ],
  [
    "Impacto de Negócio (Q35-Q39)",
    "Composto opcional: time-to-market, redução de erros, compliance, experiência do cliente, escalabilidade.",
    "0.25*Q35 + 0.20*Q36 + 0.20*Q37 + 0.15*Q38 + 0.20*Q39. Não influencia o PA, mas pesa 30% na priorização final.",
  ],
  [
    "FTE Semanal / Anual",
    "Fração do trabalho de uma pessoa em tempo integral consumida pelo processo.",
    "Colaboradores × Frequência × Tempo por execução / minutos da periodicidade. Q18, Q30-Q31, Q33.",
  ],
  [
    "ROI Anual (R$)",
    "Saving anual menos investimento de desenvolvimento.",
    "Saving = FTE_anual × horas_trabalho_mês × 12 × R$/h área. Custo = R$/h dev × horas para construir. ROI = Saving - Custo.",
  ],
  [
    "Payback (meses)",
    "Tempo até o robô se pagar.",
    "Investimento ÷ (Saving anual ÷ 12), arredondado para cima. Sem retorno se Saving = 0.",
  ],
  [
    "Score de Prioridade",
    "Composição final que ordena o ranking institucional.",
    "0.4*PA_normalizado*coverageMult + 0.15*FTE_impact + 0.15 (se ROI>0) + 0.30*businessImpact_normalizado. coverageMult: low 0.6, medium 0.8, high 1.0.",
  ],
  [
    "Pipeline",
    "Estágio operacional da automação.",
    "Identificado → Avaliado → Priorizado → Aprovado → Em Desenvolvimento → Automatizado.",
  ],
  [
    "Status Revisão",
    "Estado do fluxo de governança do processo.",
    "Aguardando revisão → Revisado pelo gestor → Aprovado (ou Precisa de revisão).",
  ],
  [
    "Modo Discovery",
    "Tipo de descoberta executada.",
    "Quick Scan (rápido), Deep Discovery (questionário completo), Importação (lote).",
  ],
  [
    "Recomendação (aba Ranking)",
    "Heurística para acelerar a leitura do portfólio.",
    "PA≥3.5 + ROI>0 + cobertura ≠ Baixa = Quick win. PA≥3.0 + ROI>0 = Investir. PA≥2.5 = Avaliar. PA>0 = Monitorar.",
  ],
  [
    "Onda (aba Próximos Passos)",
    "Sequenciamento sugerido para implementação.",
    "Onda 1 = Quick wins (PA≥3.5, ROI>0, cobertura ≠ Baixa). Onda 2 = ROI alto + complexidade média (PA≥2.5). Onda 3 = restante.",
  ],
  [
    "Escala 1-5 (questões scored)",
    "Cada questão tem opções da pior à melhor.",
    "1 = pior cenário para automação; 5 = melhor cenário. Detalhes em src/lib/questions.ts.",
  ],
];

export async function buildDictionarySheet(
  wb: Workbook
): Promise<Worksheet> {
  const ws = wb.addWorksheet("12. Dicionário", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
    },
  });
  styleHeaderRow(ws, [...HEADERS]);

  for (const e of ENTRIES) {
    const row = ws.addRow(e);
    row.alignment = { vertical: "top", wrapText: true };
    row.height = 36;
  }

  const lastRow = ENTRIES.length + 1;
  styleDataRows(ws, 2, lastRow, HEADERS.length);
  applyZebra(ws, 2, lastRow, HEADERS.length);

  // Override de larguras para melhor leitura
  if (ws.columns?.[0]) ws.columns[0].width = 35;
  if (ws.columns?.[1]) ws.columns[1].width = 55;
  if (ws.columns?.[2]) ws.columns[2].width = 75;
  autoWidth(ws, { min: 35, max: 80 });

  // Read-only via protection (sem senha, basta destravar pelo Excel)
  await ws.protect("", {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatCells: false,
    formatColumns: false,
    formatRows: false,
    insertRows: false,
    insertColumns: false,
    insertHyperlinks: false,
    deleteRows: false,
    deleteColumns: false,
    sort: false,
    autoFilter: false,
    pivotTables: false,
  });

  return ws;
}
