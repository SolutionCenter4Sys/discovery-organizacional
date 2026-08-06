"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  Download,
  File,
  FileText,
  FileType,
  Image,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  downloadProcessDocument,
  getProcessDocumentsLibrary,
  reanalyzeProcessDocument,
} from "@/lib/supabase-queries";
import {
  documentStatusLabel,
  formatFileSize,
  formatMimeLabel,
} from "@/components/processes/document-library-format";
import type { ProcessDocumentListItem } from "@/types";

interface DocumentLibraryProps {
  processId: string;
  onLibraryChange?: (documents: ProcessDocumentListItem[]) => void;
  onReanalyzeComplete?: () => void;
}

function formatUploadedAt(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function MimeIcon({ mime }: { mime: string | null }) {
  if (!mime) return <File className="h-4 w-4 shrink-0 text-muted-foreground" />;
  if (mime === "application/pdf") {
    return <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />;
  }
  if (
    mime ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return <FileText className="h-4 w-4 shrink-0 text-foursys-info" />;
  }
  if (mime === "text/plain" || mime === "text/vtt") {
    return <FileType className="h-4 w-4 shrink-0 text-muted-foreground" />;
  }
  if (mime.startsWith("image/")) {
    return <Image className="h-4 w-4 shrink-0 text-muted-foreground" />;
  }
  return <File className="h-4 w-4 shrink-0 text-muted-foreground" />;
}

export function DocumentStatusBadge({
  hasExtractedText,
}: {
  hasExtractedText: boolean;
}) {
  const label = documentStatusLabel(hasExtractedText);
  if (hasExtractedText) {
    return (
      <Badge variant="success" className="text-xs">
        <CheckCircle2 className="h-3 w-3" />
        {label}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-xs">
      {label}
    </Badge>
  );
}

export function DocumentLibrary({
  processId,
  onLibraryChange,
  onReanalyzeComplete,
}: DocumentLibraryProps) {
  const [documents, setDocuments] = useState<ProcessDocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [reanalyzingId, setReanalyzingId] = useState<string | null>(null);

  async function loadLibrary() {
    setLoading(true);
    setError(null);
    try {
      const data = await getProcessDocumentsLibrary(processId);
      const sorted = [...data].sort(
        (a, b) =>
          new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime()
      );
      setDocuments(sorted);
      onLibraryChange?.(sorted);
    } catch {
      setError(
        "Não foi possível carregar a biblioteca. Tente atualizar a página."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processId]);

  async function handleDownload(doc: ProcessDocumentListItem) {
    if (!doc.can_download) return;
    setDownloadingId(doc.id);
    try {
      await downloadProcessDocument(processId, doc.id, doc.file_name);
    } catch {
      toast.error(
        "Download indisponível. O arquivo pode não ter sido armazenado ainda."
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleReanalyze(doc: ProcessDocumentListItem) {
    if (!doc.has_extracted_text) return;
    setReanalyzingId(doc.id);
    try {
      const result = await reanalyzeProcessDocument(processId, doc.id);
      toast.success(
        `Re-análise concluída — ${result.prefill_count} resposta(s) atualizada(s)`
      );
      onReanalyzeComplete?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Falha ao re-analisar documento";
      toast.error(message);
    } finally {
      setReanalyzingId(null);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Biblioteca de documentos
      </p>

      {loading ? (
        <div
          className="flex items-center justify-center h-32"
          aria-busy="true"
        >
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="rounded-lg border border-foursys-danger/30 bg-foursys-danger/10 p-4 text-sm text-foursys-danger">
          {error}
        </div>
      ) : documents.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center space-y-2">
            <p className="text-sm font-medium">Nenhum documento na biblioteca</p>
            <p className="text-xs text-muted-foreground">
              Envie fluxogramas, SOPs ou manuais abaixo. A IA extrairá respostas
              automaticamente.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-3 font-medium">
                      Nome
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Tipo
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Enviado em
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Tamanho
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium text-center">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr
                      key={doc.id}
                      className="border-b border-white/5 last:border-0 hover:bg-muted/20"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <MimeIcon mime={doc.mime_type} />
                          <span className="truncate" title={doc.file_name}>
                            {doc.file_name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatMimeLabel(doc.mime_type)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatUploadedAt(doc.uploaded_at)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatFileSize(doc.file_size)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <DocumentStatusBadge
                          hasExtractedText={doc.has_extracted_text}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {doc.has_extracted_text && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={reanalyzingId === doc.id}
                              aria-label="Re-analisar documento"
                              title="Re-analisar com IA (sem re-upload)"
                              onClick={() => void handleReanalyze(doc)}
                            >
                              {reanalyzingId === doc.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={!doc.can_download || downloadingId === doc.id}
                            aria-label="Baixar arquivo original"
                            aria-disabled={!doc.can_download}
                            title={
                              !doc.can_download
                                ? "Arquivo não disponível para download"
                                : "Baixar arquivo original"
                            }
                            onClick={() => void handleDownload(doc)}
                          >
                            {downloadingId === doc.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Recarrega biblioteca externamente (ex.: após upload). */
export type { DocumentLibraryProps };
