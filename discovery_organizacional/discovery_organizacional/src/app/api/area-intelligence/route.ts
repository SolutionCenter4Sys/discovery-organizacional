import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import OpenAI from "openai";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const AREA_INTELLIGENCE_PROMPT = `Você é um consultor sênior de automação e eficiência organizacional.

Analise todos os processos de uma área e gere:

1. **Dependências**: quais processos compartilham sistemas, dados, pessoas ou fluxos
2. **Pacotes de Automação**: agrupe processos que devem ser automatizados JUNTOS por terem dependências, sistemas em comum ou ganho sinérgico
3. **ROI Agregado**: para cada pacote, estime o ROI combinado e o impacto
4. **Recomendação**: ordene os pacotes por prioridade (quick wins primeiro)

Retorne APENAS JSON válido:
{
  "dependencies": [
    {
      "from_process": "nome",
      "to_process": "nome",
      "type": "data|system|handoff|people",
      "description": "Descrição da dependência"
    }
  ],
  "automation_packages": [
    {
      "name": "Nome do pacote",
      "process_names": ["proc1", "proc2"],
      "shared_systems": ["sistema1"],
      "rationale": "Por que automatizar juntos",
      "combined_fte_saving": 2.5,
      "estimated_roi_annual": 150000,
      "complexity": "low|medium|high",
      "priority": 1
    }
  ],
  "executive_summary": "Resumo executivo em 2-3 frases sobre a área e potencial de automação",
  "total_fte_saving": 5.0,
  "total_roi_annual": 300000
}`;

export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, { roles: ["admin", "analista"] });
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }

    const { processes } = await request.json();

    if (!processes || processes.length < 2) {
      return NextResponse.json(
        { error: "Mínimo de 2 processos para análise de área" },
        { status: 400 }
      );
    }

    const processSummary = processes
      .map(
        (p: {
          process_name: string;
          status: string;
          responses: Array<{ question_key: string; answer: string }>;
          scores: {
            automation_potential: number;
            fte_annual: number;
            roi_annual: number | null;
          } | null;
        }) =>
          `Processo: ${p.process_name}\nStatus: ${p.status}\nRespostas: ${JSON.stringify(p.responses?.slice(0, 25) || [])}\nScores: PA=${p.scores?.automation_potential || "N/A"}, FTE/ano=${p.scores?.fte_annual || "N/A"}, ROI=${p.scores?.roi_annual || "N/A"}`
      )
      .join("\n\n---\n\n");

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: AREA_INTELLIGENCE_PROMPT },
        {
          role: "user",
          content: `Analise os seguintes ${processes.length} processos da mesma área:\n\n${processSummary}`,
        },
      ],
      temperature: 0.3,
      max_tokens: 4000,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content || "{}";
    const analysis = JSON.parse(content);

    return NextResponse.json({ analysis });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Area intelligence error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
