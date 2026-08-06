"use client";

import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Bot, User } from "lucide-react";
import { ChatMessage } from "@/types";

interface ChatMessageProps {
  message: ChatMessage;
  onQuickReply?: (value: string) => void;
  isLastMessage?: boolean;
  disabled?: boolean;
}

export function ChatMessageBubble({
  message,
  onQuickReply,
  isLastMessage,
  disabled,
}: ChatMessageProps) {
  const isAssistant = message.role === "assistant";
  const showQuickReplies =
    isAssistant &&
    isLastMessage &&
    !disabled &&
    message.quickReplies &&
    message.quickReplies.length > 0;

  return (
    <div
      className={cn(
        "flex gap-3 px-4 py-3",
        isAssistant ? "bg-foursys-surface/40" : "bg-transparent"
      )}
    >
      <Avatar className="h-8 w-8 shrink-0 mt-0.5">
        <AvatarFallback
          className={cn(
            "text-xs",
            isAssistant
              ? "bg-foursys-primary text-white"
              : "bg-white/5 text-foursys-text-muted"
          )}
        >
          {isAssistant ? (
            <Bot className="h-4 w-4" />
          ) : (
            <User className="h-4 w-4" />
          )}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 space-y-2 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            {isAssistant ? "Discovery IA" : "Você"}
          </span>
          <span className="text-xs text-muted-foreground">
            {message.timestamp.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
        <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
          {message.content}
        </div>
        {message.metadata?.isFileUpload && (
          <div className="inline-flex items-center gap-1.5 bg-foursys-primary/10 border border-foursys-primary/20 rounded-md px-2.5 py-1 text-xs text-foursys-text-muted">
            📎 {message.metadata.fileName}
          </div>
        )}
        {showQuickReplies && (
          <div className="flex flex-wrap gap-2 pt-1">
            {message.quickReplies!.map((qr) => (
              <Button
                key={qr.value}
                variant="outline"
                size="sm"
                className="h-8 rounded-full text-xs font-medium hover:bg-foursys-primary hover:text-white hover:border-foursys-primary transition-colors"
                onClick={() => onQuickReply?.(qr.value)}
              >
                {qr.label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
