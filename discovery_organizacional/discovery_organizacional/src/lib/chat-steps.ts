export type WizardStepUIType = "sliders" | "text" | "volume" | "roi";

export interface WizardStep {
  id: string;
  title: string;
  subtitle: string;
  questionNumbers: number[];
  uiType: WizardStepUIType;
  optional?: boolean;
}

export const WIZARD_STEPS: WizardStep[] = [
  {
    id: "volume",
    title: "Volumetria",
    subtitle: "Dados para cálculo de FTE e dimensionamento",
    questionNumbers: [18, 30, 31, 33],
    uiType: "volume",
  },
  {
    id: "roi",
    title: "Custo por Hora",
    subtitle: "Parâmetros usados no cálculo de ROI deste processo",
    questionNumbers: [],
    uiType: "roi",
  },
  {
    id: "stability",
    title: "Estabilidade",
    subtitle: "Avalia mudanças passadas e futuras no processo",
    questionNumbers: [9, 10],
    uiType: "sliders",
  },
  {
    id: "data_complexity",
    title: "Complexidade dos Dados",
    subtitle: "Analisa estrutura, padronização e análises realizadas",
    questionNumbers: [13, 16, 17, 19, 21, 24],
    uiType: "sliders",
  },
  {
    id: "info_quality",
    title: "Qualidade da Informação",
    subtitle: "Avalia fluxo de entrada, padronização e acesso",
    questionNumbers: [14, 15, 26],
    uiType: "sliders",
  },
  {
    id: "bottleneck",
    title: "Gargalos",
    subtitle: "Identifica exceções e pausas no fluxo",
    questionNumbers: [20, 22],
    uiType: "sliders",
  },
  {
    id: "technology",
    title: "Tecnologia",
    subtitle: "Avalia sistemas utilizados e estabilidade",
    questionNumbers: [23, 25],
    uiType: "sliders",
  },
  {
    id: "frequency",
    title: "Frequência e Prazo",
    subtitle: "Avalia SLA, sazonalidade e modo de execução",
    questionNumbers: [27, 28, 29],
    uiType: "sliders",
  },
  {
    id: "description",
    title: "Descrição do Processo",
    subtitle: "Embasamento para relatório executivo e fluxograma",
    questionNumbers: [11, 12],
    uiType: "text",
  },
  {
    id: "business",
    title: "Ganhos de Negócio",
    subtitle: "Indicadores de impacto estratégico — opcional",
    questionNumbers: [35, 36, 37, 38, 39],
    uiType: "sliders",
    optional: true,
  },
];

export const REQUIRED_STEPS = WIZARD_STEPS.filter((s) => !s.optional);
export const OPTIONAL_STEP = WIZARD_STEPS.find((s) => s.optional)!;
