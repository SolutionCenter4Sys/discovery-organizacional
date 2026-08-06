import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import OpenAI from "openai";
import { buildSystemPrompt } from "@/lib/ai-prompts";
import { buildQuickScanSystemPrompt } from "@/lib/quick-scan-prompt";
import { buildRediscoveryPrompt } from "@/lib/rediscovery-prompt";
import type { QuestionResponse } from "@/types";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export interface ChatRequestBody {
  messages: Array<{
    role: "user" | "assistant" | "system";
    content: string;
  }>;
  mode?: "quick" | "deep" | "rediscovery";
  rediscoveryContext?: {
    existingResponses: QuestionResponse[];
    processName: string;
  };
}

export async function POST(request: NextRequest) {
  try {
    await requireAuth(request, { roles: ["admin", "analista", "respondente"] });
    const body: ChatRequestBody = await request.json();

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }

    let systemPrompt: string;
    if (body.mode === "rediscovery" && body.rediscoveryContext) {
      systemPrompt = buildRediscoveryPrompt(
        body.rediscoveryContext.existingResponses,
        body.rediscoveryContext.processName
      );
    } else if (body.mode === "quick") {
      systemPrompt = buildQuickScanSystemPrompt();
    } else {
      systemPrompt = buildSystemPrompt();
    }

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        ...body.messages,
      ],
      temperature: 0.7,
      max_tokens: 2000,
    });

    const assistantMessage = completion.choices[0]?.message?.content || "";

    // Parse the <data> block if present
    let extractedData = null;
    const dataMatch = assistantMessage.match(/<data>([\s\S]*?)<\/data>/);
    if (dataMatch) {
      try {
        extractedData = JSON.parse(dataMatch[1].trim());
      } catch {
        // Data parsing failed, continue without it
      }
    }

    // Remove the <data> block from visible message
    const visibleMessage = assistantMessage
      .replace(/<data>[\s\S]*?<\/data>/, "")
      .trim();

    return NextResponse.json({
      message: visibleMessage,
      data: extractedData,
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Chat API error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
