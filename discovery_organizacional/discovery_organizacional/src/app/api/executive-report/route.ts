import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import OpenAI from "openai";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const REPORT_PROMPT = `Você é um consultor executivo de automação e eficiência operacional. Gere um relatório executivo completo em português brasileiro para a diretoria, baseado nos dados de discovery fornecidos.

O relatório deve ser formal, com dados concretos, e pronto para apresentação.

## ESTRUTURA DO RELATÓRIO (em Markdown)

# Relatório Executivo — Discovery de Automação

## 1. Resumo Executivo
- Quantidade de processos mapeados, áreas cobertas
- Saving potencial total anual (R$)
- FTE recuperável total
- Recomendação principal

## 2. Top 10 Oportunidades
Tabela com: Rank | Processo | Área | PA Score | FTE | Saving Estimado | Justificativa

## 3. Análise por Área
Para cada área mapeada:
- Quantidade de processos
- FTE total recuperável
- Saving total
- Principal oportunidade

## 4. Roadmap Sugerido (Trimestral)
- Q1: Quick wins (alta viabilidade, implementação rápida)
- Q2: Médio esforço, alto retorno
- Q3-Q4: Projetos maiores

## 5. Riscos e Dependências
- Riscos técnicos identificados
- Dependências entre processos
- Requisitos de infraestrutura

## 6. Investimento e Payback
- Estimativa de investimento por trimestre
- Projeção de payback
- ROI acumulado

IMPORTANTE: Use dados reais fornecidos. Não invente números.`;

export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, { roles: ["admin", "analista"] });
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }

    const { processes, stats } = await request.json();

    const dataContext = `
DADOS DO DISCOVERY:
- Total de processos mapeados: ${stats.totalProcesses}
- Processos concluídos: ${stats.completedProcesses}
- FTE anual total recuperável: ${stats.totalFteAnnual?.toFixed(2)}
- ROI anual total: R$ ${stats.totalRoiAnnual?.toFixed(2)}

PROCESSOS DETALHADOS:
${processes
  .map(
    (p: {
      process_name: string;
      area_name: string;
      scores: {
        automation_potential: number;
        fte_annual: number;
        roi_annual: number | null;
        automation_coverage: string;
      } | null;
      pipeline_stage: string;
    }) =>
      `- ${p.process_name || "Sem nome"} | Área: ${p.area_name || "N/A"} | PA: ${p.scores?.automation_potential || "N/A"} | FTE: ${p.scores?.fte_annual || "N/A"} | ROI: ${p.scores?.roi_annual || "N/A"} | Coverage: ${p.scores?.automation_coverage || "N/A"} | Stage: ${p.pipeline_stage || "identified"}`
  )
  .join("\n")}`;

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: REPORT_PROMPT },
        {
          role: "user",
          content: `Gere o relatório executivo baseado nos seguintes dados:\n${dataContext}`,
        },
      ],
      temperature: 0.5,
      max_tokens: 4000,
    });

    const report = completion.choices[0]?.message?.content || "";

    return NextResponse.json({ report });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Executive report error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
