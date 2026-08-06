"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { getChatMessages } from "@/lib/supabase-queries";
import { ChatMessageBubble } from "@/components/chat/chat-message";
import { Loader2 } from "lucide-react";
import type { ChatMessage } from "@/types";

interface ProcessChatHistoryProps {
  processId: string;
}

export function ProcessChatHistory({ processId }: ProcessChatHistoryProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getChatMessages(processId)
      .then((data) => {
        setMessages(
          data.map((m) => ({
            id: m.id,
            role: m.role as "user" | "assistant",
            content: m.content,
            timestamp: new Date(m.created_at),
            metadata: m.metadata as ChatMessage["metadata"],
          }))
        );
      })
      .finally(() => setLoading(false));
  }, [processId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          Nenhuma mensagem de chat encontrada.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0 max-h-[600px] overflow-y-auto">
        {messages.map((message) => (
          <ChatMessageBubble key={message.id} message={message} />
        ))}
      </CardContent>
    </Card>
  );
}
