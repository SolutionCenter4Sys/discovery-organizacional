import {
  extractTextFromBuffer,
  isSupportedMime,
  type SupportedMime,
} from "@/lib/documents/extract-text";
import {
  storeDocumentWithBinary,
  type StoreDocumentWithBinaryResult,
} from "@/lib/documents/store-document";

export interface StoreDocumentFromBufferInput {
  processId: string;
  fileName: string;
  buffer: Buffer;
  mimeType: SupportedMime;
}

export interface StoreDocumentFromBufferResult
  extends StoreDocumentWithBinaryResult {
  extractedText: string;
}

/**
 * Extrai texto, faz upload S3 e persiste metadados + extracted_text no PostgreSQL.
 */
export async function storeDocumentFromBuffer(
  input: StoreDocumentFromBufferInput
): Promise<StoreDocumentFromBufferResult> {
  if (!isSupportedMime(input.mimeType)) {
    throw new Error(`MIME não suportado: ${input.mimeType}`);
  }

  const extracted = await extractTextFromBuffer({
    buffer: input.buffer,
    mimeType: input.mimeType,
    fileName: input.fileName,
  });

  if (!extracted.ok) {
    throw new Error(
      extracted.error ?? "Falha ao extrair texto do documento"
    );
  }

  const stored = await storeDocumentWithBinary({
    processId: input.processId,
    fileName: input.fileName,
    buffer: input.buffer,
    mimeType: input.mimeType,
    extractedText: extracted.text,
  });

  return {
    ...stored,
    extractedText: extracted.text,
  };
}
