-- Adiciona metadados de object storage S3/MinIO à tabela documents.
-- Binários ficam no bucket; PostgreSQL armazena apenas file_key e metadados.
ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS file_key TEXT,
  ADD COLUMN IF NOT EXISTS file_size INTEGER,
  ADD COLUMN IF NOT EXISTS mime_type TEXT;

CREATE INDEX IF NOT EXISTS idx_documents_file_key
  ON documents(process_id)
  WHERE file_key IS NOT NULL AND file_key != '';
