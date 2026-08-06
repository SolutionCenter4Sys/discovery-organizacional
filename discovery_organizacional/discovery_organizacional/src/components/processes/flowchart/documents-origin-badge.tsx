"use client";

import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";

interface Props {
  source_ref: Record<string, unknown> | null;
}

function documentCountFromRef(source_ref: Record<string, unknown> | null): number | null {
  if (!source_ref?.fromDocuments) return null;
  const count = source_ref.documentCount;
  if (typeof count === "number" && count > 0) return count;
  const names = source_ref.fileNames;
  if (Array.isArray(names) && names.length > 0) return names.length;
  return null;
}

export function DocumentsOriginBadge({ source_ref }: Props) {
  const count = documentCountFromRef(source_ref);
  if (!count) return null;

  const label =
    count === 1
      ? "Baseado em 1 documento"
      : `Baseado em ${count} documentos`;

  return (
    <Badge variant="outline" className="text-[10px] gap-1">
      <FileText className="h-3 w-3" />
      {label}
    </Badge>
  );
}
