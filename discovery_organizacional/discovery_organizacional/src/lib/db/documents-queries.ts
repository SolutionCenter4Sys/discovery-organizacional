import { pool } from "./pool";

export interface ProcessDocumentListItem {
  id: string;
  file_name: string;
  uploaded_at: string;
  mime_type: string | null;
  file_size: number | null;
  has_extracted_text: boolean;
  can_download: boolean;
  file_key: string | null;
}

type DocumentRow = {
  id: string;
  file_name: string;
  uploaded_at: string;
  mime_type: string | null;
  file_size: number | null;
  extracted_text: string | null;
  file_key: string | null;
};

function mapDocumentRow(row: DocumentRow): ProcessDocumentListItem {
  const hasExtractedText = Boolean(row.extracted_text?.trim());
  return {
    id: row.id,
    file_name: row.file_name,
    uploaded_at: row.uploaded_at,
    mime_type: row.mime_type,
    file_size: row.file_size,
    has_extracted_text: hasExtractedText,
    can_download: Boolean(row.file_key),
    file_key: row.file_key,
  };
}

const SELECT_LIBRARY =
  `SELECT id, file_name, uploaded_at, mime_type, file_size, extracted_text, file_key
   FROM documents`;

/** Lista documentos do processo para a biblioteca (uploaded_at ASC). */
export async function listProcessDocumentsLibrary(
  processId: string
): Promise<ProcessDocumentListItem[]> {
  const { rows } = await pool.query<DocumentRow>(
    `${SELECT_LIBRARY}
     WHERE process_id = $1
     ORDER BY uploaded_at ASC`,
    [processId]
  );
  return rows.map(mapDocumentRow);
}

/** Retorna documento apenas se pertencer ao process_id informado. */
export async function getProcessDocumentById(
  processId: string,
  docId: string
): Promise<ProcessDocumentListItem | null> {
  const { rows } = await pool.query<DocumentRow>(
    `${SELECT_LIBRARY}
     WHERE process_id = $1 AND id = $2`,
    [processId, docId]
  );
  if (rows.length === 0) return null;
  return mapDocumentRow(rows[0]);
}

export interface ProcessDocumentForReanalyze {
  id: string;
  file_name: string;
  extracted_text: string;
  mime_type: string | null;
}

/** Texto extraído para re-análise sem re-upload (DOC-21). */
export async function getProcessDocumentForReanalyze(
  processId: string,
  docId: string
): Promise<ProcessDocumentForReanalyze | null> {
  const { rows } = await pool.query<{
    id: string;
    file_name: string;
    extracted_text: string | null;
    mime_type: string | null;
  }>(
    `SELECT id, file_name, extracted_text, mime_type
     FROM documents
     WHERE process_id = $1 AND id = $2`,
    [processId, docId]
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  const text = row.extracted_text?.trim();
  if (!text) return null;
  return {
    id: row.id,
    file_name: row.file_name,
    extracted_text: text,
    mime_type: row.mime_type,
  };
}

/** Duplicata exata por nome + tamanho no mesmo processo (DOC-22). */
export async function findExactDuplicateDocument(
  processId: string,
  fileName: string,
  fileSize: number
): Promise<ProcessDocumentListItem | null> {
  const { rows } = await pool.query<DocumentRow>(
    `${SELECT_LIBRARY}
     WHERE process_id = $1 AND file_name = $2 AND file_size = $3
     LIMIT 1`,
    [processId, fileName, fileSize]
  );
  if (rows.length === 0) return null;
  return mapDocumentRow(rows[0]);
}
