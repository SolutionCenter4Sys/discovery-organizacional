import { insertDocument } from "@/lib/db/flowchart-queries";
import {
  buildFileKey,
  deleteObject,
  uploadObject,
} from "@/lib/storage/object-storage";

export interface StoreDocumentWithBinaryInput {
  processId: string;
  fileName: string;
  buffer: Buffer;
  mimeType: string;
  extractedText: string;
}

export interface StoreDocumentWithBinaryResult {
  fileKey: string;
}

/**
 * Persiste binário (filesystem ou S3) e metadados no PostgreSQL.
 */
export async function storeDocumentWithBinary(
  input: StoreDocumentWithBinaryInput
): Promise<StoreDocumentWithBinaryResult> {
  const fileKey = buildFileKey(input.processId, input.fileName);

  await uploadObject({
    key: fileKey,
    buffer: input.buffer,
    contentType: input.mimeType,
  });

  try {
    await insertDocument({
      process_id: input.processId,
      file_name: input.fileName,
      extracted_text: input.extractedText,
      file_key: fileKey,
      file_size: input.buffer.length,
      mime_type: input.mimeType,
    });
  } catch (err) {
    await deleteObject(fileKey).catch(() => undefined);
    throw err;
  }

  return { fileKey };
}
