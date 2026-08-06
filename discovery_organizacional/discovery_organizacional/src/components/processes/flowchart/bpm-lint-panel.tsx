"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, ChevronDown, ChevronUp, Info } from "lucide-react";
import type { BpmLintIssue, BpmLintResult } from "@/lib/mermaid-bpm";

interface Props {
  lint: BpmLintResult | null;
}

/**
 * Painel "Qualidade BPM" — sugestões não-bloqueantes do linter sobre o
 * conteúdo atual do canvas. Nenhum erro impede autosave ou publish; serve
 * apenas para guiar o analista a seguir as convenções BPM 2.0.
 */
export function BpmLintPanel({ lint }: Props) {
  const [expanded, setExpanded] = useState(false);

  if (!lint) return null;
  const total = lint.errors.length + lint.warnings.length;
  if (total === 0) return null;

  return (
    <Card className="border-white/5 bg-white/[0.02]">
      <CardContent className="p-3 space-y-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <Info className="h-3.5 w-3.5 text-foursys-text-muted" />
            <span className="text-xs font-medium text-foursys-text">
              Qualidade BPM
            </span>
            {lint.errors.length > 0 && (
              <Badge variant="destructive" className="text-[10px]">
                {lint.errors.length} erro(s)
              </Badge>
            )}
            {lint.warnings.length > 0 && (
              <Badge variant="warning" className="text-[10px]">
                {lint.warnings.length} aviso(s)
              </Badge>
            )}
            <span className="text-[10px] text-foursys-text-muted italic">
              não bloqueia salvar ou publicar
            </span>
          </div>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-foursys-text-muted" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-foursys-text-muted" />
          )}
        </button>

        {expanded && (
          <div className="space-y-2 pt-2 border-t border-white/5">
            {lint.errors.map((issue, idx) => (
              <IssueRow key={`err-${idx}`} issue={issue} severity="error" />
            ))}
            {lint.warnings.map((issue, idx) => (
              <IssueRow key={`warn-${idx}`} issue={issue} severity="warning" />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function IssueRow({
  issue,
  severity,
}: {
  issue: BpmLintIssue;
  severity: "error" | "warning";
}) {
  return (
    <div
      className={`rounded-md border px-2.5 py-1.5 ${
        severity === "error"
          ? "border-foursys-danger/30 bg-foursys-danger/5"
          : "border-foursys-warning/30 bg-foursys-warning/5"
      }`}
    >
      <div className="flex items-start gap-2">
        <AlertCircle
          className={`h-3 w-3 shrink-0 mt-0.5 ${
            severity === "error"
              ? "text-foursys-danger"
              : "text-foursys-warning"
          }`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-foursys-text">{issue.message}</p>
          <p className="text-[10px] text-foursys-text-muted">
            <span className="font-mono">{issue.rule}</span>
            {issue.nodeId ? ` · nó ${issue.nodeId}` : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
