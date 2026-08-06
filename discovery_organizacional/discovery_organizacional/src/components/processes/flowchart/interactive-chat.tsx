"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Send,
  Loader2,
  Bot,
  User,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from "lucide-react";
import {
  getFlowchartChat,
  sendFlowchartChat,
  type FlowchartChatRow,
} from "@/lib/supabase-queries";
import type { ApproverDecision, ProcessFlowchart } from "@/types";

interface Props {
  processId: string;
  state: ProcessFlowchart;
  onFlowchartUpdated: (next: ProcessFlowchart) => void;
}

/**
 * Chat interativo pós-aprovação. Cada mensagem do usuário é validada pelo
 * Agent 4 (Approver). Substitui a antiga ação "Regenerar".
 */
export function InteractiveChat({
  processId,
  state,
  onFlowchartUpdated,
}: Props) {
  const [messages, setMessages] = useState<FlowchartChatRow[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async () => {
    try {
      const rows = await getFlowchartChat(processId);
      setMessages(rows);
    } catch {
      // não bloqueante
    }
  }, [processId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, state.version]);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  async function handleSend() {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);

    // Otimismo local: já mostra a mensagem do usuário.
    const optimistic: FlowchartChatRow = {
      id: `tmp-${Date.now()}`,
      process_id: processId,
      role: "user",
      content: text,
      metadata: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput("");

    try {
      const { flowchart } = await sendFlowchartChat(processId, text);
      onFlowchartUpdated(flowchart);
      // Recarrega o histórico real, que inclui a mensagem do agente.
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      // Remove o otimista se falhou.
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div
          ref={listRef}
          className="h-72 overflow-y-auto px-4 py-3 space-y-2"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-sm text-foursys-text-muted">
              <Bot className="h-6 w-6 opacity-60" />
              <p>
                Peça alterações no fluxograma. O agente aprovador valida cada
                pedido antes de aplicar.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <MessageRow key={m.id} message={m} />
            ))
          )}
        </div>

        {error && (
          <div className="px-4 pb-2 text-xs text-foursys-danger">{error}</div>
        )}

        <div className="border-t border-white/5 p-3 flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Ex: Adicione um passo de validação antes da aprovação final."
            className="flex-1 min-h-12 max-h-32 rounded-lg border border-white/10 bg-foursys-surface/40 px-3 py-2 text-sm outline-none focus-visible:border-foursys-primary resize-none"
            disabled={sending}
          />
          <Button
            variant="accent"
            size="sm"
            onClick={handleSend}
            disabled={!input.trim() || sending}
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function MessageRow({ message }: { message: FlowchartChatRow }) {
  const isUser = message.role === "user";
  const decision = (message.metadata?.agent_decision ?? null) as
    | ApproverDecision
    | null;

  return (
    <div
      className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}
    >
      {!isUser && (
        <div className="h-6 w-6 rounded-full bg-foursys-primary/20 border border-foursys-primary/30 flex items-center justify-center shrink-0">
          <Bot className="h-3 w-3 text-foursys-primary" />
        </div>
      )}
      <div
        className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
          isUser
            ? "bg-foursys-primary/15 text-foursys-text border border-foursys-primary/30"
            : "bg-foursys-surface/60 text-foursys-text border border-white/10"
        }`}
      >
        {decision && <DecisionBadge decision={decision} />}
        <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
      </div>
      {isUser && (
        <div className="h-6 w-6 rounded-full bg-white/10 flex items-center justify-center shrink-0">
          <User className="h-3 w-3 text-foursys-text-muted" />
        </div>
      )}
    </div>
  );
}

function DecisionBadge({ decision }: { decision: ApproverDecision }) {
  switch (decision) {
    case "accept":
      return (
        <Badge variant="success" className="text-[10px] mb-1">
          <CheckCircle2 className="h-3 w-3" />
          aplicada
        </Badge>
      );
    case "needs_review":
      return (
        <Badge variant="warning" className="text-[10px] mb-1">
          <AlertCircle className="h-3 w-3" />
          precisa de revisão
        </Badge>
      );
    case "reject":
      return (
        <Badge variant="destructive" className="text-[10px] mb-1">
          <XCircle className="h-3 w-3" />
          rejeitada
        </Badge>
      );
    default: {
      const exhaustive: never = decision;
      return <span className="hidden">{String(exhaustive)}</span>;
    }
  }
}
