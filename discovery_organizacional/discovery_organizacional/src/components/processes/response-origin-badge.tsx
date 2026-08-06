"use client";

import { FileText } from "lucide-react";
import {
  formatDocumentOriginTooltip,
  isDocumentOriginObservation,
} from "@/lib/document-origin";

interface ResponseOriginBadgeProps {
  observations: string;
}

export function ResponseOriginBadge({ observations }: ResponseOriginBadgeProps) {
  if (!isDocumentOriginObservation(observations)) {
    return null;
  }

  const title =
    formatDocumentOriginTooltip(observations) ?? observations;

  return (
    <span
      title={title}
      aria-label="Resposta originada de documento"
      className="inline-flex items-center text-foursys-info shrink-0"
    >
      <FileText className="h-3.5 w-3.5" />
    </span>
  );
}
