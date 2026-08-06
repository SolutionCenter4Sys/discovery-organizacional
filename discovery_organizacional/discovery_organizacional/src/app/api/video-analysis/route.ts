import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import OpenAI from "openai";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const ANALYSIS_PROMPT = `Você é um analista de processos especialista em RPA e automação. Analise a descrição dos frames de vídeo de uma gravação de tela onde um funcionário executa um processo.

Extraia:
1. Cada etapa do processo (ações realizadas)
2. Sistemas/aplicativos utilizados (identifique pelas janelas, URLs, títulos)
3. Tempo estimado em cada etapa
4. Pontos de espera ou ociosidade
5. Inputs digitados e outputs gerados

Retorne APENAS JSON válido:
{
  "steps": [
    {"order": 1, "description": "Descrição da ação", "system": "Nome do sistema", "duration_seconds": 30, "type": "navigation|data_entry|validation|wait|other"}
  ],
  "systems_detected": ["Sistema 1", "Sistema 2"],
  "total_duration_seconds": 300,
  "process_summary": "Resumo do processo em 2-3 frases",
  "flowchart": {
    "nodes": [
      {"id": "1", "type": "input", "data": {"label": "Início"}, "position": {"x": 250, "y": 0}}
    ],
    "edges": [
      {"id": "e1-2", "source": "1", "target": "2", "animated": true}
    ]
  },
  "automation_observations": "Pontos de atenção para automação"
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

    const formData = await request.formData();
    const video = formData.get("video") as File | null;

    if (!video) {
      return NextResponse.json(
        { error: "Nenhum vídeo enviado" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await video.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mimeType = video.type || "video/webm";

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: ANALYSIS_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Analise este vídeo de gravação de tela de um processo sendo executado. Identifique todos os passos, sistemas e gere o mapeamento completo.",
            },
            {
              type: "input_video",
              video: base64,
              mime_type: mimeType,
            } as never,
          ],
        },
      ],
      temperature: 0.3,
      max_tokens: 4000,
    });

    const content = completion.choices[0]?.message?.content || "{}";

    let analysis;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(content);
    } catch {
      analysis = {
        steps: [],
        systems_detected: [],
        total_duration_seconds: 0,
        process_summary: content,
        automation_observations: "",
      };
    }

    return NextResponse.json({ analysis });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Video analysis error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
