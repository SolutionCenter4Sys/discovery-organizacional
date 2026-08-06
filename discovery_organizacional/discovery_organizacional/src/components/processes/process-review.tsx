"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { updateProcess } from "@/lib/supabase-queries";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Eye,
  MessageSquare,
  Shield,
} from "lucide-react";
import type { Process, ProcessScore, ReviewStatus } from "@/types";

interface ProcessReviewProps {
  process: Process & { scores: ProcessScore | null };
  onUpdate: (
    p: (Process & { scores: ProcessScore | null }) | null
  ) => void;
}

const REVIEW_STEPS = [
  {
    key: "pending_review" as ReviewStatus,
    label: "Funcionário respondeu",
    icon: MessageSquare,
    description: "Dados coletados pela IA, aguardando revisão",
  },
  {
    key: "manager_reviewed" as ReviewStatus,
    label: "Gestor revisou",
    icon: Eye,
    description: "Gestor da área validou as informações",
  },
  {
    key: "approved" as ReviewStatus,
    label: "Aprovado",
    icon: CheckCircle2,
    description: "Equipe de eficiência aprovou e priorizou",
  },
  {
    key: "needs_revision" as ReviewStatus,
    label: "Precisa revisão",
    icon: XCircle,
    description: "Dados inconsistentes, precisa nova entrevista",
  },
];

export function ProcessReview({ process, onUpdate }: ProcessReviewProps) {
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState(process.reviewer_notes || "");

  const currentStatus = process.review_status || "pending_review";
  const currentStep = REVIEW_STEPS.find((s) => s.key === currentStatus);

  async function setReviewStatus(status: ReviewStatus) {
    setSaving(true);
    try {
      const updated = await updateProcess(process.id, {
        review_status: status,
        reviewer_notes: notes || undefined,
      } as Partial<Process>);
      onUpdate({ ...process, ...updated });
    } catch {
      // handle silently
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Validação e Revisão
        </CardTitle>
        <CardDescription>
          Workflow de validação multi-nível
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3">
          {currentStep && <currentStep.icon className="h-5 w-5 shrink-0" />}
          <div>
            <p className="text-sm font-medium">{currentStep?.label}</p>
            <p className="text-xs text-muted-foreground">
              {currentStep?.description}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={
              currentStatus === "manager_reviewed" ? "default" : "outline"
            }
            size="sm"
            onClick={() => setReviewStatus("manager_reviewed")}
            disabled={saving}
          >
            <Eye className="h-3.5 w-3.5 mr-1" />
            Gestor Revisou
          </Button>
          <Button
            variant={currentStatus === "approved" ? "default" : "outline"}
            size="sm"
            onClick={() => setReviewStatus("approved")}
            disabled={saving}
          >
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            Aprovar
          </Button>
          <Button
            variant={
              currentStatus === "needs_revision" ? "destructive" : "outline"
            }
            size="sm"
            onClick={() => setReviewStatus("needs_revision")}
            disabled={saving}
          >
            <XCircle className="h-3.5 w-3.5 mr-1" />
            Precisa Revisão
          </Button>
          <Button
            variant={
              currentStatus === "pending_review" ? "secondary" : "outline"
            }
            size="sm"
            onClick={() => setReviewStatus("pending_review")}
            disabled={saving}
          >
            Resetar
          </Button>
        </div>

        <div className="space-y-2">
          <Textarea
            value={notes}
            onChange={(e) =>
              setNotes((e.target as HTMLTextAreaElement).value)
            }
            placeholder="Notas de revisão do gestor ou equipe..."
            rows={2}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() =>
              setReviewStatus(currentStatus as ReviewStatus)
            }
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              "Salvar Notas"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
