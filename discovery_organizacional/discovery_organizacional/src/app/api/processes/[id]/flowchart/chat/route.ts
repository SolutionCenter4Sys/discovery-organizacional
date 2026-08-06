import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/lib/db/require-auth";
import {
  appendFlowchartVersion,
  getCurrentFlowchart,
  loadFlowchartChat,
  saveFlowchartChatMessage,
  updateActiveFlowchart,
} from "@/lib/db/flowchart-queries";
import { appendStageAuditEntry, promoteProcessToMapped } from "@/lib/db/queries";
import { runApprover } from "@/lib/agents/approver";
import { mermaidToReactFlow } from "@/lib/flowchart/mermaid-to-reactflow";
import { newAiRun } from "@/lib/agents/ai-run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET — retorna o histórico do chat interativo da versão corrente.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const current = await getCurrentFlowchart(id);
    if (!current) return NextResponse.json([]);
    const messages = await loadFlowchartChat(id, current.version);
    return NextResponse.json(messages);
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

/**
 * POST — envia uma mensagem do usuário, roda Agent 4 (Approver) e
 * aplica a decisão:
 *  - accept: nova versão com mermaid atualizado
 *  - needs_review: persiste perguntas em `review_form` SEM alterar status
 *    (sugestão não-bloqueante exibida no painel Assistente IA)
 *  - reject: mantém estado, só registra mensagem do agente
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req, { roles: ["admin", "analista"] });
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as { message?: string };
    const userMessage = (body.message ?? "").trim();

    if (!userMessage) {
      return NextResponse.json(
        { error: "Mensagem vazia." },
        { status: 400 }
      );
    }

    const current = await getCurrentFlowchart(id);
    if (!current) {
      return NextResponse.json(
        { error: "Fluxograma não inicializado." },
        { status: 400 }
      );
    }
    if (current.status !== "approved") {
      return NextResponse.json(
        {
          error: `Chat interativo só disponível para fluxogramas aprovados. Estado atual: ${current.status}.`,
        },
        { status: 400 }
      );
    }
    if (!current.mermaid_definition) {
      return NextResponse.json(
        { error: "Mermaid não disponível na versão atual." },
        { status: 400 }
      );
    }

    await saveFlowchartChatMessage({
      process_id: id,
      role: "user",
      content: userMessage,
      flowchart_version: current.version,
    });

    const decision = await runApprover({
      currentMermaid: current.mermaid_definition,
      currentSystems: current.systems,
      consolidatedInput: current.consolidated_input,
      userRequest: userMessage,
    });

    if (decision.decision === "accept" && decision.newMermaid) {
      // Re-gera reactflow_json a partir do novo Mermaid (Feature 02.07).
      let newReactflowJson = null;
      try {
        const run = newAiRun();
        const conv = mermaidToReactFlow(decision.newMermaid, {
          defaultSource: "ai-generated",
          aiRunId: run.ai_run_id,
          aiModel: run.ai_model,
        });
        newReactflowJson = conv.json;
      } catch (err) {
        console.warn(
          "[flowchart/chat] falha ao re-gerar reactflow_json:",
          err instanceof Error ? err.message : err
        );
      }

      // Nova versão com mermaid atualizado.
      const newVersion = await appendFlowchartVersion({
        process_id: id,
        status: "approved",
        consolidated_input: current.consolidated_input,
        coherence: current.coherence,
        review_form: current.review_form,
        review_answers: current.review_answers,
        mermaid_definition: decision.newMermaid,
        systems: decision.newSystems ?? current.systems,
        approved: true,
        reactflow_json: newReactflowJson,
        source_type: current.source_type,
        layout_mode: current.layout_mode,
      });

      const collaboratorNote = `IA (em colaboração com ${auth.email}): ${
        decision.appliedPatch ?? decision.rationale ?? "Alteração aplicada"
      }`;
      await promoteProcessToMapped(id, auth.userId, "Fluxograma aprovado");
      await appendStageAuditEntry(id, auth.userId, collaboratorNote);

      await saveFlowchartChatMessage({
        process_id: id,
        role: "assistant",
        content:
          decision.rationale ||
          decision.appliedPatch ||
          "Alteração aplicada com sucesso.",
        flowchart_version: newVersion.version,
        extraMeta: { agent_decision: "accept" },
      });

      return NextResponse.json({ decision, flowchart: newVersion });
    }

    if (decision.decision === "needs_review" && decision.newQuestions) {
      // Persiste as perguntas sugeridas em `review_form`, mas mantém o
      // status `approved` para não tirar o usuário do editor. O painel
      // Assistente IA detecta essas perguntas e exibe como sugestões
      // dismissíveis (não-bloqueantes).
      const updated = await updateActiveFlowchart({
        process_id: id,
        review_form: {
          questions: decision.newQuestions,
          estimatedRobustness:
            current.review_form?.estimatedRobustness ?? 0.5,
        },
      });

      await appendStageAuditEntry(
        id,
        auth.userId,
        "Revisão solicitada via chat IA"
      );

      await saveFlowchartChatMessage({
        process_id: id,
        role: "assistant",
        content:
          decision.rationale ||
          "A solicitação introduz novos casos que precisam de revisão.",
        flowchart_version: current.version,
        extraMeta: { agent_decision: "needs_review" },
      });

      return NextResponse.json({ decision, flowchart: updated });
    }

    // reject
    await saveFlowchartChatMessage({
      process_id: id,
      role: "assistant",
      content:
        decision.rationale || "Não consegui aplicar essa alteração com segurança.",
      flowchart_version: current.version,
      extraMeta: { agent_decision: "reject" },
    });

    return NextResponse.json({ decision, flowchart: current });
  } catch (e) {
        if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
