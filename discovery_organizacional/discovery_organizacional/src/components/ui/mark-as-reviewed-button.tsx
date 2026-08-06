"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2 } from "lucide-react";
import type { SourceAttribution } from "@/types";

interface Props {
  source: SourceAttribution;
  onMarkReviewed: () => Promise<void> | void;
  label?: string;
  size?: "sm" | "xs";
}

/**
 * Botão que aparece em campos com `source === 'ai-generated'` para promover
 * para `ai-reviewed` sem precisar reescrever o conteúdo.
 */
export function MarkAsReviewedButton({
  source,
  onMarkReviewed,
  label = "Marcar como revisado",
  size = "sm",
}: Props) {
  const [loading, setLoading] = useState(false);
  if (source !== "ai-generated") return null;

  async function handle() {
    if (loading) return;
    setLoading(true);
    try {
      await onMarkReviewed();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={size === "xs" ? "sm" : "sm"}
      onClick={handle}
      disabled={loading}
      className="text-[10px] h-6 px-2"
    >
      {loading ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <CheckCircle2 className="h-3 w-3 mr-1" />
      )}
      {label}
    </Button>
  );
}
