import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import OpenAI from "openai";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const CROSS_REF_PROMPT = `Você é um analista de processos especialista em detecção de padrões e redundâncias organizacionais.

Analise os processos fornecidos e identifique:

1. **Duplicatas**: Processos que são a mesma coisa com nomes diferentes
2. **Handoffs**: Processos de uma área que alimentam processos de outra (dependências)
3. **Inconsistências**: Mesma informação com valores conflitantes entre processos (ex: tempo de execução muito diferente para processos similares)
4. **Mapa de Tecnologia**: Sistemas mais usados, sistemas críticos, oportunidades de integração

Retorne APENAS JSON válido:
{
  "duplicates": [
    {"process_ids": ["id1", "id2"], "reason": "Motivo", "confidence": "high|medium|low"}
  ],
  "handoffs": [
    {"from_id": "id1", "to_id": "id2", "description": "Como um alimenta o outro"}
  ],
  "inconsistencies": [
    {"process_ids": ["id1", "id2"], "field": "Campo", "description": "Descrição da inconsistência"}
  ],
  "technology_map": {
    "systems": [
      {"name": "Sistema", "process_count": 5, "criticality": "high|medium|low"}
    ],
    "integration_opportunities": [
      {"systems": ["A", "B"], "description": "Oportunidade", "affected_processes": 3}
    ]
  },
  "area_summary": [
    {"area": "Nome da Área", "process_count": 5, "total_fte": 2.5, "top_systems": ["A", "B"]}
  ]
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
        { error: "Mínimo de 2 processos para análise cruzada" },
        { status: 400 }
      );
    }

    const processSummary = processes
      .map(
        (p: {
          id: string;
          process_name: string;
          area_name: string;
          interviewee_name: string;
          responses: Array<{ question_key: string; answer: string }>;
          scores: {
            automation_potential: number;
            fte_annual: number;
          } | null;
        }) =>
          `ID: ${p.id}\nProcesso: ${p.process_name}\nÁrea: ${p.area_name}\nEntrevistado: ${p.interviewee_name}\nRespostas: ${JSON.stringify(p.responses?.slice(0, 20) || [])}\nScores: PA=${p.scores?.automation_potential || "N/A"}, FTE=${p.scores?.fte_annual || "N/A"}`
      )
      .join("\n\n---\n\n");

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: CROSS_REF_PROMPT },
        {
          role: "user",
          content: `Analise os seguintes ${processes.length} processos:\n\n${processSummary}`,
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
    console.error("Cross-reference error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
