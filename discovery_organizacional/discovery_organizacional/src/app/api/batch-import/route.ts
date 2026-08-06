import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import OpenAI from "openai";
import { buildBatchImportPrompt } from "@/lib/batch-import-prompt";
import { pool } from "@/lib/db/pool";
import { QUESTIONS } from "@/lib/questions";
import {
  calculateCategoryScore,
  calculateAutomationPotential,
  determineAutomationCoverage,
  calculateFTE,
  type QuestionScores,
} from "@/lib/scoring-engine";
import type { ScoreCategory } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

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
    const campaignId = formData.get("campaign_id") as string;
    const files = formData.getAll("files") as File[];

    if (!campaignId) {
      return NextResponse.json(
        { error: "campaign_id é obrigatório" },
        { status: 400 }
      );
    }

    if (!files.length) {
      return NextResponse.json(
        { error: "Nenhum arquivo enviado" },
        { status: 400 }
      );
    }

    const results: Array<{
      fileName: string;
      processId: string | null;
      processName: string;
      status: "success" | "error";
      error?: string;
      automationPotential?: number;
      automationPercentage?: number;
    }> = [];

    for (const file of files) {
      try {
        let documentText = "";
        let pdfBase64: string | null = null;
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        if (file.type === "application/pdf") {
          try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const pdfParse = require("pdf-parse") as (
              buf: Buffer
            ) => Promise<{ text: string }>;
            const pdfData = await pdfParse(buffer);
            documentText = pdfData.text;
          } catch {
            // text extraction failed, will try vision fallback
          }

          if (!documentText.trim()) {
            pdfBase64 = buffer.toString("base64");
          }
        } else {
          documentText = await file.text();
        }

        if (!documentText.trim() && !pdfBase64) {
          results.push({
            fileName: file.name,
            processId: null,
            processName: "",
            status: "error",
            error: "Documento vazio ou ilegível",
          });
          continue;
        }

        type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;
        const userContent: ChatMessage["content"] = pdfBase64
          ? [
              {
                type: "file" as const,
                file: {
                  filename: file.name,
                  file_data: `data:application/pdf;base64,${pdfBase64}`,
                },
              },
              {
                type: "text" as const,
                text: `Analise este fluxo de processo visual e gere a análise completa AS-IS/TO-BE.\nNome do arquivo: ${file.name}`,
              },
            ]
          : `Analise este fluxo de processo e gere a análise completa AS-IS/TO-BE:\n\n---\n${documentText.substring(0, 15000)}\n---\n\nNome do arquivo: ${file.name}`;

        const completion = await getOpenAI().chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: buildBatchImportPrompt() },
            { role: "user", content: userContent },
          ],
          temperature: 0.3,
          max_tokens: 4000,
          response_format: { type: "json_object" },
        });

        const content = completion.choices[0]?.message?.content || "{}";
        const analysis = JSON.parse(content);

        const { rows: processRows } = await pool.query(
          `INSERT INTO processes
             (campaign_id, process_name, area_name, sub_area_name,
              status, pipeline_stage, discovery_mode)
           VALUES ($1, $2, $3, $4, 'completed', 'assessed', 'import')
           RETURNING *`,
          [
            campaignId,
            analysis.process_name || file.name.replace(/\.[^.]+$/, ""),
            analysis.area_name || "",
            analysis.sub_area_name || "",
          ]
        );

        if (!processRows.length) {
          results.push({
            fileName: file.name,
            processId: null,
            processName: analysis.process_name || "",
            status: "error",
            error: "Erro ao criar processo",
          });
          continue;
        }

        const processId: string = processRows[0].id;

        if (analysis.pre_filled_answers?.length) {
          for (const ans of analysis.pre_filled_answers) {
            const question = QUESTIONS.find(
              (q) => q.number === ans.questionNumber
            );
            if (!question) continue;

            await pool.query(
              `INSERT INTO responses
                 (process_id, question_number, category, question_key,
                  answer, score, observations, ai_suggested_score)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               ON CONFLICT (process_id, question_number)
               DO UPDATE SET
                 answer             = EXCLUDED.answer,
                 score              = EXCLUDED.score,
                 observations       = EXCLUDED.observations,
                 ai_suggested_score = EXCLUDED.ai_suggested_score`,
              [
                processId,
                ans.questionNumber,
                question.category || null,
                question.key,
                ans.answer,
                ans.score,
                `[Import: ${file.name}] Confiança: ${ans.confidence}`,
                ans.score,
              ]
            );
          }
        }

        if (analysis.process_summary) {
          const q11 = QUESTIONS.find((q) => q.number === 11);
          if (q11) {
            const stepsText =
              analysis.as_is_steps
                ?.map(
                  (s: { order: number; description: string }) =>
                    `${s.order}. ${s.description}`
                )
                .join("\n") || analysis.process_summary;

            await pool.query(
              `INSERT INTO responses
                 (process_id, question_number, category, question_key,
                  answer, score, observations, ai_suggested_score)
               VALUES ($1, 11, NULL, 'process_description', $2, NULL, $3, NULL)
               ON CONFLICT (process_id, question_number)
               DO UPDATE SET answer = EXCLUDED.answer, observations = EXCLUDED.observations`,
              [processId, stepsText, `[Import: ${file.name}]`]
            );
          }
        }

        const questionScores: QuestionScores = {};
        if (analysis.pre_filled_answers) {
          for (const ans of analysis.pre_filled_answers) {
            if (ans.score != null) {
              questionScores[ans.questionNumber] = ans.score;
            }
          }
        }

        const categories: ScoreCategory[] = [
          "stability",
          "data_complexity",
          "info_quality",
          "bottleneck",
          "technology",
          "frequency",
        ];
        const categoryScores = {} as Record<ScoreCategory, number>;
        for (const cat of categories) {
          categoryScores[cat] = calculateCategoryScore(cat, questionScores);
        }

        const automationPotential = calculateAutomationPotential(categoryScores);
        const automationCoverage = determineAutomationCoverage(categoryScores);

        const fteData = analysis.estimated_fte || {};
        const fte = calculateFTE({
          numCollaborators: fteData.num_collaborators || 1,
          periodicity: fteData.periodicity || "Semanal",
          frequencyCount: fteData.frequency_count || 1,
          executionTimeMinutes: fteData.execution_time_minutes || fteData.instance_time_minutes || 10,
        });

        await pool.query(
          `INSERT INTO scores
             (process_id, stability_score, data_complexity_score,
              info_quality_score, bottleneck_score, technology_score,
              frequency_score, automation_potential, automation_coverage,
              fte_weekly, fte_annual, roi_annual)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NULL)
           ON CONFLICT (process_id)
           DO UPDATE SET
             stability_score       = EXCLUDED.stability_score,
             data_complexity_score = EXCLUDED.data_complexity_score,
             info_quality_score    = EXCLUDED.info_quality_score,
             bottleneck_score      = EXCLUDED.bottleneck_score,
             technology_score      = EXCLUDED.technology_score,
             frequency_score       = EXCLUDED.frequency_score,
             automation_potential  = EXCLUDED.automation_potential,
             automation_coverage   = EXCLUDED.automation_coverage,
             fte_weekly            = EXCLUDED.fte_weekly,
             fte_annual            = EXCLUDED.fte_annual,
             calculated_at         = now()`,
          [
            processId,
            categoryScores.stability || 0,
            categoryScores.data_complexity || 0,
            categoryScores.info_quality || 0,
            categoryScores.bottleneck || 0,
            categoryScores.technology || 0,
            categoryScores.frequency || 0,
            automationPotential,
            automationCoverage,
            fte.fteWeekly,
            fte.fteAnnual,
          ]
        );

        const toBeMetadata = {
          to_be_analysis: analysis.to_be_analysis || null,
          flowchart_as_is: analysis.flowchart_as_is || null,
          flowchart_to_be: analysis.flowchart_to_be || null,
          systems_identified: analysis.systems_identified || [],
          inputs: analysis.inputs || [],
          outputs: analysis.outputs || [],
          as_is_steps: analysis.as_is_steps || [],
          source_file: file.name,
        };

        await pool.query(
          `INSERT INTO chat_messages (process_id, role, content, metadata)
           VALUES ($1, 'assistant', $2, $3)`,
          [
            processId,
            `[Importação automática] Processo "${analysis.process_name || file.name}" importado e analisado com sucesso.`,
            JSON.stringify(toBeMetadata),
          ]
        );

        results.push({
          fileName: file.name,
          processId,
          processName: analysis.process_name || file.name,
          status: "success",
          automationPotential,
          automationPercentage:
            analysis.to_be_analysis?.automation_percentage || null,
        });
      } catch (err) {
        results.push({
          fileName: file.name,
          processId: null,
          processName: "",
          status: "error",
          error: err instanceof Error ? err.message : "Erro desconhecido",
        });
      }
    }

    return NextResponse.json({
      total: files.length,
      success: results.filter((r) => r.status === "success").length,
      errors: results.filter((r) => r.status === "error").length,
      results,
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Batch import error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
