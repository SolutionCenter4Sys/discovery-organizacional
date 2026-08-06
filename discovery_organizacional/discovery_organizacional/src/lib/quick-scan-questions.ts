export interface QuickScanQuestion {
  number: number;
  key: string;
  label: string;
  description: string;
  type: "text" | "number" | "select" | "multi-select";
  options?: string[];
  scoreWeight: number;
}

export const QUICK_SCAN_QUESTIONS: QuickScanQuestion[] = [
  {
    number: 1,
    key: "qs_process_name",
    label: "Nome do Processo",
    description: "Qual o nome do processo que você executa?",
    type: "text",
    scoreWeight: 0,
  },
  {
    number: 2,
    key: "qs_area",
    label: "Área",
    description: "Em qual área/departamento esse processo está?",
    type: "text",
    scoreWeight: 0,
  },
  {
    number: 3,
    key: "qs_people_count",
    label: "Pessoas envolvidas",
    description: "Quantas pessoas executam esse processo?",
    type: "number",
    scoreWeight: 0.1,
  },
  {
    number: 4,
    key: "qs_time_per_execution",
    label: "Tempo por execução",
    description: "Quanto tempo leva cada execução do processo? (em minutos)",
    type: "number",
    scoreWeight: 0.15,
  },
  {
    number: 5,
    key: "qs_frequency",
    label: "Frequência",
    description: "Com que frequência esse processo é executado?",
    type: "select",
    options: [
      "Várias vezes ao dia",
      "Diariamente",
      "Semanalmente",
      "Mensalmente",
      "Esporadicamente",
    ],
    scoreWeight: 0.15,
  },
  {
    number: 6,
    key: "qs_systems",
    label: "Sistemas utilizados",
    description: "Quais sistemas ou ferramentas são utilizados?",
    type: "multi-select",
    options: [
      "Excel/Planilhas",
      "ERP (SAP, Oracle, etc)",
      "E-mail/Outlook",
      "Sistema interno",
      "Website externo",
      "Banco de dados",
      "Outro",
    ],
    scoreWeight: 0.15,
  },
  {
    number: 7,
    key: "qs_rule_based",
    label: "Baseado em regras",
    description:
      "O processo segue regras claras e definidas, ou depende de julgamento humano?",
    type: "select",
    options: [
      "100% baseado em regras claras",
      "Majoritariamente regras, pouco julgamento",
      "Metade regras, metade julgamento",
      "Majoritariamente julgamento humano",
      "100% julgamento subjetivo",
    ],
    scoreWeight: 0.2,
  },
  {
    number: 8,
    key: "qs_errors",
    label: "Erros frequentes",
    description: "Há erros manuais frequentes nesse processo?",
    type: "select",
    options: [
      "Não, raramente há erros",
      "Sim, erros ocasionais sem grande impacto",
      "Sim, erros frequentes que geram retrabalho",
      "Sim, erros frequentes com impacto financeiro",
    ],
    scoreWeight: 0.1,
  },
  {
    number: 9,
    key: "qs_pain_point",
    label: "Maior dor",
    description:
      "Qual a maior dor ou dificuldade desse processo?",
    type: "text",
    scoreWeight: 0,
  },
  {
    number: 10,
    key: "qs_volume",
    label: "Volume",
    description: "Quantas vezes por semana/mês esse processo é executado? (número aproximado)",
    type: "number",
    scoreWeight: 0.15,
  },
];

export function calculateQuickScanScore(answers: Record<number, string>): {
  preliminary_score: number;
  recommendation: "deep_dive" | "monitor" | "low_priority";
} {
  let score = 0;

  const people = Number(answers[3]) || 0;
  if (people >= 5) score += 5;
  else if (people >= 3) score += 3;
  else if (people >= 1) score += 1;

  const time = Number(answers[4]) || 0;
  if (time >= 60) score += 5;
  else if (time >= 30) score += 4;
  else if (time >= 15) score += 3;
  else if (time >= 5) score += 2;
  else score += 1;

  const freq = answers[5] || "";
  if (freq.includes("Várias vezes ao dia")) score += 5;
  else if (freq.includes("Diariamente")) score += 4;
  else if (freq.includes("Semanalmente")) score += 3;
  else if (freq.includes("Mensalmente")) score += 2;
  else score += 1;

  const systems = answers[6] || "";
  const systemCount = systems.split(",").filter(Boolean).length;
  if (systemCount >= 4) score += 5;
  else if (systemCount >= 2) score += 3;
  else score += 1;

  const rules = answers[7] || "";
  if (rules.includes("100% baseado em regras")) score += 5;
  else if (rules.includes("Majoritariamente regras")) score += 4;
  else if (rules.includes("Metade")) score += 3;
  else if (rules.includes("Majoritariamente julgamento")) score += 2;
  else score += 1;

  const errors = answers[8] || "";
  if (errors.includes("impacto financeiro")) score += 5;
  else if (errors.includes("retrabalho")) score += 4;
  else if (errors.includes("ocasionais")) score += 2;
  else score += 1;

  const volume = Number(answers[10]) || 0;
  if (volume >= 100) score += 5;
  else if (volume >= 50) score += 4;
  else if (volume >= 20) score += 3;
  else if (volume >= 5) score += 2;
  else score += 1;

  const maxScore = 35;
  const normalized = Math.round((score / maxScore) * 100);

  let recommendation: "deep_dive" | "monitor" | "low_priority";
  if (normalized >= 60) recommendation = "deep_dive";
  else if (normalized >= 35) recommendation = "monitor";
  else recommendation = "low_priority";

  return { preliminary_score: normalized, recommendation };
}
