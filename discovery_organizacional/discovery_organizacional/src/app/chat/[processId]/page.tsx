"use client";

import { ChatContainer } from "@/components/chat/chat-container";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Zap, RefreshCw } from "lucide-react";
import Link from "next/link";
import { use } from "react";
import { useSearchParams } from "next/navigation";

export default function ChatPage({
  params,
}: {
  params: Promise<{ processId: string }>;
}) {
  const { processId } = use(params);
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const mode = modeParam === "rediscovery"
    ? "rediscovery" as const
    : modeParam === "quick"
      ? "quick" as const
      : "deep" as const;

  return (
    <div className="flex flex-col h-screen">
      <header className="border-b bg-background/80 backdrop-blur-sm shrink-0">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/processes/${processId}`}>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link
                href={`/processes/${processId}`}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                Processo
              </Link>
              <span className="text-muted-foreground/40">/</span>
              <span className="font-medium">
                {mode === "rediscovery"
                  ? "Re-Discovery"
                  : mode === "quick"
                    ? "Quick Scan"
                    : "Deep Discovery"}
              </span>
            </nav>
            {mode === "rediscovery" && (
              <Badge variant="secondary" className="text-xs">
                <RefreshCw className="h-3 w-3 mr-1" />
                Complementando
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            {mode === "rediscovery"
              ? "Complementando Dados"
              : mode === "quick"
                ? "Triagem Rápida"
                : "Entrevista Detalhada"}
          </span>
        </div>
      </header>

      <main className="flex-1 overflow-hidden">
        <ChatContainer processId={processId} mode={mode} />
      </main>
    </div>
  );
}
